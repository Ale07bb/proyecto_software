import { useState } from 'react';
import { actualizarMedicamento, crearMedicamento, darDeBajaMedicamento, listarMedicamentos, type DatosMedicamento, type Medicamento } from '@/api/inventario';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { CatalogoFormModal } from './catalogo/CatalogoFormModal';
import { CatalogoTable } from './catalogo/CatalogoTable';
import { CatalogoToolbar } from './catalogo/CatalogoToolbar';

async function persistirMedicamento(datos: DatosMedicamento, actual: Medicamento | null | undefined, msgOk: string) {
  if (actual) {
    const { codigoBarras: _fijo, ...cambios } = datos;
    await actualizarMedicamento(actual.id, cambios);
  } else {
    await crearMedicamento(datos);
  }
  return msgOk;
}

export function CatalogoPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const puedeGestionar = tiene('catalogo:gestionar');
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [edicion, setEdicion] = useState<{ medicamento: Medicamento | null } | null>(null);
  const [bajaMed, setBajaMed] = useState<Medicamento | null>(null);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const lista = useDatos(() => listarMedicamentos(buscado || undefined), [buscado]);

  const guardar = async (datos: DatosMedicamento) => {
    try {
      const msg = await persistirMedicamento(datos, edicion?.medicamento, t('catalogo.guardado'));
      setEdicion(null);
      setAviso({ tipo: 'ok', texto: msg });
      lista.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  const ejecutarBaja = async () => {
    if (!bajaMed) return;
    try {
      await darDeBajaMedicamento(bajaMed.id);
      setBajaMed(null);
      setAviso(null);
      lista.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        titulo={t('catalogo.titulo')}
        subtitulo="Registro oficial y especificaciones técnicas de medicamentos AGEMED"
        accion={puedeGestionar && (
          <button type="button" onClick={() => setEdicion({ medicamento: null })} className="h-11 rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600">
            {t('catalogo.nuevo')}
          </button>
        )}
      />
      <CatalogoToolbar texto={texto} alCambiar={setTexto} alBuscar={() => setBuscado(texto.trim())} />
      <Aviso mensaje={avisoOError(aviso, lista.error)} />
      {edicion && <CatalogoFormModal inicial={edicion.medicamento} alGuardar={guardar} alCancelar={() => setEdicion(null)} />}
      <CatalogoTable lista={lista.datos ?? []} cargando={lista.cargando} puedeGestionar={puedeGestionar} alEditar={(m) => setEdicion({ medicamento: m })} alDarDeBaja={setBajaMed} />
      <ConfirmModal
        abierto={bajaMed !== null}
        titulo={t('catalogo.baja')}
        mensaje={`${t('catalogo.confirmaBaja')} ${bajaMed?.nombreComercial ?? ''}`}
        esPeligroso
        alConfirmar={() => void ejecutarBaja()}
        alCancelar={() => setBajaMed(null)}
      />
    </div>
  );
}
