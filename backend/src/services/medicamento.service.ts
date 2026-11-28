import type {
  CambiosMedicamento,
  FiltroMedicamento,
  MedicamentoDTO,
  MedicamentoRepository,
  NuevoMedicamento,
} from '../repositories/medicamento.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import type { Contexto } from '../shared/contexto.js';
import { ConflictError, NotFoundError } from '../shared/errors.js';

export interface DependenciasMedicamento {
  medicamentos: MedicamentoRepository;
  bitacora: BitacoraService;
}

/** Catalogo de medicamentos (RF-01, RF-02). Toda alta, cambio o baja queda en la bitacora. */
export class MedicamentoService {
  private readonly medicamentos: MedicamentoRepository;
  private readonly bitacora: BitacoraService;

  constructor(deps: DependenciasMedicamento) {
    this.medicamentos = deps.medicamentos;
    this.bitacora = deps.bitacora;
  }

  listar(filtro: FiltroMedicamento): Promise<MedicamentoDTO[]> {
    return this.medicamentos.listar(filtro);
  }

  async obtener(id: number): Promise<MedicamentoDTO> {
    const m = await this.medicamentos.buscarPorId(id);
    if (!m) throw NotFoundError('Medicamento');
    return m;
  }

  /** Busqueda del mostrador por lectura de codigo de barras (RF-08). */
  async obtenerPorCodigo(codigoBarras: string): Promise<MedicamentoDTO> {
    const m = await this.medicamentos.buscarPorCodigo(codigoBarras);
    if (!m) throw NotFoundError('Medicamento');
    return m;
  }

  async crear(datos: NuevoMedicamento, ctx: Contexto): Promise<MedicamentoDTO> {
    if (await this.medicamentos.buscarPorCodigo(datos.codigoBarras)) {
      throw ConflictError('Ya existe un medicamento con ese codigo de barras');
    }
    const creado = await this.medicamentos.crear(datos);
    await this.bitacora.registrar({
      ...ctx, accion: 'MEDICAMENTO_CREADO', entidad: 'MEDICAMENTO', entidadId: creado.id,
      detalle: { codigoBarras: creado.codigoBarras, nombre: creado.nombreComercial },
    });
    return creado;
  }

  async actualizar(id: number, cambios: CambiosMedicamento, ctx: Contexto): Promise<MedicamentoDTO> {
    const antes = await this.obtener(id);
    const despues = await this.medicamentos.actualizar(id, cambios);
    await this.bitacora.registrar({
      ...ctx, accion: 'MEDICAMENTO_ACTUALIZADO', entidad: 'MEDICAMENTO', entidadId: id,
      detalle: { antes: diferencias(antes, cambios), despues: cambios },
    });
    return despues;
  }

  /** Baja logica: el producto deja de ofrecerse pero conserva su historia. No se permite si aun hay unidades. */
  async darDeBaja(id: number, ctx: Contexto): Promise<void> {
    const m = await this.obtener(id);
    if (m.estado === 'INACTIVO') return;
    const existencias = await this.medicamentos.stockTotal(id);
    if (existencias > 0) throw ConflictError(`No se puede dar de baja: quedan ${existencias} unidades en inventario`);
    await this.medicamentos.actualizar(id, { estado: 'INACTIVO' });
    await this.bitacora.registrar({ ...ctx, accion: 'MEDICAMENTO_BAJA', entidad: 'MEDICAMENTO', entidadId: id, detalle: { nombre: m.nombreComercial } });
  }
}

/** Valores anteriores de solo los campos que cambian (para la bitacora). */
const diferencias = (antes: MedicamentoDTO, cambios: CambiosMedicamento): Record<string, unknown> =>
  Object.fromEntries(Object.keys(cambios).map((campo) => [campo, antes[campo as keyof MedicamentoDTO]]));
