/** Quien ejecuta la accion y desde donde: se pasa a los services para la bitacora y para limitar el alcance por sucursal. */
export interface Contexto {
  usuarioId: number | null;
  ip: string | null;
  /** Sucursal y rol del usuario autenticado (permiten aplicar el alcance "su sucursal" de la matriz de roles). */
  sucursalId?: number | null;
  rol?: string | null;
}
