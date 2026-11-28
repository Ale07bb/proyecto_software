import type { PrismaClient, Proveedor } from '@prisma/client';

export interface ProveedorDTO {
  id: number;
  nit: string;
  razonSocial: string;
  contactoNombre: string;
  telefono: string;
  email: string;
  estado: string;
}

export interface FiltroProveedor {
  texto?: string;
  estado?: string;
}

export interface NuevoProveedor {
  nit: string;
  razonSocial: string;
  contactoNombre: string;
  telefono: string;
  email: string;
}

/** El NIT identifica fiscalmente al proveedor y no se cambia; lo demas si. */
export type CambiosProveedor = Partial<Omit<NuevoProveedor, 'nit'>> & { estado?: string };

export interface ProveedorRepository {
  listar(filtro: FiltroProveedor): Promise<ProveedorDTO[]>;
  buscarPorId(id: number): Promise<ProveedorDTO | null>;
  buscarPorNit(nit: string): Promise<ProveedorDTO | null>;
  crear(datos: NuevoProveedor): Promise<ProveedorDTO>;
  actualizar(id: number, cambios: CambiosProveedor): Promise<ProveedorDTO>;
  /** Ordenes PENDIENTE o PARCIAL del proveedor (para impedir su baja mientras haya mercaderia por llegar). */
  ordenesAbiertas(id: number): Promise<number>;
}

const aDTO = (p: Proveedor): ProveedorDTO => ({
  id: p.id,
  nit: p.nit,
  razonSocial: p.razonSocial,
  contactoNombre: p.contactoNombre,
  telefono: p.telefono,
  email: p.email,
  estado: p.estado,
});

export const crearProveedorRepository = (db: PrismaClient): ProveedorRepository => ({
  listar: async ({ texto, estado }) => {
    const filas = await db.proveedor.findMany({
      where: {
        ...(estado && { estado }),
        ...(texto && {
          OR: [
            { razonSocial: { contains: texto, mode: 'insensitive' } },
            { contactoNombre: { contains: texto, mode: 'insensitive' } },
            { nit: { contains: texto } },
          ],
        }),
      },
      orderBy: { razonSocial: 'asc' },
    });
    return filas.map(aDTO);
  },
  buscarPorId: async (id) => {
    const fila = await db.proveedor.findUnique({ where: { id } });
    return fila && aDTO(fila);
  },
  buscarPorNit: async (nit) => {
    const fila = await db.proveedor.findUnique({ where: { nit } });
    return fila && aDTO(fila);
  },
  crear: async (datos) => aDTO(await db.proveedor.create({ data: datos })),
  actualizar: async (id, cambios) => aDTO(await db.proveedor.update({ where: { id }, data: cambios })),
  ordenesAbiertas: (id) => db.ordenCompra.count({ where: { proveedorId: id, estado: { in: ['PENDIENTE', 'PARCIAL'] } } }),
});
