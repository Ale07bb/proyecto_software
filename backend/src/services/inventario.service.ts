import type { Logger } from 'pino';
import type { IngresoLote, InventarioRepository, LoteDTO, MovimientoDTO } from '../repositories/inventario.repository.js';
import type { MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { SucursalRepository } from '../repositories/sucursal.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { stockDespachable, semaforo, vencimientoMinimoAceptado, vidaUtilSuficiente, ESTADO_VIGENTE, type Semaforo } from './inventario.reglas.js';
import { puedeOperarEn, sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../shared/errors.js';
import { diasEntre, fechaLocal, type FechaIso } from '../shared/fechas.js';

export interface DependenciasInventario {
  lotes: InventarioRepository;
  medicamentos: MedicamentoRepository;
  sucursales: SucursalRepository;
  bitacora: BitacoraService;
  log: Logger;
  ahora?: () => Date;
}

export interface DatosRecepcion {
  medicamentoId: number;
  sucursalId: number;
  numeroLote: string;
  fechaFabricacion: FechaIso;
  fechaVencimiento: FechaIso;
  cantidad: number;
  costoUnitario: number;
}

export interface LoteConSemaforo extends LoteDTO {
  semaforo: Semaforo;
  diasParaVencer: number;
}

export interface ItemInventario {
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  sucursalId: number;
  sucursalNombre: string;
  /** Unidades que se pueden vender o transferir hoy (vigentes y no vencidas). */
  stockDisponible: number;
  /** Unidades retenidas por vencimiento (cuarentena). */
  stockBloqueado: number;
  lotes: number;
  proximoVencimiento: FechaIso | null;
  semaforo: Semaforo | null;
  stockMinimo: number;
  puntoReorden: number;
  bajoMinimo: boolean;
  enReorden: boolean;
}

export interface FiltroInventario {
  sucursalId?: number;
  texto?: string;
}

export interface DisponibilidadSucursal {
  sucursalId: number;
  sucursalNombre: string;
  disponible: number;
}

/** Lotes, existencias y kardex (RF-03 a RF-06). Las reglas puras viven en inventario.reglas.ts. */
export class InventarioService {
  private readonly d: DependenciasInventario;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasInventario) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  private hoy(): FechaIso {
    return fechaLocal(this.ahora());
  }

  /** Recepcion de mercaderia (CU-01): rechaza lotes con menos de 6 meses de vida util y registra kardex y bitacora. */
  async recibirLote(datos: DatosRecepcion, ctx: Contexto): Promise<LoteConSemaforo> {
    const ingreso = await this.prepararIngreso(datos, ctx);
    const lote = await this.d.lotes.ingresarLote(ingreso);
    await this.d.bitacora.registrar({
      ...ctx, accion: 'LOTE_RECIBIDO', entidad: 'LOTE_MEDICAMENTO', entidadId: lote.id,
      detalle: { medicamentoId: datos.medicamentoId, sucursalId: datos.sucursalId, numeroLote: datos.numeroLote, cantidad: datos.cantidad },
    });
    return conSemaforo(lote, this.hoy());
  }

  /**
   * Aplica todas las reglas de recepcion (permiso por sucursal, producto activo, fechas, 6 meses, lote repetido,
   * costo promedio) sin escribir nada. Lo usan la recepcion directa y la recepcion contra orden de compra,
   * que asi comparten la misma regla y pueden ingresar varios lotes en una sola transaccion.
   */
  async prepararIngreso(datos: DatosRecepcion, ctx: Contexto, referencia: string | null = null): Promise<IngresoLote> {
    if (!puedeOperarEn(ctx, datos.sucursalId)) throw ForbiddenError('Solo puede recibir mercaderia en su sucursal');
    await this.validarReferencias(datos);
    this.validarFechas(datos, this.hoy());
    const existente = await this.d.lotes.buscarLotePorNumero(datos.medicamentoId, datos.sucursalId, datos.numeroLote);
    if (existente && existente.fechaVencimiento !== datos.fechaVencimiento) {
      throw ConflictError(`El lote ${datos.numeroLote} ya existe con otra fecha de vencimiento (${existente.fechaVencimiento})`);
    }
    return {
      ...datos,
      costoUnitario: existente ? costoPromedio(existente, datos) : datos.costoUnitario,
      usuarioId: ctx.usuarioId,
      tipo: 'RECEPCION',
      referencia,
    };
  }

  private async validarReferencias(datos: DatosRecepcion): Promise<void> {
    const med = await this.d.medicamentos.buscarPorId(datos.medicamentoId);
    if (!med) throw NotFoundError('Medicamento');
    if (med.estado !== 'ACTIVO') throw ConflictError('El medicamento esta dado de baja');
    const suc = await this.d.sucursales.buscarPorId(datos.sucursalId);
    if (!suc) throw NotFoundError('Sucursal');
  }

  private validarFechas(datos: DatosRecepcion, hoy: FechaIso): void {
    if (datos.fechaFabricacion > hoy) throw ValidationError({ fechaFabricacion: 'No puede ser futura' });
    if (datos.fechaFabricacion >= datos.fechaVencimiento) throw ValidationError({ fechaVencimiento: 'Debe ser posterior a la fabricacion' });
    if (!vidaUtilSuficiente(datos.fechaVencimiento, hoy)) {
      const minimoAceptado = vencimientoMinimoAceptado(hoy);
      this.d.log.warn(
        { medicamentoId: datos.medicamentoId, sucursalId: datos.sucursalId, numeroLote: datos.numeroLote, vence: datos.fechaVencimiento, minimoAceptado },
        'Lote rechazado por vida util menor a 6 meses',
      );
      throw new AppError(422, 'LOTE_VIDA_UTIL_INSUFICIENTE', 'Rechazo sanitario: el lote vence en menos de 6 meses', {
        fechaVencimiento: datos.fechaVencimiento,
        minimoAceptado,
      });
    }
  }

  async listarLotes(filtro: { sucursalId?: number; medicamentoId?: number; soloConStock?: boolean }, ctx: Contexto): Promise<LoteConSemaforo[]> {
    const sucursalId = this.resolverSucursal(ctx, filtro.sucursalId);
    const lotes = await this.d.lotes.listarLotes({ ...filtro, sucursalId });
    const hoy = this.hoy();
    return lotes.map((l) => conSemaforo(l, hoy));
  }

  /** Tablero de vencimientos (RF-05): lotes con stock, con su color y dias restantes. */
  async tableroSemaforo(filtro: { sucursalId?: number; semaforo?: Semaforo }, ctx: Contexto): Promise<LoteConSemaforo[]> {
    const lotes = await this.listarLotes({ sucursalId: filtro.sucursalId, soloConStock: true }, ctx);
    return filtro.semaforo ? lotes.filter((l) => l.semaforo === filtro.semaforo) : lotes;
  }

  /** Existencias por medicamento y sucursal (RF-04, RF-06). Los lotes vencidos no cuentan como disponibles. */
  async inventario(filtro: FiltroInventario, ctx: Contexto): Promise<ItemInventario[]> {
    const sucursalId = this.resolverSucursal(ctx, filtro.sucursalId);
    const lotes = await this.d.lotes.listarLotes({ sucursalId });
    const hoy = this.hoy();
    const items = agruparInventario(lotes, hoy);
    const texto = filtro.texto?.toLowerCase();
    const visibles = texto ? items.filter((i) => `${i.medicamentoNombre} ${i.codigoBarras}`.toLowerCase().includes(texto)) : items;
    return visibles.sort((a, b) => a.medicamentoNombre.localeCompare(b.medicamentoNombre) || a.sucursalNombre.localeCompare(b.sucursalNombre));
  }

  /** Stock centralizado (CU-03): cuanto hay disponible de un medicamento en cada sucursal, para pedir una transferencia. */
  async disponibilidad(medicamentoId: number): Promise<DisponibilidadSucursal[]> {
    if (!(await this.d.medicamentos.buscarPorId(medicamentoId))) throw NotFoundError('Medicamento');
    const lotes = await this.d.lotes.listarLotes({ medicamentoId });
    const hoy = this.hoy();
    const porSucursal = new Map<number, DisponibilidadSucursal>();
    for (const l of lotes) {
      const fila = porSucursal.get(l.sucursalId) ?? { sucursalId: l.sucursalId, sucursalNombre: l.sucursalNombre, disponible: 0 };
      fila.disponible += stockDespachable([l], hoy);
      porSucursal.set(l.sucursalId, fila);
    }
    return [...porSucursal.values()].sort((a, b) => b.disponible - a.disponible);
  }

  async kardex(loteId: number, ctx: Contexto): Promise<{ lote: LoteConSemaforo; movimientos: MovimientoDTO[] }> {
    const lote = await this.d.lotes.buscarLote(loteId);
    if (!lote) throw NotFoundError('Lote');
    this.resolverSucursal(ctx, lote.sucursalId);
    return { lote: conSemaforo(lote, this.hoy()), movimientos: await this.d.lotes.kardex(loteId) };
  }

  /** Umbral minimo y punto de reorden (RF-06). El punto de reorden nunca puede ser menor que el minimo. */
  async fijarUmbrales(datos: { medicamentoId: number; stockMinimo: number; puntoReorden: number }, ctx: Contexto): Promise<void> {
    if (datos.puntoReorden < datos.stockMinimo) throw ValidationError({ puntoReorden: 'No puede ser menor que el stock minimo' });
    const med = await this.d.medicamentos.buscarPorId(datos.medicamentoId);
    if (!med) throw NotFoundError('Medicamento');
    await this.d.lotes.actualizarUmbrales(datos.medicamentoId, datos.stockMinimo, datos.puntoReorden);
    await this.d.bitacora.registrar({
      ...ctx, accion: 'STOCK_MINIMO_ACTUALIZADO', entidad: 'MEDICAMENTO', entidadId: datos.medicamentoId,
      detalle: { antes: { stockMinimo: med.stockMinimo, puntoReorden: med.puntoReorden }, despues: { stockMinimo: datos.stockMinimo, puntoReorden: datos.puntoReorden } },
    });
  }

  /** Los roles locales solo ven su sucursal; pedir otra es un acceso denegado, no un resultado vacio. */
  private resolverSucursal(ctx: Contexto, pedida?: number): number | undefined {
    const { sucursalId, denegado } = sucursalVisible(ctx, pedida);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    return sucursalId;
  }
}

const conSemaforo = (l: LoteDTO, hoy: FechaIso): LoteConSemaforo => ({
  ...l,
  semaforo: semaforo(l.fechaVencimiento, hoy),
  diasParaVencer: diasEntre(hoy, l.fechaVencimiento),
});

/** Costo promedio ponderado al sumar mas unidades a un lote existente (aritmetica exacta en centavos). */
const costoPromedio = (existente: LoteDTO, nuevo: DatosRecepcion): number => {
  const unidades = existente.stockActual + nuevo.cantidad;
  const existenteCentavos = Math.round(existente.costoUnitario * 100);
  const nuevoCentavos = Math.round(nuevo.costoUnitario * 100);
  const totalCentavos = existente.stockActual * existenteCentavos + nuevo.cantidad * nuevoCentavos;
  return Math.round(totalCentavos / unidades) / 100;
};

/** Agrupa los lotes por sucursal y medicamento y calcula las existencias de cada grupo. */
export const agruparInventario = (lotes: readonly LoteDTO[], hoy: FechaIso): ItemInventario[] => {
  const grupos = new Map<string, LoteDTO[]>();
  for (const l of lotes) {
    const clave = `${l.sucursalId}:${l.medicamentoId}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), l]);
  }
  return [...grupos.values()].map((g) => resumirGrupo(g, hoy));
};

const resumirGrupo = (lotes: LoteDTO[], hoy: FechaIso): ItemInventario => {
  const base = lotes[0];
  if (!base) {
    throw new AppError(500, 'INVARIANTE_VIOLADA', 'Grupo de lotes vacío');
  }
  const disponibles = lotes.filter((l) => l.estado === ESTADO_VIGENTE && l.stockActual > 0 && l.fechaVencimiento > hoy);
  const stockDisponible = stockDespachable(lotes, hoy);
  const proximo = disponibles[0]?.fechaVencimiento ?? null; // el repositorio ya los entrega por vencimiento ascendente
  return {
    medicamentoId: base.medicamentoId,
    medicamentoNombre: base.medicamentoNombre,
    codigoBarras: base.codigoBarras,
    sucursalId: base.sucursalId,
    sucursalNombre: base.sucursalNombre,
    stockDisponible,
    stockBloqueado: lotes.filter((l) => !disponibles.includes(l)).reduce((s, l) => s + l.stockActual, 0),
    lotes: lotes.filter((l) => l.stockActual > 0).length,
    proximoVencimiento: proximo,
    semaforo: proximo ? semaforo(proximo, hoy) : null,
    stockMinimo: base.stockMinimo,
    puntoReorden: base.puntoReorden,
    bajoMinimo: base.stockMinimo > 0 && stockDisponible <= base.stockMinimo,
    enReorden: base.puntoReorden > 0 && stockDisponible <= base.puntoReorden,
  };
};
