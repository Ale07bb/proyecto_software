import type { Contexto } from './contexto.js';

/** Roles que solo ven y operan su propia sucursal (matriz de roles, "Su sucursal"). */
const ROLES_VISTA_LOCAL: readonly string[] = ['ADMIN_SUCURSAL', 'AUXILIAR_FARMACIA', 'ENCARGADO_BODEGA'];
const ROL_TOTAL = 'ADMINISTRADOR';

/** Sucursal que se debe consultar: los roles locales siempre la suya; el resto puede elegir (o ver todas). */
export const sucursalVisible = (actor: Contexto, pedida?: number): { sucursalId?: number; denegado: boolean } => {
  if (!actor.rol || !ROLES_VISTA_LOCAL.includes(actor.rol)) return { sucursalId: pedida, denegado: false };
  const propia = actor.sucursalId ?? undefined;
  return { sucursalId: propia, denegado: pedida !== undefined && pedida !== propia };
};

/** Solo el administrador opera en cualquier sucursal; los demas, en la suya. */
export const puedeOperarEn = (actor: Contexto, sucursalId: number): boolean =>
  actor.rol === ROL_TOTAL || actor.sucursalId === sucursalId;
