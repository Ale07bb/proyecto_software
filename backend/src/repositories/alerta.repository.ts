import type { PrismaClient } from '@prisma/client';

export type TipoAlerta = 'VENCIMIENTO_PROXIMO' | 'LOTE_VENCIDO' | 'STOCK_BAJO';
export type NivelAlerta = 'ROJO' | 'AMARILLO';

export interface NuevaAlerta {
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  sucursalId: number;
  medicamentoId: number;
  loteId: number | null;
  mensaje: string;
  /** Identifica la condicion: la misma condicion abierta no se duplica. */
  clave: string;
}

export interface AlertaDTO extends NuevaAlerta {
  id: number;
  estado: string;
  creadaEn: Date;
  cerradaEn: Date | null;
  sucursalNombre: string;
  medicamentoNombre: string;
}

export interface FiltroAlerta {
  estado?: string;
  sucursalId?: number;
  tipo?: string;
}

export interface ResultadoSincronizacion {
  creadas: number;
  resueltas: number;
}

export interface AlertaRepository {
  listar(filtro: FiltroAlerta): Promise<AlertaDTO[]>;
  buscarPorId(id: number): Promise<AlertaDTO | null>;
  /**
   * Deja abiertas exactamente las alertas de `vigentes`: crea las que faltan (sin duplicar)
   * y marca RESUELTA toda alerta abierta cuya condicion ya no existe (por ejemplo, se repuso el stock).
   */
  sincronizar(vigentes: NuevaAlerta[], ahora: Date): Promise<ResultadoSincronizacion>;
  atender(id: number, usuarioId: number | null, ahora: Date): Promise<AlertaDTO>;
}

const INCLUDE = { sucursal: true, medicamento: true } as const;

type Fila = Awaited<ReturnType<PrismaClient['alerta']['findFirstOrThrow']>> & { sucursal: { nombre: string }; medicamento: { nombreComercial: string } };

const aDTO = (a: Fila): AlertaDTO => ({
  id: a.id,
  tipo: a.tipo as TipoAlerta,
  nivel: a.nivel as NivelAlerta,
  sucursalId: a.sucursalId,
  medicamentoId: a.medicamentoId,
  loteId: a.loteId,
  mensaje: a.mensaje,
  clave: a.clave,
  estado: a.estado,
  creadaEn: a.creadaEn,
  cerradaEn: a.cerradaEn,
  sucursalNombre: a.sucursal.nombre,
  medicamentoNombre: a.medicamento.nombreComercial,
});

export const crearAlertaRepository = (db: PrismaClient): AlertaRepository => ({
  listar: async ({ estado, sucursalId, tipo }) => {
    const filas = await db.alerta.findMany({
      where: { ...(estado && { estado }), ...(sucursalId !== undefined && { sucursalId }), ...(tipo && { tipo }) },
      include: INCLUDE,
      // Rojas primero, despues las mas nuevas.
      orderBy: [{ nivel: 'desc' }, { id: 'desc' }],
    });
    return filas.map(aDTO);
  },

  buscarPorId: async (id) => {
    const fila = await db.alerta.findUnique({ where: { id }, include: INCLUDE });
    return fila && aDTO(fila);
  },

  sincronizar: (vigentes, ahora) =>
    db.$transaction(async (tx) => {
      // El indice unico parcial (clave, estado ABIERTA o ATENDIDA) hace que skipDuplicates ignore las ya abiertas.
      const { count: creadas } = await tx.alerta.createMany({ data: vigentes, skipDuplicates: true });
      const yaNoVigente = { clave: { notIn: vigentes.map((v) => v.clave) } };
      const { count: resueltas } = await tx.alerta.updateMany({
        where: { estado: 'ABIERTA', ...yaNoVigente },
        data: { estado: 'RESUELTA', cerradaEn: ahora },
      });
      // Una alerta atendida deja de contar cuando la condicion desaparece (conserva quien y cuando la atendio).
      await tx.alerta.updateMany({ where: { estado: 'ATENDIDA', ...yaNoVigente }, data: { estado: 'RESUELTA' } });
      return { creadas, resueltas };
    }),

  atender: async (id, usuarioId, ahora) => {
    const fila = await db.alerta.update({ where: { id }, data: { estado: 'ATENDIDA', cerradaEn: ahora, atendidaPor: usuarioId }, include: INCLUDE });
    return aDTO(fila);
  },
});
