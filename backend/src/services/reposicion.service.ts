import type { InventarioRepository, LoteDTO } from '../repositories/inventario.repository.js';
import type { MedicamentoDTO, MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { OrdenCompraRepository, PendienteEnCamino, UltimaCompra } from '../repositories/ordenCompra.repository.js';
import type { SucursalDTO, SucursalRepository } from '../repositories/sucursal.repository.js';
import { cantidadSugerida, costoReferencia } from './compras.reglas.js';
import { stockDespachable } from './inventario.reglas.js';
import { sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { ForbiddenError } from '../shared/errors.js';
import { fechaLocal } from '../shared/fechas.js';

export interface DependenciasReposicion {
  medicamentos: MedicamentoRepository;
  lotes: InventarioRepository;
  sucursales: SucursalRepository;
  ordenes: OrdenCompraRepository;
  ahora?: () => Date;
}

export interface SugerenciaReposicion {
  sucursalId: number;
  sucursalNombre: string;
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  stockDisponible: number;
  stockMinimo: number;
  puntoReorden: number;
  /** Unidades ya pedidas en ordenes abiertas (no se vuelven a sugerir). */
  enCamino: number;
  cantidadSugerida: number;
  /** CRITICA si ya esta en el stock minimo o por debajo; REORDEN si solo llego al punto de reorden. */
  urgencia: 'CRITICA' | 'REORDEN';
  proveedorSugeridoId: number | null;
  proveedorSugeridoNombre: string | null;
  costoReferencia: number | null;
}

interface Contextos {
  lotesPorClave: Map<string, LoteDTO[]>;
  enCamino: Map<string, number>;
  ultimas: Map<number, UltimaCompra>;
  hoy: string;
}

const clave = (sucursalId: number, medicamentoId: number) => `${sucursalId}:${medicamentoId}`;

const agrupar = <T>(items: readonly T[], claveDe: (i: T) => string): Map<string, T[]> => {
  const mapa = new Map<string, T[]>();
  for (const i of items) mapa.set(claveDe(i), [...(mapa.get(claveDe(i)) ?? []), i]);
  return mapa;
};

const sumarEnCamino = (pendientes: readonly PendienteEnCamino[]): Map<string, number> => {
  const mapa = new Map<string, number>();
  for (const p of pendientes) mapa.set(clave(p.sucursalId, p.medicamentoId), (mapa.get(clave(p.sucursalId, p.medicamentoId)) ?? 0) + p.cantidad);
  return mapa;
};

/** Reposicion automatizada (W04 3): lo que esta en el punto de reorden o debajo, descontando lo que ya viene en camino. */
export class ReposicionService {
  private readonly d: DependenciasReposicion;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasReposicion) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  async sugerida(filtro: { sucursalId?: number }, ctx: Contexto): Promise<SugerenciaReposicion[]> {
    const { sucursalId, denegado } = sucursalVisible(ctx, filtro.sucursalId);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    const [medicamentos, sucursales, lotes, pendientes, ultimas] = await Promise.all([
      this.d.medicamentos.listar({ estado: 'ACTIVO' }),
      this.d.sucursales.listar({}),
      this.d.lotes.listarLotes({ sucursalId }),
      this.d.ordenes.enCamino(sucursalId),
      this.d.ordenes.ultimasCompras(),
    ]);
    const datos: Contextos = {
      lotesPorClave: agrupar(lotes, (l) => clave(l.sucursalId, l.medicamentoId)),
      enCamino: sumarEnCamino(pendientes),
      ultimas: new Map(ultimas.map((u) => [u.medicamentoId, u])),
      hoy: fechaLocal(this.ahora()),
    };
    const activas = sucursales.filter((s) => s.estado === 'ACTIVA' && (sucursalId === undefined || s.id === sucursalId));
    const candidatos = medicamentos.filter((m) => m.puntoReorden > 0);
    const filas = activas.flatMap((s) => candidatos.map((m) => sugerir(s, m, datos)).filter((f): f is SugerenciaReposicion => f !== null));
    return filas.sort((a, b) => Number(b.urgencia === 'CRITICA') - Number(a.urgencia === 'CRITICA') || a.stockDisponible / a.puntoReorden - b.stockDisponible / b.puntoReorden);
  }
}

const urgenciaDe = (m: MedicamentoDTO, stockDisponible: number): SugerenciaReposicion['urgencia'] =>
  m.stockMinimo > 0 && stockDisponible <= m.stockMinimo ? 'CRITICA' : 'REORDEN';

/** A quien y a que costo se compro la ultima vez; si nunca se compro, el costo de lo que hay en los lotes. */
const referenciaDeCompra = (ultima: UltimaCompra | undefined, lotes: LoteDTO[]) => ({
  proveedorSugeridoId: ultima?.proveedorId ?? null,
  proveedorSugeridoNombre: ultima?.proveedorNombre ?? null,
  costoReferencia: ultima?.costoUnitario ?? costoReferencia(lotes),
});

const sugerir = (s: SucursalDTO, m: MedicamentoDTO, datos: Contextos): SugerenciaReposicion | null => {
  const k = clave(s.id, m.id);
  const lotes = datos.lotesPorClave.get(k) ?? [];
  const stockDisponible = stockDespachable(lotes, datos.hoy);
  const enCamino = datos.enCamino.get(k) ?? 0;
  const cantidad = cantidadSugerida({ stockDisponible, enCamino, puntoReorden: m.puntoReorden });
  if (cantidad === 0) return null;
  return {
    sucursalId: s.id,
    sucursalNombre: s.nombre,
    medicamentoId: m.id,
    medicamentoNombre: m.nombreComercial,
    codigoBarras: m.codigoBarras,
    stockDisponible,
    stockMinimo: m.stockMinimo,
    puntoReorden: m.puntoReorden,
    enCamino,
    cantidadSugerida: cantidad,
    urgencia: urgenciaDe(m, stockDisponible),
    ...referenciaDeCompra(datos.ultimas.get(m.id), lotes),
  };
};
