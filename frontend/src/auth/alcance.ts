/**
 * Roles que solo ven y operan su propia sucursal (igual que en el servidor: `shared/alcance.ts`).
 * Aqui solo decide si se muestra el selector de sucursal; el servidor valida cada peticion.
 */
const ROLES_LOCALES = ['ADMIN_SUCURSAL', 'AUXILIAR_FARMACIA'];

export const esRolLocal = (rol: string | undefined): boolean => rol !== undefined && ROLES_LOCALES.includes(rol);
