import type { Medicamento, PrismaClient } from '@prisma/client';

export interface MedicamentoDTO {
  id: number;
  codigoBarras: string;
  nombreComercial: string;
  principioActivo: string;
  concentracion: string;
  formaFarmaceutica: string;
  precioVentaBase: number;
  stockMinimo: number;
  puntoReorden: number;
  registroSanitario: string | null;
  estado: string;
}

export interface FiltroMedicamento {
  texto?: string;
  estado?: string;
}

export interface NuevoMedicamento {
  codigoBarras: string;
  nombreComercial: string;
  principioActivo: string;
  concentracion: string;
  formaFarmaceutica: string;
  precioVentaBase: number;
  stockMinimo: number;
  puntoReorden: number;
  registroSanitario?: string | null;
}

export type CambiosMedicamento = Partial<Omit<NuevoMedicamento, 'codigoBarras'>> & { estado?: string };

/** Contrato de la capa de datos del catalogo (patron DAO / Repository). */
export interface MedicamentoRepository {
  listar(filtro: FiltroMedicamento): Promise<MedicamentoDTO[]>;
  buscarPorId(id: number): Promise<MedicamentoDTO | null>;
  buscarPorCodigo(codigoBarras: string): Promise<MedicamentoDTO | null>;
  crear(datos: NuevoMedicamento): Promise<MedicamentoDTO>;
  actualizar(id: number, cambios: CambiosMedicamento): Promise<MedicamentoDTO>;
  /** Unidades en todos los lotes de todas las sucursales (para impedir la baja de un producto con existencias). */
  stockTotal(id: number): Promise<number>;
}

const aDTO = (m: Medicamento): MedicamentoDTO => ({
  id: m.id,
  codigoBarras: m.codigoBarras,
  nombreComercial: m.nombreComercial,
  principioActivo: m.principioActivo,
  concentracion: m.concentracion,
  formaFarmaceutica: m.formaFarmaceutica,
  precioVentaBase: Number(m.precioVentaBase),
  stockMinimo: m.stockMinimo,
  puntoReorden: m.puntoReorden,
  registroSanitario: m.registroSanitario,
  estado: m.estado,
});

export const crearMedicamentoRepository = (db: PrismaClient): MedicamentoRepository => ({
  listar: async ({ texto, estado }) => {
    const filas = await db.medicamento.findMany({
      where: {
        ...(estado && { estado }),
        ...(texto && {
          OR: [
            { nombreComercial: { contains: texto, mode: 'insensitive' } },
            { principioActivo: { contains: texto, mode: 'insensitive' } },
            { codigoBarras: { contains: texto } },
          ],
        }),
      },
      orderBy: { nombreComercial: 'asc' },
    });
    return filas.map(aDTO);
  },
  buscarPorId: async (id) => {
    const fila = await db.medicamento.findUnique({ where: { id } });
    return fila && aDTO(fila);
  },
  buscarPorCodigo: async (codigoBarras) => {
    const fila = await db.medicamento.findUnique({ where: { codigoBarras } });
    return fila && aDTO(fila);
  },
  crear: async (datos) => aDTO(await db.medicamento.create({ data: datos })),
  actualizar: async (id, cambios) => aDTO(await db.medicamento.update({ where: { id }, data: cambios })),
  stockTotal: async (id) => {
    const suma = await db.loteMedicamento.aggregate({ where: { medicamentoId: id }, _sum: { stockActual: true } });
    return suma._sum.stockActual ?? 0;
  },
});
