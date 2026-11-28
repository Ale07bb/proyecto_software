import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useAvisoTransferenciasGlobal } from '@/hooks/useAvisoTransferenciasGlobal';
import { SidebarBodega } from './SidebarBodega';
import { TopHeader } from './TopHeader';

/** Layout unificado de SIGFAR: Sidebar por dominios + Header fijo de 64px + Notificaciones globales. */
export function MainLayout() {
  useAvisoTransferenciasGlobal();

  return (
    <div className="min-h-screen bg-[#F6F7F6] bg-canvas text-slate-900 font-sans antialiased">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-cobalt"
      >
        Saltar al contenido
      </a>
      <SidebarBodega />
      <div className="flex flex-col min-h-screen transition-all duration-200 md:pl-64 min-w-0 overflow-x-hidden">
        <TopHeader />
        <main id="contenido" className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto bg-[#F6F7F6] bg-canvas min-w-0">
          <Outlet />
        </main>
      </div>
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
