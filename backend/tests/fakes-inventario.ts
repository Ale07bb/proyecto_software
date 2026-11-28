import type { AlertaDTO, AlertaRepository } from '../src/repositories/alerta.repository.js';
import type { InventarioRepository, LoteDTO, MovimientoDTO } from '../src/repositories/inventario.repository.js';
import type { MedicamentoDTO, MedicamentoRepository } from '../src/repositories/medicamento.repository.js';
import type { SucursalDTO } from '../src/repositories/sucursal.repository.js';
import type { TransferenciaDTO, TransferenciaRepository } from '../src/repositories/transferencia.repository.js';
import { ConflictError } from '../src/shared/errors.js';
import { aFechaIso } from '../src/shared/fechas.js';

/** Mundo en memoria del lote A3: medicamentos, lotes, kardex, transferencias y alertas comparten el mismo estado. */
export function crearMundoInventario(sucursales: SucursalDTO[]) {
  const meds = new Map<number, MedicamentoDTO>();
  const lotes = new Map<number, LoteDTO>();
  const movimientos: (MovimientoDTO & { sucursalId: number })[] = [];
  const transferencias = new Map<number, TransferenciaDTO>();
  const alertas = new Map<number, AlertaDTO>();
  const seq = { med: 0, lote: 0, mov: 0, trf: 0, alerta: 0 };
  const nombreSucursal = (id: number) => sucursales.find((s) => s.id === id)?.nombre ?? '?';

  const conMed = (l: LoteDTO): LoteDTO => {
    const m = meds.get(l.medicamentoId)!;
    return { ...l, medicamentoNombre: m.nombreComercial, codigoBarras: m.codigoBarras, stockMinimo: m.stockMinimo, puntoReorden: m.puntoReorden };
  };
  const mover = (l: LoteDTO, tipo: string, cantidad: number, quien: { usuarioId: number | null; referencia: string | null }) => {
    movimientos.push({ id: String(++seq.mov), loteId: l.id, sucursalId: l.sucursalId, tipo, cantidad, stockResultante: l.stockActual, referencia: quien.referencia, motivo: null, usuarioId: quien.usuarioId, usuarioNombre: null, fechaHora: new Date() });
  };
  const buscarNumero = (medicamentoId: number, sucursalId: number, numeroLote: string) =>
    [...lotes.values()].find((l) => l.medicamentoId === medicamentoId && l.sucursalId === sucursalId && l.numeroLote === numeroLote);

  /** Alta directa de un medicamento (sin pasar por el service). */
  const sembrarMedicamento = (parcial: Partial<MedicamentoDTO> = {}): MedicamentoDTO => {
    const id = ++seq.med;
    const m: MedicamentoDTO = {
      id, codigoBarras: `77000${id}`, nombreComercial: `Medicamento ${id}`, principioActivo: 'Principio', concentracion: '500 mg',
      formaFarmaceutica: 'Tableta', precioVentaBase: 10, stockMinimo: 0, puntoReorden: 0, registroSanitario: null, estado: 'ACTIVO', ...parcial,
    };
    meds.set(id, m);
    return m;
  };
  /** Alta directa de un lote con stock (sin pasar por la regla de recepcion: sirve para armar vencidos y por vencer). */
  const sembrarLote = (d: { medicamentoId: number; sucursalId: number; numeroLote: string; fechaVencimiento: string; stockActual: number; estado?: string; costoUnitario?: number }): LoteDTO => {
    const l = conMed({
      id: ++seq.lote, sucursalNombre: nombreSucursal(d.sucursalId), fechaFabricacion: '2025-01-01', costoUnitario: d.costoUnitario ?? 5, estado: d.estado ?? 'VIGENTE',
      medicamentoNombre: '', codigoBarras: '', stockMinimo: 0, puntoReorden: 0, ...d,
    });
    lotes.set(l.id, l);
    return l;
  };

  const repoMedicamentos: MedicamentoRepository = {
    listar: async ({ texto, estado }) =>
      [...meds.values()].filter((m) => (!estado || m.estado === estado) && (!texto || `${m.nombreComercial} ${m.principioActivo} ${m.codigoBarras}`.toLowerCase().includes(texto.toLowerCase()))),
    buscarPorId: async (id) => meds.get(id) ?? null,
    buscarPorCodigo: async (c) => [...meds.values()].find((m) => m.codigoBarras === c) ?? null,
    crear: async (d) => sembrarMedicamento({ ...d, registroSanitario: d.registroSanitario ?? null }),
    actualizar: async (id, c) => {
      const m = { ...meds.get(id)!, ...c } as MedicamentoDTO;
      meds.set(id, m);
      return m;
    },
    stockTotal: async (id) => [...lotes.values()].filter((l) => l.medicamentoId === id).reduce((s, l) => s + l.stockActual, 0),
  };

  const repoInventario: InventarioRepository = {
    listarLotes: async ({ sucursalId, medicamentoId, soloConStock }) =>
      [...lotes.values()]
        .filter((l) => (sucursalId === undefined || l.sucursalId === sucursalId) && (medicamentoId === undefined || l.medicamentoId === medicamentoId) && (!soloConStock || l.stockActual > 0))
        .map(conMed)
        .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento) || a.id - b.id),
    buscarLote: async (id) => (lotes.has(id) ? conMed(lotes.get(id)!) : null),
    buscarLotePorNumero: async (m, s, n) => {
      const l = buscarNumero(m, s, n);
      return l ? conMed(l) : null;
    },
    ingresarLote: async (ing) => {
      const existente = buscarNumero(ing.medicamentoId, ing.sucursalId, ing.numeroLote);
      const lote = existente
        ? Object.assign(existente, { stockActual: existente.stockActual + ing.cantidad, costoUnitario: ing.costoUnitario })
        : sembrarLote({ ...ing, stockActual: ing.cantidad });
      if (!existente) lote.fechaFabricacion = ing.fechaFabricacion;
      mover(lote, ing.tipo, ing.cantidad, { usuarioId: ing.usuarioId, referencia: ing.referencia ?? null });
      return conMed(lote);
    },
    bloquearVencidos: async (hoy) => {
      const afectados = [...lotes.values()].filter((l) => l.estado === 'VIGENTE' && l.stockActual > 0 && l.fechaVencimiento <= hoy);
      afectados.forEach((l) => (l.estado = 'CUARENTENA_BAJA'));
      return afectados.map(conMed);
    },
    kardex: async (loteId) => movimientos.filter((m) => m.loteId === loteId),
    actualizarUmbrales: async (id, stockMinimo, puntoReorden) => void Object.assign(meds.get(id)!, { stockMinimo, puntoReorden }),
  };

  const completar = (t: TransferenciaDTO): TransferenciaDTO => ({ ...t, origenNombre: nombreSucursal(t.origenId), destinoNombre: nombreSucursal(t.destinoId) });
  const cambiar = (id: number, de: string, a: Partial<TransferenciaDTO>) => {
    const t = transferencias.get(id)!;
    if (t.estado !== de) throw ConflictError(`La transferencia ya no esta en estado ${de}`);
    const nueva = { ...t, ...a };
    transferencias.set(id, nueva);
    return nueva;
  };
  const repoTransferencias: TransferenciaRepository = {
    crear: async (d) => {
      const t = completar({
        id: ++seq.trf, estado: 'SOLICITADA', origenId: d.origenId, origenNombre: '', destinoId: d.destinoId, destinoNombre: '', solicitanteId: d.solicitanteId,
        fechaSolicitud: new Date(), fechaAprobacion: null, fechaDespacho: null, fechaRecepcion: null, guiaRemision: null, guiaFirma: null, observacion: d.observacion ?? null,
        items: d.items.map((i) => ({ ...i, medicamentoNombre: meds.get(i.medicamentoId)!.nombreComercial })), lotes: [],
      });
      transferencias.set(t.id, t);
      return t;
    },
    buscarPorId: async (id) => transferencias.get(id) ?? null,
    listar: async ({ estado, sucursalId }) =>
      [...transferencias.values()].filter((t) => (!estado || t.estado === estado) && (sucursalId === undefined || t.origenId === sucursalId || t.destinoId === sucursalId)).reverse(),
    aprobar: async (id, _u, fecha) => cambiar(id, 'SOLICITADA', { estado: 'APROBADA', fechaAprobacion: fecha }),
    despachar: async (id, plan) => {
      const salidas = plan.lotes.map((s) => {
        const l = lotes.get(s.loteOrigenId)!;
        if (l.estado !== 'VIGENTE' || l.stockActual < s.cantidad) throw ConflictError('El stock cambio mientras se despachaba; vuelva a intentarlo');
        return { l, s };
      });
      salidas.forEach(({ l, s }) => {
        l.stockActual -= s.cantidad;
        mover(l, 'TRANSFERENCIA_SALIDA', -s.cantidad, { usuarioId: plan.usuarioId, referencia: plan.guiaRemision });
      });
      const copiados = salidas.map(({ l, s }) => ({ loteOrigenId: l.id, medicamentoId: l.medicamentoId, numeroLote: l.numeroLote, fechaFabricacion: l.fechaFabricacion, fechaVencimiento: l.fechaVencimiento, costoUnitario: l.costoUnitario, cantidad: s.cantidad }));
      return cambiar(id, 'APROBADA', { estado: 'DESPACHADA', fechaDespacho: plan.fecha, guiaRemision: plan.guiaRemision, guiaFirma: plan.guiaFirma, lotes: copiados });
    },
    recibir: async (id, usuarioId, fecha) => {
      const t = cambiar(id, 'DESPACHADA', { estado: 'RECEPCIONADA', fechaRecepcion: fecha });
      for (const c of t.lotes) {
        const existente = buscarNumero(c.medicamentoId, t.destinoId, c.numeroLote);
        const lote = existente
          ? Object.assign(existente, { stockActual: existente.stockActual + c.cantidad })
          : sembrarLote({ medicamentoId: c.medicamentoId, sucursalId: t.destinoId, numeroLote: c.numeroLote, fechaVencimiento: c.fechaVencimiento, stockActual: c.cantidad, costoUnitario: c.costoUnitario });
        mover(lote, 'TRANSFERENCIA_ENTRADA', c.cantidad, { usuarioId, referencia: t.guiaRemision });
      }
      return t;
    },
  };

  const repoAlertas: AlertaRepository = {
    listar: async ({ estado, sucursalId, tipo }) =>
      [...alertas.values()].filter((a) => (!estado || a.estado === estado) && (sucursalId === undefined || a.sucursalId === sucursalId) && (!tipo || a.tipo === tipo)),
    buscarPorId: async (id) => alertas.get(id) ?? null,
    sincronizar: async (vigentes, ahora) => {
      const vivas = new Set([...alertas.values()].filter((a) => a.estado !== 'RESUELTA').map((a) => a.clave));
      let creadas = 0;
      for (const v of vigentes.filter((x) => !vivas.has(x.clave))) {
        const id = ++seq.alerta;
        alertas.set(id, { ...v, id, estado: 'ABIERTA', creadaEn: ahora, cerradaEn: null, sucursalNombre: nombreSucursal(v.sucursalId), medicamentoNombre: meds.get(v.medicamentoId)!.nombreComercial });
        creadas++;
      }
      const claves = new Set(vigentes.map((v) => v.clave));
      let resueltas = 0;
      for (const a of alertas.values()) {
        if (a.estado !== 'RESUELTA' && !claves.has(a.clave)) {
          if (a.estado === 'ABIERTA') resueltas++;
          Object.assign(a, { estado: 'RESUELTA', cerradaEn: a.cerradaEn ?? ahora });
        }
      }
      return { creadas, resueltas };
    },
    atender: async (id, _u, ahora) => Object.assign(alertas.get(id)!, { estado: 'ATENDIDA', cerradaEn: ahora }),
  };

  return { meds, lotes, movimientos, transferencias, alertas, sembrarMedicamento, sembrarLote, repoMedicamentos, repoInventario, repoTransferencias, repoAlertas, aFechaIso };
}
