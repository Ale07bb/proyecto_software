/**
 * Catalogo de permisos y matriz rol -> permisos (GUIA_SISTEMA_WEB_SIGFAR.md, seccion 4).
 * Cada ruta protegida exige un permiso; los roles se arman con permisos. Los lotes siguientes agregan los suyos.
 */
export const PERMISOS = [
  'usuarios:gestionar',
  'bitacora:ver',
  'catalogo:ver',
  'catalogo:gestionar',
  'inventario:ver',
  'inventario:registrar',
  'transferencias:ver',
  'transferencias:solicitar',
  'transferencias:despachar',
  'transferencias:aprobar',
  'transferencias:recibir',
  'compras:ver',
  'compras:gestionar',
  'compras:recibir',
  'ventas:ver',
  'ventas:vender',
  'ventas:anular',
  'contabilidad:ver',
  'contabilidad:gestionar',
  'reportes:ver',
] as const;

export type Permiso = (typeof PERMISOS)[number];

export const NOMBRES_ROL = [
  'ADMINISTRADOR',
  'ADMIN_SUCURSAL',
  'AUXILIAR_FARMACIA',
  'ENCARGADO_BODEGA',
  'RESP_COMPRAS',
  'CONTADOR',
] as const;
export type NombreRol = (typeof NOMBRES_ROL)[number];

export const PERMISOS_POR_ROL: Record<NombreRol, readonly Permiso[]> = {
  ADMINISTRADOR: PERMISOS,
  ADMIN_SUCURSAL: ['catalogo:ver', 'inventario:ver', 'transferencias:ver', 'transferencias:solicitar', 'transferencias:recibir', 'compras:ver', 'ventas:ver', 'ventas:vender', 'ventas:anular', 'reportes:ver'],
  AUXILIAR_FARMACIA: ['catalogo:ver', 'inventario:ver', 'ventas:ver', 'ventas:vender'],
  ENCARGADO_BODEGA: ['catalogo:ver', 'inventario:ver', 'inventario:registrar', 'transferencias:ver', 'transferencias:despachar', 'compras:ver', 'compras:recibir', 'reportes:ver'],
  RESP_COMPRAS: ['catalogo:ver', 'inventario:ver', 'compras:ver', 'compras:gestionar', 'compras:recibir', 'reportes:ver'],
  CONTADOR: ['compras:ver', 'ventas:ver', 'contabilidad:ver', 'contabilidad:gestionar', 'bitacora:ver', 'reportes:ver'],
};

/** Roles obligados a usar doble autenticacion (W04 4.2: contrasenas robustas y 2FA). */
export const ROLES_CON_2FA: readonly string[] = ['ADMINISTRADOR', 'CONTADOR'];

export const esPermiso = (valor: string): valor is Permiso => (PERMISOS as readonly string[]).includes(valor);
