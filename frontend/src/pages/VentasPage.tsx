import { useState, type KeyboardEvent } from 'react';
import { registrarVenta, obtenerComprobante, type Comprobante } from '@/api/ventas';
import { listarLotes, type Medicamento } from '@/api/inventario';
import { textoError } from '@/api/client';
import { Aviso, type MensajeAviso } from '@/components/Aviso';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { BuscadorProducto } from './ventas/BuscadorProducto';
import { agregarAlCarrito, Carrito, type LineaCarrito } from './ventas/Carrito';
import { ComprobanteVenta } from './ventas/ComprobanteVenta';

function ajustarLinea(l: LineaCarrito, id: number, cant: number, avisar: (txt: string) => void): LineaCarrito {
  if (l.medicamento.id !== id) return l;
  const val = Math.max(1, cant || 1);
  if (l.stockDisponible !== undefined && val > l.stockDisponible) {
    avisar(`Stock insuficiente de ${l.medicamento.nombreComercial}: sólo hay ${l.stockDisponible} unidades disponibles en esta sucursal`);
    return { ...l, cantidad: Math.min(val, Math.max(1, l.stockDisponible)) };
  }
  return { ...l, cantidad: Math.min(10000, val) };
}

/** Mostrador (RF-08, CU-02): lector de código de barras y teclado (Enter agrega, Ctrl+Enter cobra). */
export function VentasPage() {
  const { t } = useIdioma();
  const [carrito, setCarrito] = useState<LineaCarrito[]>([]);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [cobrando, setCobrando] = useState(false);

  const agregarProducto = (m: Medicamento) => {
    setCarrito((act) => agregarAlCarrito(act, m));
    void listarLotes(m.id)
      .then((lotes) => {
        const disp = lotes.reduce((acc, l) => acc + (l.estado === 'VIGENTE' && l.diasParaVencer > 0 ? l.stockActual : 0), 0);
        setCarrito((act) => act.map((linea) => (linea.medicamento.id === m.id ? { ...linea, stockDisponible: disp } : linea)));
        if (disp === 0) setAviso({ tipo: 'error', texto: `El producto ${m.nombreComercial} no cuenta con stock disponible en esta sucursal` });
      })
      .catch(() => { /* En pruebas o sin conexión, preserva estado base */ });
  };

  const cambiarCantidad = (id: number, cant: number) => {
    setCarrito((act) => act.map((l) => ajustarLinea(l, id, cant, (texto) => setAviso({ tipo: 'error', texto }))));
  };

  const hayExcesoStock = carrito.some((l) => l.stockDisponible !== undefined && l.cantidad > l.stockDisponible);

  const cobrar = async () => {
    if (carrito.length === 0 || cobrando || hayExcesoStock) return;
    setCobrando(true);
    try {
      const v = await registrarVenta(carrito.map((l) => ({ medicamentoId: l.medicamento.id, cantidad: l.cantidad })));
      setComprobante(await obtenerComprobante(v.id));
      setCarrito([]);
      setAviso({ tipo: 'ok', texto: t('ventas.cobrada') });
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    } finally {
      setCobrando(false);
    }
  };

  const atajo = (e: KeyboardEvent) => { if (e.ctrlKey && e.key === 'Enter') void cobrar(); };

  if (comprobante) {
    return (
      <div className="space-y-4">
        <Aviso mensaje={aviso} />
        <ComprobanteVenta comprobante={comprobante} alCerrar={() => { setComprobante(null); setAviso(null); }} />
      </div>
    );
  }

  return (
    <div className="space-y-4" onKeyDown={atajo}>
      <h1 className="text-2xl font-bold">{t('ventas.titulo')}</h1>
      <BuscadorProducto alElegir={agregarProducto} alAvisar={(texto) => setAviso(texto ? { tipo: 'error', texto } : null)} />
      <Aviso mensaje={aviso} />
      <Carrito carrito={carrito} alCambiarCantidad={cambiarCantidad} alQuitar={(id) => setCarrito(carrito.filter((l) => l.medicamento.id !== id))} />
      {carrito.length > 0 && (
        <button type="button" disabled={cobrando || hayExcesoStock} className="rounded bg-cobalt px-6 py-3 text-lg font-semibold text-white disabled:opacity-50" onClick={() => void cobrar()}>
          {t('ventas.cobrar')}
        </button>
      )}
    </div>
  );
}
