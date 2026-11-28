import { describe, expect, it, vi } from 'vitest';
import { BiometriaService } from '../src/services/biometria.service.js';
import { ReportesService } from '../src/services/reportes.service.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import { ContabilidadService } from '../src/services/contabilidad.service.js';
import type { CredencialBiometricaDTO, RegistroAccesoBiometricoDTO } from '../src/repositories/biometria.repository.js';
import type { RespaldoDTO, NuevoRespaldoParams } from '../src/repositories/respaldo.repository.js';
import type { ContenidoExportado } from '../src/services/contabilidad.exportador.js';
import type { ContabilidadRepository } from '../src/repositories/contabilidad.repository.js';
import type { SucursalRepository } from '../src/repositories/sucursal.repository.js';
import type { BitacoraService } from '../src/services/bitacora.service.js';
import type { ResumenFiscalPeriodo } from '../src/services/reportes.reglas.js';
import type { Logger } from 'pino';

describe('A8 - Pruebas de Calidad y Cobertura Exhaustiva en Services', () => {
  describe('BiometriaService - Casos de Frontera y Desafíos Criptográficos', () => {
    it('genera desafíos WebAuthn y valida registro de credenciales biométricas', async () => {
      const credenciales: CredencialBiometricaDTO[] = [];
      const accesos: RegistroAccesoBiometricoDTO[] = [];

      const mockRepo = {
        buscarCredencialPorId: vi.fn(async (id: string) => credenciales.find((c) => c.credentialId === id) ?? null),
        buscarCredencialPorUsuario: vi.fn(async (uid: number) => credenciales.find((c) => c.usuarioId === uid) ?? null),
        crearCredencial: vi.fn(async (c: { usuarioId: number; credentialId: string; publicKey: string }) => {
          const nueva: CredencialBiometricaDTO = {
            id: credenciales.length + 1,
            ...c,
            counter: 0,
            dispositivo: null,
            creadaEn: new Date().toISOString(),
            ultimoUso: null,
          };
          credenciales.push(nueva);
          return nueva;
        }),
        actualizarUsoCredencial: vi.fn(async () => {}),
        registrarAcceso: vi.fn(async (a: { usuarioId: number; sucursalId: number; operacion: string; resultado: 'AUTORIZADO' | 'DENEGADO'; motivo?: string }) => {
          const nuevo: RegistroAccesoBiometricoDTO = { id: accesos.length + 1, ...a, fechaHora: new Date().toISOString() };
          accesos.push(nuevo);
          return nuevo;
        }),
        listarAccesos: vi.fn(async () => accesos),
      };

      const bioService = new BiometriaService({ biometria: mockRepo });

      // 1. Desafío WebAuthn
      const d = bioService.generarDesafio(10);
      expect(d.desafio).toHaveLength(64);
      expect(d.expiraEn).toBeGreaterThan(Date.now());

      // 2. Registro de credencial
      const registrada = await bioService.registrarCredencial({
        usuarioId: 10,
        credentialId: 'cred-123',
        publicKey: 'pubkey-abc',
      });
      expect(registrada.credentialId).toBe('cred-123');

      // 3. Verificación de acceso
      const res = await bioService.verificarAccesoBodega({
        usuarioId: 10,
        sucursalId: 1,
        rolNombre: 'ENCARGADO_BODEGA',
        credentialId: 'cred-123',
        desafio: d.desafio,
      });
      expect(res.autorizado).toBe(true);

      // 4. Intento con credencial inexistente
      const denegado = await bioService.verificarAccesoBodega({
        usuarioId: 10,
        sucursalId: 1,
        rolNombre: 'ENCARGADO_BODEGA',
        credentialId: 'cred-fantasma',
        desafio: d.desafio,
      });
      expect(denegado.autorizado).toBe(false);
      expect(denegado.resultado).toBe('DENEGADO');
    });
  });

  describe('ReportesService - Cobertura de Exportadores y Filtros Fiscales', () => {
    it('genera reportes en XLSX, PDF y JSON cubriendo todas las ramas de transformación', async () => {
      const mockRepoReportes = {
        obtenerVentas: vi.fn(async () => []),
        obtenerRotacion: vi.fn(async () => [
          {
            medicamentoId: 1,
            codigoBarras: '7770001',
            nombreComercial: 'Ibuprofeno 400mg',
            formaFarmaceutica: 'Tableta',
            ventasUnidades: 120,
            stockActual: 30,
            indiceRotacion: 4.0,
            diasRotacion: 22.5,
            clasificacion: 'ALTA',
          },
          {
            medicamentoId: 2,
            codigoBarras: '7770002',
            nombreComercial: 'Complejo B',
            formaFarmaceutica: 'Ampolla',
            ventasUnidades: 5,
            stockActual: 50,
            indiceRotacion: 0.1,
            diasRotacion: 360,
            clasificacion: 'BAJA',
          },
        ]),
        obtenerComprasProveedores: vi.fn(async () => [
          {
            proveedorId: 1,
            nit: '90012345',
            razonSocial: 'Laboratorios Droguería Inti',
            totalOrdenes: 10,
            montoTotalComprado: 150000,
            ordenesCompletadas: 9,
          },
        ]),
        obtenerInventarioMensual: vi.fn(async () => [
          {
            medicamentoId: 1,
            codigoBarras: '7770001',
            nombreComercial: 'Ibuprofeno 400mg',
            sucursalNombre: 'Central',
            numeroLote: 'L-101',
            fechaVencimiento: '2027-01-01',
            stockActual: 30,
            costoUnitario: 2.5,
            valorTotal: 75.0,
            estado: 'VIGENTE',
          },
        ]),
        obtenerDatosFiscales: vi.fn(async () => ({
          ventas: [{ totalBruto: 10000, debitoIva: 1300, it: 300 }],
          compras: [{ total: 6000, creditoIva: 780 }],
        })),
        obtenerDatosKpis: vi.fn(async () => ({
          ventas: [{ total: 10000, costo: 6000 }],
          inventario: { stockActual: 100, costoTotal: 50000, vencidos: 0 },
          totalCompras: 5000,
          alertasActivas: 2,
        })),
      };

      const reportesService = new ReportesService({ reportes: mockRepoReportes });

      // 1. Reporte de Rotación en XLSX y PDF
      const rotXlsx = (await reportesService.reporteRotacion({ formato: 'xlsx' })) as ContenidoExportado;
      expect(rotXlsx).toHaveProperty('contenido');
      expect(rotXlsx.tipoMime).toContain('spreadsheetml');

      const rotPdf = (await reportesService.reporteRotacion({ formato: 'pdf' })) as ContenidoExportado;
      expect(rotPdf).toHaveProperty('contenido');
      expect(rotPdf.tipoMime).toBe('application/pdf');

      // 2. Reporte de Proveedores en XLSX y JSON
      const provXlsx = (await reportesService.reporteProveedores({ formato: 'xlsx' })) as ContenidoExportado;
      expect(provXlsx.tipoMime).toContain('spreadsheetml');

      const provJson = await reportesService.reporteProveedores({ formato: 'json' });
      expect(Array.isArray(provJson)).toBe(true);
      expect(provJson).toHaveLength(1);

      // 3. Inventario mensual en PDF
      const invPdf = (await reportesService.reporteInventarioMensual({ formato: 'pdf' })) as ContenidoExportado;
      expect(invPdf.tipoMime).toBe('application/pdf');

      // 4. Liquidación fiscal Ley 843
      const fiscal = (await reportesService.reporteFiscal({
        mes: 1,
        anio: 2026,
      })) as ResumenFiscalPeriodo;
      expect(fiscal.debitoFiscalIva).toBe(1300);
      expect(fiscal.creditoFiscalIva).toBe(780);
      expect(fiscal.saldoIvaFavorFisco).toBe(520);
      expect(fiscal.impuestoTransaccionesIt).toBe(300);

      // 5. KPIs consolidados
      const kpis = await reportesService.obtenerIndicadores();
      expect(kpis.margenBrutoPorcentaje).toBeGreaterThan(0);
      expect(kpis.valorInventario).toBe(50000);
    });
  });

  describe('RespaldoService - Contingencia y Manejo de Errores', () => {
    it('controla el ciclo de vida de los respaldos y detecta respaldos inexistentes', async () => {
      const respaldos: RespaldoDTO[] = [];
      const mockRepoRespaldos = {
        crear: vi.fn(async (datos: NuevoRespaldoParams) => {
          const r: RespaldoDTO = {
            id: respaldos.length + 1,
            archivo: datos.archivo,
            tamanioBytes: datos.tamanioBytes,
            tipo: datos.tipo ?? 'COMPLETO',
            estado: datos.estado ?? 'EXITOSO',
            checksum: datos.checksum ?? 'abc',
            creadoPor: datos.creadoPor ?? null,
            fechaCreacion: new Date().toISOString(),
            expiraEn: datos.expiraEn ? datos.expiraEn.toISOString() : null,
          };
          respaldos.push(r);
          return r;
        }),
        listar: vi.fn(async () => respaldos),
        buscarPorId: vi.fn(async (id: number) => respaldos.find((r) => r.id === id) ?? null),
        actualizarEstado: vi.fn(async () => {}),
        eliminarExpirados: vi.fn(async () => 1),
      };

      const respaldoService = new RespaldoService({ respaldos: mockRepoRespaldos });

      // 1. Crear respaldo completo
      const r1 = await respaldoService.generarRespaldo({ tipo: 'COMPLETO', creadoPor: 1 });
      expect(r1.tipo).toBe('COMPLETO');
      expect(r1.estado).toBe('EXITOSO');

      // 2. Crear respaldo diferencial
      const r2 = await respaldoService.generarRespaldo({ tipo: 'DIFERENCIAL', creadoPor: 1 });
      expect(r2.tipo).toBe('DIFERENCIAL');

      // 3. Restaurar respaldo exitoso
      const resultadoRestauracion = await respaldoService.restaurar(r1.id, 1);
      expect(resultadoRestauracion.exitoso).toBe(true);

      // 4. Intentar restaurar un ID inexistente
      await expect(respaldoService.restaurar(999, 1)).rejects.toMatchObject({ status: 404 });

      // 5. Depurar respaldos expirados
      const depurados = await respaldoService.depurarExpirados();
      expect(depurados).toBe(1);
    });
  });

  describe('ContabilidadService - Exportaciones y Reproceso Outbox', () => {
    it('reprocesa eventos Outbox en estado ERROR y genera exportaciones formateadas', async () => {
      const eventosError = [
        {
          id: 50,
          tipoEvento: 'venta.confirmada',
          origenId: 'venta:50',
          sucursalId: 1,
          payload: {
            ventaId: 50,
            nroFactura: 'F-2026-000050',
            sucursalId: 1,
            usuarioId: 1,
            fecha: '2026-02-15T10:00:00Z',
            totalBruto: 100,
            iva: 13,
            it: 3,
            totalNeto: 87,
            costoVentas: 60,
          },
          estado: 'ERROR',
          intentos: 1,
          ultimoError: 'Error transitorio',
        },
      ];

      const comprobantesMock = [
        {
          id: 1,
          nroComprobante: 'ING-2026-0001',
          fechaContable: new Date('2026-02-15'),
          tipo: 'INGRESO',
          glosa: 'Venta 50',
          totalDebe: 100,
          totalHaber: 100,
          estado: 'VALIDO',
          origen: 'VENTA',
          referenciaId: 'venta:50',
          creadoEn: new Date(),
          sucursalId: 1,
          gestionId: 1,
          detalles: [
            { id: 1, asientoId: 1, cuentaId: 1, glosaDetalle: null, debe: 100, haber: 0, cuenta: { id: 1, codigo: '1.1.1.01', nombre: 'Caja', nivel: 4, tipo: 'ACTIVO', permiteMovimiento: true } },
            { id: 2, asientoId: 1, cuentaId: 2, glosaDetalle: null, debe: 0, haber: 100, cuenta: { id: 2, codigo: '4.1.1.01', nombre: 'Ventas', nivel: 4, tipo: 'INGRESO', permiteMovimiento: true } },
          ],
        },
      ];

      const mockRepoContabilidad = {
        listarCuentas: vi.fn(async () => []),
        buscarCuentaPorCodigo: vi.fn(async (cod: string) => ({ id: 1, codigo: cod, nombre: 'Cuenta', nivel: 4, tipo: 'ACTIVO', permiteMovimiento: true })),
        buscarGestionPorFecha: vi.fn(async () => ({ id: 1, anio: 2026, estado: 'ABIERTA', fechaApertura: '2026-01-01', fechaCierre: null })),
        crearComprobante: vi.fn(async () => ({ id: 100, nroComprobante: 'ING-2026-0100' })),
        marcarEventoProcesado: vi.fn(async () => {}),
        marcarEventoError: vi.fn(async () => {}),
        listarComprobantes: vi.fn(async () => comprobantesMock),
        listarEventosPendientes: vi.fn(async () => eventosError),
        listarEventosError: vi.fn(async () => eventosError),
        registrarEventoPendiente: vi.fn(async () => ({ id: 99 })),
        actualizarEventoPendiente: vi.fn(async () => {}),
        eliminarEventoPendiente: vi.fn(async () => {}),
        obtenerSumasCuentas: vi.fn(async () => [
          { cuentaId: 1, codigo: '1.1.1.01', nombre: 'Caja', nivel: 4, tipo: 'ACTIVO' as const, sumaDebe: 100, sumaHaber: 0 },
        ]),
      };

      const contabilidadService = new ContabilidadService({
        contabilidad: mockRepoContabilidad as unknown as ContabilidadRepository,
        sucursales: {} as unknown as SucursalRepository,
        bitacora: {} as unknown as BitacoraService,
        log: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as Logger,
      });

      // 1. Reproceso de eventos Outbox en estado ERROR
      const resultadoReproceso = await contabilidadService.reprocesarEventosError();
      expect(resultadoReproceso.procesados).toBe(1);
      expect(resultadoReproceso.fallidos).toBe(0);

      // 2. Exportación de Libro Diario en XLSX
      const diarioXlsx = (await contabilidadService.obtenerLibroDiario({}, 'xlsx')) as ContenidoExportado;
      expect(diarioXlsx.tipoMime).toContain('spreadsheetml');
      expect(diarioXlsx.contenido).toBeDefined();

      // 3. Exportación de Balance de Comprobación en PDF
      const bcPdf = (await contabilidadService.obtenerBalanceComprobacion({}, 'pdf')) as ContenidoExportado;
      expect(bcPdf.tipoMime).toBe('application/pdf');
      expect(bcPdf.contenido).toBeDefined();
    });
  });
});
