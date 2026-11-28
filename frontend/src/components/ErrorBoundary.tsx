import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { reportarError } from '@/observabilidad/reportar';

interface Estado {
  idIncidente: string | null;
}

function PantallaError({ idIncidente }: { idIncidente: string }) {
  const { t } = useIdioma();
  return (
    <div role="alert" className="mx-auto mt-24 max-w-lg rounded-lg bg-white p-6 text-center shadow">
      <h1 className="mb-2 text-xl font-bold">{t('error.inesperado')}</h1>
      <p className="mb-3 text-slate-600">{t('error.inesperadoDetalle')}</p>
      <p className="mb-4 text-sm text-slate-500">
        {t('error.codigoSoporte')}: <code className="font-mono">{idIncidente.slice(0, 8)}</code>
      </p>
      <button type="button" className="rounded bg-emerald px-4 py-2 font-medium text-white" onClick={() => window.location.assign('/')}>
        {t('error.volver')}
      </button>
    </div>
  );
}

/** Ultima red de seguridad de la interfaz: un fallo al dibujar no deja la pantalla en blanco y queda en el log. */
export class ErrorBoundary extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { idIncidente: null };

  static getDerivedStateFromError(): Estado {
    return { idIncidente: crypto.randomUUID() };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const pila = info.componentStack ? `${error.stack ?? ''}\nComponentes:${info.componentStack}` : error.stack;
    const reportado = Object.assign(new Error(error.message), { stack: pila });
    reportarError(reportado, 'ErrorBoundary', this.state.idIncidente ?? undefined);
  }

  render() {
    return this.state.idIncidente ? <PantallaError idIncidente={this.state.idIncidente} /> : this.props.children;
  }
}
