import { Route, Routes } from 'react-router-dom';
import { RutaProtegida } from './auth/RutaProtegida';
import { MainLayout } from './layouts/MainLayout';
import { AlertasPage } from './pages/AlertasPage';
import { BitacoraPage } from './pages/BitacoraPage';
import { CatalogoPage } from './pages/CatalogoPage';
import { InventarioPage } from './pages/InventarioPage';
import { TransferenciasPage } from './pages/TransferenciasPage';
import { InicioPage } from './pages/InicioPage';
import { LoginPage } from './pages/LoginPage';
import { NoEncontradaPage } from './pages/NoEncontradaPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { HistorialVentasPage } from './pages/HistorialVentasPage';
import { VentasPage } from './pages/VentasPage';
import { OrdenesPage } from './pages/OrdenesPage';
import { PreciosPage } from './pages/PreciosPage';
import { ProveedoresPage } from './pages/ProveedoresPage';
import { ReposicionPage } from './pages/ReposicionPage';
import { ContabilidadPage } from './pages/ContabilidadPage';
import { ReportesPage } from './pages/ReportesPage';
import { NotificacionesPage } from './pages/NotificacionesPage';
import { BiometriaPage } from './pages/BiometriaPage';
import { RespaldosPage } from './pages/RespaldosPage';

/** Mapa de rutas. Cada lote agrega su carpeta en src/pages (inventario, ventas, contabilidad...). */
export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RutaProtegida />}>
        <Route element={<MainLayout />}>
          <Route index element={<InicioPage />} />
          <Route element={<RutaProtegida permiso="catalogo:ver" />}>
            <Route path="catalogo" element={<CatalogoPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="inventario:ver" />}>
            <Route path="inventario" element={<InventarioPage />} />
            <Route path="alertas" element={<AlertasPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="transferencias:ver" />}>
            <Route path="transferencias" element={<TransferenciasPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="compras:ver" />}>
            <Route path="proveedores" element={<ProveedoresPage />} />
            <Route path="compras" element={<OrdenesPage />} />
            <Route path="reposicion" element={<ReposicionPage />} />
            <Route path="precios" element={<PreciosPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="ventas:vender" />}>
            <Route path="ventas" element={<VentasPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="ventas:ver" />}>
            <Route path="ventas/historial" element={<HistorialVentasPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="contabilidad:ver" />}>
            <Route path="contabilidad" element={<ContabilidadPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="reportes:ver" />}>
            <Route path="reportes" element={<ReportesPage />} />
            <Route path="notificaciones" element={<NotificacionesPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="inventario:ver" />}>
            <Route path="biometria" element={<BiometriaPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="usuarios:gestionar" />}>
            <Route path="respaldos" element={<RespaldosPage />} />
            <Route path="usuarios" element={<UsuariosPage />} />
          </Route>
          <Route element={<RutaProtegida permiso="bitacora:ver" />}>
            <Route path="bitacora" element={<BitacoraPage />} />
          </Route>
          <Route path="*" element={<NoEncontradaPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
