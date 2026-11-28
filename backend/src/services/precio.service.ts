import type { Logger } from 'pino';
import type { InventarioRepository } from '../repositories/inventario.repository.js';
import type { MedicamentoDTO, MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { costoReferencia, margen } from './compras.reglas.js';
import type { Contexto } from '../shared/contexto.js';
import { NotFoundError } from '../shared/errors.js';

export interface DependenciasPrecio {
  medicamentos: MedicamentoRepository;
  lotes: InventarioRepository;
  bitacora: BitacoraService;
  log: Logger;
}

export interface PrecioMedicamento {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  precioVentaBase: number;
  /** Promedio ponderado del costo de las unidades en stock (o del ultimo lote si no hay stock). */
  costoReferencia: number | null;
  /** (precio de venta - costo) / costo; 0.4286 significa 42,86 %. */
  margen: number | null;
  /** true si se vende por debajo del costo. */
  bajoCosto: boolean;
}

/** Precios de venta y margen sobre el costo (W04 4). */
export class PrecioService {
  private readonly d: DependenciasPrecio;

  constructor(deps: DependenciasPrecio) {
    this.d = deps;
  }

  async listar(filtro: { texto?: string }): Promise<PrecioMedicamento[]> {
    const [medicamentos, lotes] = await Promise.all([
      this.d.medicamentos.listar({ estado: 'ACTIVO', texto: filtro.texto }),
      this.d.lotes.listarLotes({}),
    ]);
    const porMedicamento = new Map<number, typeof lotes>();
    for (const l of lotes) porMedicamento.set(l.medicamentoId, [...(porMedicamento.get(l.medicamentoId) ?? []), l]);
    return medicamentos.map((m) => aPrecio(m, costoReferencia(porMedicamento.get(m.id) ?? [])));
  }

  /** Cambia el precio de venta. Vender por debajo del costo se permite (promociones) pero queda marcado y registrado. */
  async fijarPrecio(medicamentoId: number, precioVentaBase: number, ctx: Contexto): Promise<PrecioMedicamento> {
    const antes = await this.d.medicamentos.buscarPorId(medicamentoId);
    if (!antes) throw NotFoundError('Medicamento');
    const despues = await this.d.medicamentos.actualizar(medicamentoId, { precioVentaBase });
    const costo = costoReferencia(await this.d.lotes.listarLotes({ medicamentoId }));
    const precio = aPrecio(despues, costo);
    if (precio.bajoCosto) {
      this.d.log.warn({ medicamentoId, precioVentaBase, costo }, 'Precio de venta por debajo del costo');
    }
    await this.d.bitacora.registrar({
      ...ctx, accion: 'PRECIO_ACTUALIZADO', entidad: 'MEDICAMENTO', entidadId: medicamentoId,
      detalle: { antes: antes.precioVentaBase, despues: precioVentaBase, costoReferencia: costo, margen: precio.margen },
    });
    return precio;
  }
}

const aPrecio = (m: MedicamentoDTO, costo: number | null): PrecioMedicamento => ({
  medicamentoId: m.id,
  codigoBarras: m.codigoBarras,
  nombreComercial: m.nombreComercial,
  precioVentaBase: m.precioVentaBase,
  costoReferencia: costo,
  margen: margen(m.precioVentaBase, costo),
  bajoCosto: costo !== null && m.precioVentaBase < costo,
});
