export interface MensajeAviso {
  tipo: 'ok' | 'error';
  texto: string;
}

/** Zona de avisos: siempre presente en el DOM (region viva) para que los lectores de pantalla anuncien los cambios. */
export function Aviso({ mensaje }: { mensaje: MensajeAviso | null }) {
  return (
    <p role="status" aria-live="polite" className={`min-h-6 text-sm font-medium ${mensaje?.tipo === 'error' ? 'text-red-700' : 'text-emerald'}`}>
      {mensaje?.texto}
    </p>
  );
}

/** Un aviso explicito (por ejemplo, "guardado") tiene prioridad sobre el error de la carga de datos. */
export const avisoOError = (aviso: MensajeAviso | null, error: string | null): MensajeAviso | null =>
  aviso ?? (error ? { tipo: 'error', texto: error } : null);
