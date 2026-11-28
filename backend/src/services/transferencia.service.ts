import type { Logger } from 'pino';
import type { InventarioRepository } from '../repositories/inventario.repository.js';
import type { MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { SucursalRepository } from '../repositories/sucursal.repository.js';
import type { TransferenciaDTO, TransferenciaRepository } from '../repositories/transferencia.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { planificarFefo, stockDespachable } from './inventario.reglas.js';
import { puedeOperarEn, sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../shared/errors.js';
import { fechaLocal } from '../shared/fechas.js';
import type { Firmador } from '../shared/firma.js';

export interface DependenciasTransferencia {
  transferencias: TransferenciaRepository;
  lotes: InventarioRepository;
  medicamentos: MedicamentoRepository;
  sucursales: SucursalRepository;
  bitacora: BitacoraService;
  firmador: Firmador;
  log: Logger;
  ahora?: () => Date;
}

export interface SolicitudTransferencia {
  origenId: number;
  destinoId: number;
  observacion?: string;
  items: { medicamentoId: number; cantidad: number }[];
}

export interface GuiaRemision {
  numero: string;
  fechaDespacho: string;
  origen: { id: number; nombre: string };
  destino: { id: number; nombre: string };
  lotes: { medicamentoId: number; numeroLote: string; fechaVencimiento: string; cantidad: number }[];
  firma: string;
  /** false si el contenido ya no coincide con la firma (documento alterado). */
  firmaValida: boolean;
}

/** Transferencias entre sucursales (RF-07, CU-03): SOLICITADA -> APROBADA -> DESPACHADA -> RECEPCIONADA. */
export class TransferenciaService {
  private readonly d: DependenciasTransferencia;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasTransferencia) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  async solicitar(s: SolicitudTransferencia, ctx: Contexto): Promise<TransferenciaDTO> {
    if (s.origenId === s.destinoId) throw ValidationError({ destinoId: 'El origen y el destino deben ser distintos' });
    if (!puedeOperarEn(ctx, s.destinoId)) throw ForbiddenError('Solo puede solicitar mercaderia para su sucursal');
    await this.validarSucursales(s);
    const items = unificarItems(s.items);
    for (const item of items) await this.validarDisponible(s.origenId, item.medicamentoId, item.cantidad);
    const creada = await this.d.transferencias.crear({ ...s, items, solicitanteId: ctx.usuarioId ?? 0 });
    await this.auditar('TRANSFERENCIA_SOLICITADA', creada, ctx);
    return creada;
  }

  async aprobar(id: number, ctx: Contexto): Promise<TransferenciaDTO> {
    await this.exigirEstado(id, 'SOLICITADA');
    const aprobada = await this.d.transferencias.aprobar(id, ctx.usuarioId, this.ahora());
    await this.auditar('TRANSFERENCIA_APROBADA', aprobada, ctx);
    return aprobada;
  }

  /** Despacho: elige los lotes por FEFO, descuenta stock, emite y firma la Guia de Remision (obligatoria). */
  async despachar(id: number, ctx: Contexto): Promise<TransferenciaDTO> {
    const t = await this.exigirEstado(id, 'APROBADA');
    if (!puedeOperarEn(ctx, t.origenId)) throw ForbiddenError('Solo puede despachar desde su sucursal');
    const fecha = this.ahora();
    const lotes = await this.planificarSalidas(t);
    const numero = `GR-${fecha.getUTCFullYear()}-${String(t.id).padStart(6, '0')}`;
    const firma = this.d.firmador.firmar(await this.contenidoGuia(t, numero, fecha, lotes));
    const despachada = await this.d.transferencias.despachar(id, { usuarioId: ctx.usuarioId, fecha, guiaRemision: numero, guiaFirma: firma, lotes });
    this.d.log.info({ transferenciaId: id, guia: numero, origenId: t.origenId, destinoId: t.destinoId, lotes: lotes.length }, 'Transferencia despachada');
    await this.auditar('TRANSFERENCIA_DESPACHADA', despachada, ctx, { guia: numero });
    return despachada;
  }

  async recibir(id: number, ctx: Contexto): Promise<TransferenciaDTO> {
    const t = await this.exigirEstado(id, 'DESPACHADA');
    if (!puedeOperarEn(ctx, t.destinoId)) throw ForbiddenError('Solo puede recibir en su sucursal');
    const recibida = await this.d.transferencias.recibir(id, ctx.usuarioId, this.ahora());
    await this.auditar('TRANSFERENCIA_RECEPCIONADA', recibida, ctx, { guia: t.guiaRemision });
    return recibida;
  }

  async listar(filtro: { estado?: string; sucursalId?: number }, ctx: Contexto): Promise<TransferenciaDTO[]> {
    const { sucursalId, denegado } = sucursalVisible(ctx, filtro.sucursalId);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    const sucursalEfectiva = ctx.rol === 'ADMINISTRADOR' ? sucursalId : (sucursalId ?? (ctx.sucursalId || undefined));
    return this.d.transferencias.listar({ ...filtro, sucursalId: sucursalEfectiva });
  }

  async obtener(id: number, ctx: Contexto): Promise<TransferenciaDTO> {
    const t = await this.d.transferencias.buscarPorId(id);
    if (!t) throw NotFoundError('Transferencia');
    this.exigirParticipante(t, ctx);
    return t;
  }

  /** Guia de Remision con su firma verificada (solo existe desde que se despacha). */
  async guia(id: number, ctx: Contexto): Promise<GuiaRemision> {
    const t = await this.obtener(id, ctx);
    if (!t.guiaRemision || !t.guiaFirma || !t.fechaDespacho) throw ConflictError('La transferencia aun no tiene Guia de Remision');
    const contenido = await this.contenidoGuia(t, t.guiaRemision, t.fechaDespacho, t.lotes);
    return {
      numero: t.guiaRemision,
      fechaDespacho: t.fechaDespacho.toISOString(),
      origen: { id: t.origenId, nombre: t.origenNombre },
      destino: { id: t.destinoId, nombre: t.destinoNombre },
      lotes: contenido.lotes,
      firma: t.guiaFirma,
      firmaValida: this.d.firmador.verificar(contenido, t.guiaFirma),
    };
  }

  private exigirParticipante(t: TransferenciaDTO, ctx: Contexto): void {
    if (ctx.rol === 'ADMINISTRADOR') return;
    const { sucursalId, denegado } = sucursalVisible(ctx);
    const propia = sucursalId ?? ctx.sucursalId;
    if (denegado || (propia !== undefined && propia !== t.origenId && propia !== t.destinoId)) {
      throw ForbiddenError('Solo puede consultar transferencias de su sucursal');
    }
  }

  private async exigirEstado(id: number, esperado: string): Promise<TransferenciaDTO> {
    const t = await this.d.transferencias.buscarPorId(id);
    if (!t) throw NotFoundError('Transferencia');
    if (t.estado !== esperado) throw ConflictError(`La transferencia esta ${t.estado}; se esperaba ${esperado}`);
    return t;
  }

  private async validarSucursales(s: SolicitudTransferencia): Promise<void> {
    const [origen, destino] = await Promise.all([this.d.sucursales.buscarPorId(s.origenId), this.d.sucursales.buscarPorId(s.destinoId)]);
    if (!origen || !destino) throw NotFoundError('Sucursal');
    if (origen.estado !== 'ACTIVA' || destino.estado !== 'ACTIVA') throw ConflictError('Ambas sucursales deben estar activas');
  }

  /** Stock centralizado: se verifica lo disponible hoy en el origen antes de aceptar la solicitud. */
  private async validarDisponible(origenId: number, medicamentoId: number, cantidad: number): Promise<void> {
    const med = await this.d.medicamentos.buscarPorId(medicamentoId);
    if (!med) throw NotFoundError('Medicamento');
    if (med.estado !== 'ACTIVO') throw ConflictError(`${med.nombreComercial} esta dado de baja`);
    const lotes = await this.d.lotes.listarLotes({ sucursalId: origenId, medicamentoId });
    const disponible = stockDespachable(lotes, fechaLocal(this.ahora()));
    if (disponible < cantidad) {
      throw new AppError(409, 'STOCK_INSUFICIENTE', `Stock insuficiente de ${med.nombreComercial} en el origen`, { medicamentoId, disponible, solicitado: cantidad });
    }
  }

  private async planificarSalidas(t: TransferenciaDTO): Promise<{ loteOrigenId: number; cantidad: number }[]> {
    const hoy = fechaLocal(this.ahora());
    const salidas: { loteOrigenId: number; cantidad: number }[] = [];
    for (const item of t.items) {
      const lotes = await this.d.lotes.listarLotes({ sucursalId: t.origenId, medicamentoId: item.medicamentoId });
      const plan = planificarFefo(lotes, item.cantidad, hoy);
      if (plan.faltante > 0) {
        throw new AppError(409, 'STOCK_INSUFICIENTE', `Stock insuficiente de ${item.medicamentoNombre} para despachar`, {
          medicamentoId: item.medicamentoId, solicitado: item.cantidad, faltante: plan.faltante,
        });
      }
      salidas.push(...plan.asignaciones.map((a) => ({ loteOrigenId: a.loteId, cantidad: a.cantidad })));
    }
    return salidas;
  }

  /** Contenido firmado de la guia. Debe ser identico al armar y al verificar: mismo orden y mismos campos. */
  private async contenidoGuia(t: TransferenciaDTO, numero: string, fecha: Date, lotes: { loteOrigenId: number; cantidad: number }[]) {
    const detalle = await Promise.all(
      [...lotes].sort((a, b) => a.loteOrigenId - b.loteOrigenId).map(async (l) => {
        const lote = await this.d.lotes.buscarLote(l.loteOrigenId);
        if (!lote) throw NotFoundError('Lote');
        return { medicamentoId: lote.medicamentoId, numeroLote: lote.numeroLote, fechaVencimiento: lote.fechaVencimiento, cantidad: l.cantidad };
      }),
    );
    return { numero, fechaDespacho: fecha.toISOString(), origenId: t.origenId, destinoId: t.destinoId, lotes: detalle };
  }

  private auditar(accion: string, t: TransferenciaDTO, ctx: Contexto, extra: Record<string, unknown> = {}): Promise<void> {
    return this.d.bitacora.registrar({
      ...ctx, accion, entidad: 'TRANSFERENCIA', entidadId: t.id,
      detalle: { origenId: t.origenId, destinoId: t.destinoId, items: t.items.map((i) => ({ medicamentoId: i.medicamentoId, cantidad: i.cantidad })), ...extra },
    });
  }
}

/** Si el mismo medicamento aparece dos veces se suman las cantidades (una sola linea por producto). */
const unificarItems = (items: SolicitudTransferencia['items']): SolicitudTransferencia['items'] => {
  const suma = new Map<number, number>();
  for (const i of items) suma.set(i.medicamentoId, (suma.get(i.medicamentoId) ?? 0) + i.cantidad);
  return [...suma].map(([medicamentoId, cantidad]) => ({ medicamentoId, cantidad }));
};
