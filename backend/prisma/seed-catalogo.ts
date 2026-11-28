/* Catalogo de desarrollo: 30 medicamentos con lotes vigentes, por vencer y vencidos en las sucursales de Santa Cruz. */
import type { PrismaClient } from '@prisma/client';

// [nombre comercial, principio activo, concentracion, forma farmaceutica, precio de venta]
const CATALOGO: [string, string, string, string, number][] = [
  ['Paracetamol Bago', 'Paracetamol', '500 mg', 'Tableta', 1.5],
  ['Ibuprofeno Mk', 'Ibuprofeno', '400 mg', 'Tableta', 2.2],
  ['Amoxicilina Inti', 'Amoxicilina', '500 mg', 'Capsula', 3.8],
  ['Azitromicina Lafar', 'Azitromicina', '500 mg', 'Tableta', 12.5],
  ['Omeprazol Vita', 'Omeprazol', '20 mg', 'Capsula', 2.9],
  ['Loratadina Inti', 'Loratadina', '10 mg', 'Tableta', 1.8],
  ['Diclofenaco Bago', 'Diclofenaco', '50 mg', 'Tableta', 1.9],
  ['Metformina Lafar', 'Metformina', '850 mg', 'Tableta', 2.4],
  ['Losartan Mk', 'Losartan', '50 mg', 'Tableta', 3.1],
  ['Enalapril Vita', 'Enalapril', '10 mg', 'Tableta', 1.6],
  ['Atorvastatina Inti', 'Atorvastatina', '20 mg', 'Tableta', 6.7],
  ['Salbutamol Inhalador', 'Salbutamol', '100 mcg', 'Aerosol', 28],
  ['Ciprofloxacino Bago', 'Ciprofloxacino', '500 mg', 'Tableta', 4.5],
  ['Naproxeno Mk', 'Naproxeno', '550 mg', 'Tableta', 3.3],
  ['Ranitidina Lafar', 'Ranitidina', '150 mg', 'Tableta', 1.4],
  ['Clorfenamina Vita', 'Clorfenamina', '4 mg', 'Tableta', 0.9],
  ['Dexametasona Inti', 'Dexametasona', '4 mg', 'Ampolla', 5.2],
  ['Ketorolaco Bago', 'Ketorolaco', '30 mg', 'Ampolla', 6.1],
  ['Suero Oral Sobre', 'Sales de rehidratacion', '27.9 g', 'Polvo', 4.2],
  ['Complejo B Vita', 'Vitaminas del complejo B', '1 ml', 'Ampolla', 7.5],
  ['Vitamina C Mk', 'Acido ascorbico', '1 g', 'Efervescente', 8.4],
  ['Cetirizina Lafar', 'Cetirizina', '10 mg', 'Tableta', 2.1],
  ['Furosemida Inti', 'Furosemida', '40 mg', 'Tableta', 1.3],
  ['Insulina NPH', 'Insulina humana', '100 UI/ml', 'Frasco', 74],
  ['Aspirina Cardio', 'Acido acetilsalicilico', '100 mg', 'Tableta', 1.7],
  ['Ambroxol Jarabe', 'Ambroxol', '15 mg/5 ml', 'Jarabe', 16.5],
  ['Metronidazol Bago', 'Metronidazol', '500 mg', 'Tableta', 2.6],
  ['Fluconazol Mk', 'Fluconazol', '150 mg', 'Capsula', 9.8],
  ['Cefalexina Vita', 'Cefalexina', '500 mg', 'Capsula', 4.9],
  ['Povidona Yodada', 'Povidona yodada', '10 %', 'Solucion', 11.3],
];

const DIA_MS = 86_400_000;
const hoyUtc = () => new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
const desdeHoy = (dias: number) => new Date(hoyUtc().getTime() + dias * DIA_MS);

interface LoteSemilla {
  numeroLote: string;
  vence: number; // dias desde hoy
  stock: number;
}

/** Lotes de un medicamento segun su posicion en el catalogo: asi hay de todos los colores del semaforo. */
const lotesDe = (i: number): LoteSemilla[] => {
  const lotes: LoteSemilla[] = [{ numeroLote: `L${String(i + 1).padStart(3, '0')}-A`, vence: 420 + i * 9, stock: 60 + (i % 6) * 25 }];
  if (i % 3 === 0) lotes.push({ numeroLote: `L${String(i + 1).padStart(3, '0')}-R`, vence: 10 + i, stock: 12 + (i % 4) * 4 }); // rojo
  if (i % 4 === 0) lotes.push({ numeroLote: `L${String(i + 1).padStart(3, '0')}-Y`, vence: 45 + i, stock: 25 }); // amarillo
  if (i % 7 === 0) lotes.push({ numeroLote: `L${String(i + 1).padStart(3, '0')}-V`, vence: -12, stock: 9 }); // vencido
  return lotes;
};

interface Destino {
  medicamentoId: number;
  sucursalId: number;
  costo: number;
}

const escribirLote = async (db: PrismaClient, { medicamentoId, sucursalId, costo }: Destino, l: LoteSemilla) => {
  const vencido = l.vence <= 0;
  const lote = await db.loteMedicamento.create({
    data: {
      medicamentoId, sucursalId, numeroLote: l.numeroLote,
      fechaFabricacion: desdeHoy(l.vence - 730), fechaVencimiento: desdeHoy(l.vence),
      stockActual: l.stock, costoUnitario: costo, estado: vencido ? 'CUARENTENA_BAJA' : 'VIGENTE',
    },
  });
  // Todo stock inicial tiene su linea de kardex (el kardex es la historia del lote).
  await db.movimientoInventario.create({
    data: { loteId: lote.id, sucursalId, tipo: 'RECEPCION', cantidad: l.stock, stockResultante: l.stock, motivo: 'Carga inicial de desarrollo' },
  });
};

/** Idempotente: si el medicamento ya existe (por codigo de barras) no se vuelve a cargar. */
export async function sembrarCatalogo(db: PrismaClient): Promise<number> {
  const sucursales = await db.sucursal.findMany({ where: { ciudad: 'Santa Cruz de la Sierra' }, orderBy: { id: 'asc' } });
  let nuevos = 0;
  for (const [i, [nombre, principio, concentracion, forma, precio]] of CATALOGO.entries()) {
    const codigoBarras = `77010${String(i + 1).padStart(5, '0')}`;
    if (await db.medicamento.findUnique({ where: { codigoBarras } })) continue;
    const stockMinimo = 10 + (i % 5) * 5;
    const m = await db.medicamento.create({
      data: {
        codigoBarras, nombreComercial: nombre, principioActivo: principio, concentracion, formaFarmaceutica: forma, precioVentaBase: precio,
        stockMinimo, puntoReorden: stockMinimo * 2, registroSanitario: `AGEMED-${String(100000 + i * 37)}`,
      },
    });
    const costo = Math.round(precio * 0.6 * 100) / 100;
    for (const l of lotesDe(i)) await escribirLote(db, { medicamentoId: m.id, sucursalId: sucursales[0]!.id, costo }, l);
    // En la segunda sucursal, cada 5.o producto queda con poco stock para que se vea una alerta de stock bajo.
    if (sucursales[1]) await escribirLote(db, { medicamentoId: m.id, sucursalId: sucursales[1].id, costo }, { numeroLote: `L${String(i + 1).padStart(3, '0')}-C`, vence: 300 + i * 5, stock: i % 5 === 0 ? 4 : 70 });
    nuevos++;
  }
  return nuevos;
}
