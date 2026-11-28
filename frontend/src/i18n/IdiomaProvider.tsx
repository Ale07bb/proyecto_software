import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import es from './es.json';
import en from './en.json';

export type Idioma = 'es' | 'en';
type Clave = keyof typeof es;

const textos: Record<Idioma, Record<Clave, string>> = { es, en };

interface Contexto {
  idioma: Idioma;
  cambiarIdioma: (i: Idioma) => void;
  t: (clave: Clave) => string;
}

const IdiomaContext = createContext<Contexto | null>(null);

/** Soporte multilenguaje espanol / ingles (requisito de la ficha W04). */
export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(() => (localStorage.getItem('idioma') === 'en' ? 'en' : 'es'));
  const cambiarIdioma = useCallback((i: Idioma) => {
    localStorage.setItem('idioma', i);
    document.documentElement.lang = i;
    setIdioma(i);
  }, []);
  const valor = useMemo<Contexto>(() => ({ idioma, cambiarIdioma, t: (c) => textos[idioma][c] }), [idioma, cambiarIdioma]);
  return <IdiomaContext.Provider value={valor}>{children}</IdiomaContext.Provider>;
}

export function useIdioma() {
  const ctx = useContext(IdiomaContext);
  if (!ctx) throw new Error('useIdioma debe usarse dentro de IdiomaProvider');
  return ctx;
}
