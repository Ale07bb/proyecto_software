import { describe, it, expect } from 'vitest';
import {
  calcularRotacionInventario,
  calcularResumenFiscal,
  calcularKpisGenerales,
} from '../src/services/reportes.reglas.js';
import {
  esCanalValido,
  validarDestino,
  formatearAlertaVencimiento,
} from '../src/services/notificaciones.reglas.js';
import {
  evaluarAccesoBodegaControlados,
  validarDesafioWebAuthn,
} from '../src/services/biometria.reglas.js';
import {
  calcularFechaExpiracion,
  esRespaldoExpirado,
  generarNombreArchivoRespaldo,
  esChecksumSha256Valido,
} from '../src/services/respaldo.reglas.js';

describe('Reglas puras de Reportes, Indicadores y Fiscalidad (RF-19, RNF-10)', () => {
  it('calcula la rotacion de inventario clasificando en alta, media o baja', () => {
    const alta = calcularRotacionInventario(500, 100);
    expect(alta.indiceRotacion).toBe(5);
    expect(alta.diasRotacion).toBe(72);
    expect(alta.clasificacion).toBe('ALTA');

    const media = calcularRotacionInventario(200, 100);
    expect(media.indiceRotacion).toBe(2);
    expect(media.clasificacion).toBe('MEDIA');

    const baja = calcularRotacionInventario(50, 100);
    expect(baja.indiceRotacion).toBe(0.5);
    expect(baja.clasificacion).toBe('BAJA');
  });

  it('calcula el resumen fiscal Ley 843 con IVA 13% e IT 3%', () => {
    const ventas = [{ totalBruto: 1000 }, { totalBruto: 2000 }];
    const compras = [{ total: 1500 }];

    const fiscal = calcularResumenFiscal(ventas, compras);
    expect(fiscal.totalVentasBrutas).toBe(3000);
    expect(fiscal.baseImponibleVentas).toBe(2610); // 87%
    expect(fiscal.debitoFiscalIva).toBe(390); // 13%
    expect(fiscal.impuestoTransaccionesIt).toBe(90); // 3%
    expect(fiscal.totalComprasBrutas).toBe(1500);
    expect(fiscal.creditoFiscalIva).toBe(195); // 13%
    expect(fiscal.saldoIvaFavorFisco).toBe(195); // 390 - 195
    expect(fiscal.saldoIvaFavorContribuyente).toBe(0);
  });

  it('determina saldo a favor del contribuyente cuando compras superan ventas', () => {
    const ventas = [{ totalBruto: 1000 }];
    const compras = [{ total: 2000 }];

    const fiscal = calcularResumenFiscal(ventas, compras);
    expect(fiscal.debitoFiscalIva).toBe(130);
    expect(fiscal.creditoFiscalIva).toBe(260);
    expect(fiscal.saldoIvaFavorFisco).toBe(0);
    expect(fiscal.saldoIvaFavorContribuyente).toBe(130);
  });

  it('calcula KPIs generales consolidados de ventas, margen y valor de stock', () => {
    const ventas = [{ total: 1000, costo: 600 }];
    const inventario = { stockActual: 50, costoTotal: 5000, vencidos: 2 };

    const kpis = calcularKpisGenerales(ventas, inventario, 3000, 4);
    expect(kpis.ventasMes).toBe(1000);
    expect(kpis.margenBrutoPorcentaje).toBe(40);
    expect(kpis.valorInventario).toBe(5000);
    expect(kpis.unidadesVencidas).toBe(2);
    expect(kpis.alertasActivas).toBe(4);
    expect(kpis.comprasMes).toBe(3000);
  });
});

describe('Reglas puras de Notificaciones (RF-05, W04 4.1)', () => {
  it('valida canales soportados', () => {
    expect(esCanalValido('EMAIL')).toBe(true);
    expect(esCanalValido('SMS')).toBe(true);
    expect(esCanalValido('PUSH')).toBe(true);
    expect(esCanalValido('TELEGRAM')).toBe(false);
  });

  it('valida formato de destino segun canal', () => {
    expect(validarDestino('EMAIL', 'regente@farmacorp.bo')).toBe(true);
    expect(validarDestino('EMAIL', 'invalido')).toBe(false);
    expect(validarDestino('SMS', '+59170012345')).toBe(true);
    expect(validarDestino('SMS', '70012345')).toBe(true);
    expect(validarDestino('SMS', '12')).toBe(false);
    expect(validarDestino('PUSH', 'device_token_abc_123456')).toBe(true);
    expect(validarDestino('PUSH', 'corto')).toBe(false);
  });

  it('formatea plantilla de alerta para SMS y correo', () => {
    const sms = formatearAlertaVencimiento('Paracetamol 500mg', 'L-2026', 15, 'SMS');
    expect(sms.mensaje).toContain('Paracetamol 500mg');
    expect(sms.mensaje).toContain('15 dias');

    const email = formatearAlertaVencimiento('Ibuprofeno 400mg', 'L-99', 30, 'EMAIL');
    expect(email.mensaje).toContain('AGEMED/SEDES');
  });
});

describe('Reglas puras de Biometria y Control de Acceso (CU-06, CP-07)', () => {
  it('autoriza el acceso a bodega de controlados para ADMINISTRADOR y ENCARGADO_BODEGA', () => {
    const admin = evaluarAccesoBodegaControlados('ADMINISTRADOR', true);
    expect(admin.autorizado).toBe(true);
    expect(admin.resultado).toBe('AUTORIZADO');

    const bodega = evaluarAccesoBodegaControlados('ENCARGADO_BODEGA', true);
    expect(bodega.autorizado).toBe(true);
    expect(bodega.resultado).toBe('AUTORIZADO');
  });

  it('deniega el acceso a bodega de controlados para AUXILIAR_FARMACIA y CONTADOR', () => {
    const auxiliar = evaluarAccesoBodegaControlados('AUXILIAR_FARMACIA', true);
    expect(auxiliar.autorizado).toBe(false);
    expect(auxiliar.resultado).toBe('DENEGADO');
    expect(auxiliar.motivo).toContain('no cuenta con autorizacion');

    const contador = evaluarAccesoBodegaControlados('CONTADOR', true);
    expect(contador.autorizado).toBe(false);
    expect(contador.resultado).toBe('DENEGADO');
  });

  it('deniega el acceso si la credencial biometrica es invalida aunque el rol sea permitido', () => {
    const res = evaluarAccesoBodegaControlados('ENCARGADO_BODEGA', false);
    expect(res.autorizado).toBe(false);
    expect(res.resultado).toBe('DENEGADO');
    expect(res.motivo).toContain('invalida');
  });

  it('valida el desafio criptografico WebAuthn', () => {
    expect(validarDesafioWebAuthn('ABCDEF123456', 'abcdef123456')).toBe(true);
    expect(validarDesafioWebAuthn('ABC', 'XYZ')).toBe(false);
  });
});

describe('Reglas puras de Respaldos y Retencion de 30 Dias (RNF-05)', () => {
  it('calcula la fecha de expiracion sumando 30 dias de retencion', () => {
    const inicio = new Date('2026-05-01T00:00:00.000Z');
    const expira = calcularFechaExpiracion(inicio, 30);
    expect(expira.toISOString().slice(0, 10)).toBe('2026-05-31');
  });

  it('detecta respaldos que superan los 30 dias de retencion', () => {
    const fechaCreacion = new Date('2026-01-01T00:00:00.000Z');
    const dentroDePlazo = new Date('2026-01-20T00:00:00.000Z');
    const fueraDePlazo = new Date('2026-02-15T00:00:00.000Z');

    expect(esRespaldoExpirado(fechaCreacion, dentroDePlazo, 30)).toBe(false);
    expect(esRespaldoExpirado(fechaCreacion, fueraDePlazo, 30)).toBe(true);
  });

  it('genera nombres estandarizados de respaldo y valida checksums SHA-256', () => {
    const nom = generarNombreArchivoRespaldo('COMPLETO', new Date('2026-11-17T10:00:00.000Z'));
    expect(nom).toContain('sigfar_backup_completo_');
    expect(nom).toContain('.sql');

    const checksumValido = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
    expect(esChecksumSha256Valido(checksumValido)).toBe(true);
    expect(esChecksumSha256Valido('invalido_corto')).toBe(false);
  });
});
