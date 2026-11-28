import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, textoError } from '@/api/client';
import { listarMedicamentos, obtenerPorCodigo, type Medicamento } from '@/api/inventario';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  alElegir: (medicamento: Medicamento) => void;
  /** Mensaje para el aviso de la pantalla (sin resultados, error de red...). */
  alAvisar: (texto: string | null) => void;
}

/**
 * Busca por codigo de barras (el lector escribe como teclado y termina con Enter) y, si no hay coincidencia exacta,
 * por nombre. Un solo resultado se agrega solo; si hay varios se ofrecen para elegir con el teclado.
 */
export function BuscadorProducto({ alElegir, alAvisar }: Props) {
  const { t } = useIdioma();
  const entrada = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [opciones, setOpciones] = useState<Medicamento[]>([]);
  useEffect(() => entrada.current?.focus(), []);

  const elegir = (m: Medicamento) => {
    alElegir(m);
    setTexto('');
    setOpciones([]);
    entrada.current?.focus(); // listo para el siguiente escaneo
  };

  const buscar = async (e: FormEvent) => {
    e.preventDefault();
    const q = texto.trim();
    if (!q) return;
    alAvisar(null);
    try {
      const exacto = await obtenerPorCodigo(q).catch((err: unknown) =>
        err instanceof ApiError && (err.status === 404 || err.status === 400) ? null : Promise.reject(err),
      );
      if (exacto) return elegir(exacto);
      const lista = await listarMedicamentos(q, 'ACTIVO');
      const primerResultado = lista[0];
      if (lista.length === 1 && primerResultado) return elegir(primerResultado);
      setOpciones(lista);
      alAvisar(lista.length === 0 ? t('ventas.sinResultados') : t('ventas.elegir'));
    } catch (err) {
      alAvisar(textoError(err));
    }
  };

  return (
    <div className="space-y-2">
      <form role="search" onSubmit={(e) => void buscar(e)}>
        <label htmlFor="v-buscar" className="mb-1 block text-sm font-medium">{t('ventas.buscar')}</label>
        <input id="v-buscar" ref={entrada} className={estiloCampo} autoComplete="off" aria-describedby="v-buscar-ayuda" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <p id="v-buscar-ayuda" className="mt-1 text-xs text-slate-600">{t('ventas.buscarAyuda')}</p>
      </form>
      {opciones.length > 1 && (
        <ul className="space-y-1">
          {opciones.map((m) => (
            <li key={m.id}><button type="button" className="w-full rounded border border-slate-400 px-3 py-2 text-left" onClick={() => elegir(m)}>{t('ventas.agregar')} {m.nombreComercial} — {m.concentracion}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
