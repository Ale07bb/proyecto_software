import type { Logger } from 'pino';
import type { AlertaDTO, AlertaRepository, FiltroAlerta, NuevaAlerta, ResultadoSincronizacion } from '../repositories/alerta.repository.js';
import type { InventarioRepository, LoteDTO } from '../repositories/inventario.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { agruparInventario, type ItemInventario } from './inventario.service.js';
import { semaforo } from './inventario.reglas.js';
import { puedeOperarEn, sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../shared/errors.js';
import { diasEntre, fechaLocal, type FechaIso } from '../shared/fechas.js';

export interface DependenciasAlerta {
  alertas: AlertaRepository;
  lotes: InventarioRepository;
  bitacora: BitacoraService;
  log: Logger;
  ahora?: () => Date;
}

export interface ResultadoGeneracion extends ResultadoSincronizacion {
  bloqueados: number;
  vigentes: number;
}

/**
 * Alertas de vencimiento y de stock bajo (RF-05, RF-06). `generar` es idempotente: se puede correr cada hora
 * (tarea programada) o a pedido, sin duplicar alertas.
 */
export class AlertaService {
  private readonly d: DependenciasAlerta;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasAlerta) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  async listar(filtro: FiltroAlerta, ctx: Contexto): Promise<AlertaDTO[]> {
    const { sucursalId, denegado } = sucursalVisible(ctx, filtro.sucursalId);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    return this.d.alertas.listar({ ...filtro, sucursalId });
  }

  /** `ctx` es null cuando la ejecuta la tarea programada (el usuario del sistema no existe en la bitacora). */
  async generar(ctx: Contexto | null): Promise<ResultadoGeneracion> {
    const ahora = this.ahora();
    const hoy = fechaLocal(ahora);
    const bloqueados = await this.bloquearVencidos(hoy, ctx);
    const lotes = await this.d.lotes.listarLotes({});
    const vigentes = [...alertasDeVencimiento(lotes, hoy), ...alertasDeStock(agruparInventario(lotes, hoy))];
    const resultado = await this.d.alertas.sincronizar(vigentes, ahora);
    this.d.log.info({ bloqueados: bloqueados.length, vigentes: vigentes.length, ...resultado }, 'Alertas de inventario generadas');
    return { ...resultado, bloqueados: bloqueados.length, vigentes: vigentes.length };
  }

  async atender(id: number, ctx: Contexto): Promise<AlertaDTO> {
    const alerta = await this.d.alertas.buscarPorId(id);
    if (!alerta) throw NotFoundError('Alerta');
    if (!puedeOperarEn(ctx, alerta.sucursalId)) throw ForbiddenError('Solo puede atender alertas de su sucursal');
    if (alerta.estado !== 'ABIERTA') throw ConflictError('La alerta ya fue atendida o resuelta');
    const atendida = await this.d.alertas.atender(id, ctx.usuarioId, this.ahora());
    await this.d.bitacora.registrar({ ...ctx, accion: 'ALERTA_ATENDIDA', entidad: 'ALERTA', entidadId: id, detalle: { tipo: alerta.tipo, clave: alerta.clave } });
    return atendida;
  }

  /** Bloqueo incondicional de vencidos: un lote que vence hoy o antes pasa a cuarentena y deja de venderse. */
  private async bloquearVencidos(hoy: FechaIso, ctx: Contexto | null) {
    const bloqueados = await this.d.lotes.bloquearVencidos(hoy);
    for (const l of bloqueados) {
      this.d.log.warn({ loteId: l.id, numeroLote: l.numeroLote, sucursalId: l.sucursalId, stock: l.stockActual, vencio: l.fechaVencimiento }, 'Lote vencido enviado a cuarentena');
      await this.d.bitacora.registrar({
        usuarioId: ctx?.usuarioId ?? null, ip: ctx?.ip ?? null, accion: 'LOTE_BLOQUEADO', entidad: 'LOTE_MEDICAMENTO', entidadId: l.id,
        detalle: { numeroLote: l.numeroLote, sucursalId: l.sucursalId, stock: l.stockActual, vencio: l.fechaVencimiento },
      });
    }
    return bloqueados;
  }
}

const alertasDeVencimiento = (lotes: readonly LoteDTO[], hoy: FechaIso): NuevaAlerta[] =>
  lotes.filter((l) => l.stockActual > 0).flatMap((l) => alertaDeLote(l, hoy) ?? []);

const alertaDeLote = (l: LoteDTO, hoy: FechaIso): NuevaAlerta | null => {
  const color = semaforo(l.fechaVencimiento, hoy);
  if (color === 'VERDE') return null;
  const dias = diasEntre(hoy, l.fechaVencimiento);
  const base = { sucursalId: l.sucursalId, medicamentoId: l.medicamentoId, loteId: l.id };
  const donde = `${l.medicamentoNombre}, lote ${l.numeroLote} (${l.sucursalNombre})`;
  if (color === 'VENCIDO') {
    return { ...base, tipo: 'LOTE_VENCIDO', nivel: 'ROJO', clave: `VENCIDO:${l.id}`, mensaje: `Vencido: ${donde}. ${l.stockActual} unidades retenidas` };
  }
  return { ...base, tipo: 'VENCIMIENTO_PROXIMO', nivel: color, clave: `VENC:${l.id}:${color}`, mensaje: `Vence en ${dias} dias: ${donde}. ${l.stockActual} unidades` };
};

const nivelDeStock = (i: ItemInventario): 'ROJO' | 'AMARILLO' | null => {
  if (i.bajoMinimo) return 'ROJO';
  return i.enReorden ? 'AMARILLO' : null;
};

const alertasDeStock = (items: readonly ItemInventario[]): NuevaAlerta[] =>
  items.flatMap((i): NuevaAlerta[] => {
    const nivel = nivelDeStock(i);
    if (!nivel) return [];
    const limite = nivel === 'ROJO' ? i.stockMinimo : i.puntoReorden;
    return [{
      tipo: 'STOCK_BAJO', nivel, sucursalId: i.sucursalId, medicamentoId: i.medicamentoId, loteId: null,
      clave: `STOCK:${i.sucursalId}:${i.medicamentoId}:${nivel}`,
      mensaje: `Stock ${nivel === 'ROJO' ? 'bajo el minimo' : 'en punto de reorden'}: ${i.medicamentoNombre} (${i.sucursalNombre}) tiene ${i.stockDisponible}, limite ${limite}`,
    }];
  });
