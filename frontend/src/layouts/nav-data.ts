import type es from '@/i18n/es.json';

export type ClaveTexto = keyof typeof es;

export interface EnlaceNav {
  ruta: string;
  texto: ClaveTexto;
  permiso?: string;
  icono: string;
}

export interface GrupoNav {
  id: string;
  titulo: string;
  enlaces: EnlaceNav[];
}

export const GRUPOS_NAV: GrupoNav[] = [
  {
    id: 'almacen',
    titulo: 'Almacén y Stock',
    enlaces: [
      { ruta: '/', texto: 'nav.inicio', icono: 'LayoutDashboard' },
      { ruta: '/catalogo', texto: 'nav.catalogo', permiso: 'catalogo:ver', icono: 'Pill' },
      { ruta: '/inventario', texto: 'nav.inventario', permiso: 'inventario:ver', icono: 'Boxes' },
      { ruta: '/alertas', texto: 'nav.alertas', permiso: 'inventario:ver', icono: 'AlertTriangle' },
    ],
  },
  {
    id: 'logistica',
    titulo: 'Logística y Compras',
    enlaces: [
      { ruta: '/transferencias', texto: 'nav.transferencias', permiso: 'transferencias:ver', icono: 'Truck' },
      { ruta: '/compras', texto: 'nav.compras', permiso: 'compras:ver', icono: 'ShoppingCart' },
      { ruta: '/proveedores', texto: 'nav.proveedores', permiso: 'compras:ver', icono: 'Building2' },
      { ruta: '/reposicion', texto: 'nav.reposicion', permiso: 'compras:ver', icono: 'RefreshCw' },
      { ruta: '/precios', texto: 'nav.precios', permiso: 'compras:ver', icono: 'Tag' },
    ],
  },
  {
    id: 'operaciones',
    titulo: 'Operaciones y Gobierno',
    enlaces: [
      { ruta: '/ventas', texto: 'nav.ventas', permiso: 'ventas:vender', icono: 'Receipt' },
      { ruta: '/ventas/historial', texto: 'nav.historial', permiso: 'ventas:ver', icono: 'History' },
      { ruta: '/contabilidad', texto: 'nav.contabilidad', permiso: 'contabilidad:ver', icono: 'BookOpen' },
      { ruta: '/reportes', texto: 'nav.reportes', permiso: 'reportes:ver', icono: 'BarChart3' },
      { ruta: '/notificaciones', texto: 'nav.notificaciones', permiso: 'reportes:ver', icono: 'Bell' },
      { ruta: '/biometria', texto: 'nav.biometria', permiso: 'inventario:ver', icono: 'Fingerprint' },
      { ruta: '/respaldos', texto: 'nav.respaldos', permiso: 'usuarios:gestionar', icono: 'Database' },
      { ruta: '/usuarios', texto: 'nav.usuarios', permiso: 'usuarios:gestionar', icono: 'Users' },
      { ruta: '/bitacora', texto: 'nav.bitacora', permiso: 'bitacora:ver', icono: 'ShieldCheck' },
    ],
  },
];
