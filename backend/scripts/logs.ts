/**
 * Consulta de logs desde la terminal (el "apoyo" para saber que esta fallando).
 *
 *   npm run logs                       ultimas 50 lineas
 *   npm run logs -- --nivel warn       solo warn, error y fatal
 *   npm run logs -- --id <codigo>      todo lo ocurrido en una peticion (el codigo de soporte que ve el usuario)
 *   npm run logs -- --desde 30m --resumen
 *   npm run logs:live                  en vivo, como tail -f
 *   npm run logs:errors                solo errores recientes
 */
import { existsSync, readdirSync, readFileSync, statSync, watchFile } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { NIVELES, coincide, formatear, parsearDesde, parsearLinea, resumir, type Filtros, type LineaLog } from './logs-lib.js';

const { values: a } = parseArgs({
  options: {
    dir: { type: 'string', default: process.env.LOG_DIR ?? 'logs' },
    nivel: { type: 'string' },
    id: { type: 'string' },
    modulo: { type: 'string' },
    usuario: { type: 'string' },
    texto: { type: 'string' },
    desde: { type: 'string' },
    ultimos: { type: 'string', default: '50' },
    lentas: { type: 'boolean', default: false },
    errores: { type: 'boolean', default: false },
    resumen: { type: 'boolean', default: false },
    seguir: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    ayuda: { type: 'boolean', default: false },
  },
});

if (a.ayuda) {
  console.log(`Uso: npm run logs -- [--nivel warn] [--id X] [--modulo auth] [--usuario 3] [--texto abc]
                     [--desde 30m|2h|1d|ISO] [--ultimos 50] [--lentas] [--errores] [--resumen] [--seguir] [--json] [--dir logs]`);
  process.exit(0);
}

const prefijo = a.errores ? 'error' : 'app';
const archivosDe = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.startsWith(`${prefijo}.`) && f.endsWith('.log'))
        .map((f) => join(dir, f))
        .sort((x, y) => statSync(x).mtimeMs - statSync(y).mtimeMs)
    : [];

const nivelDeterminado = a.errores ? NIVELES.error : undefined;
const nivelMinimo = a.nivel ? NIVELES[a.nivel] : nivelDeterminado;
if (a.nivel && nivelMinimo === undefined) {
  console.error(`Nivel desconocido "${a.nivel}". Use: ${Object.keys(NIVELES).join(', ')}`);
  process.exit(2);
}
const filtros: Filtros = {
  nivelMinimo,
  id: a.id,
  modulo: a.modulo,
  usuarioId: a.usuario ? Number(a.usuario) : undefined,
  texto: a.texto,
  desde: a.desde ? parsearDesde(a.desde) : undefined,
  soloLentas: a.lentas,
};
const color = Boolean(process.stdout.isTTY) && !a.json;
const mostrar = (l: LineaLog) => console.log(a.json ? JSON.stringify(l) : formatear(l, color));
const esLinea = (l: LineaLog | null): l is LineaLog => l !== null;

const archivos = archivosDe(a.dir);
if (archivos.length === 0) {
  console.error(`No hay archivos de log en "${a.dir}". Arranque el backend (npm run dev) y vuelva a intentar.`);
  process.exit(1);
}

const leer = (archivo: string): LineaLog[] => readFileSync(archivo, 'utf8').split('\n').map(parsearLinea).filter(esLinea);
const todas = archivos.flatMap(leer).filter((l) => coincide(l, filtros));

if (a.resumen) {
  const r = resumir(todas);
  console.log(`Lineas analizadas: ${r.total}`);
  console.log('Por nivel:      ', r.porNivel);
  console.log('Por modulo:     ', r.porModulo);
  console.log('Por estado HTTP:', r.porEstado);
  console.log('Mas lentas:     ', r.masLentas.map((x) => `${x.ruta} ${x.ms}ms`).join(' | ') || '-');
  console.log('Errores frecuentes:', r.erroresFrecuentes.map((x) => `${x.veces}x ${x.mensaje}`).join(' | ') || '-');
  process.exit(0);
}

(a.id ? todas : todas.slice(-Number(a.ultimos))).forEach(mostrar);
if (todas.length === 0) console.error('Sin coincidencias con esos filtros.');

if (a.seguir) {
  const actual = archivos.at(-1)!;
  let leidos = statSync(actual).size;
  console.error(`--- siguiendo ${actual} (Ctrl+C para salir) ---`);
  watchFile(actual, { interval: 500 }, () => {
    const tamano = statSync(actual).size;
    if (tamano < leidos) leidos = 0; // el archivo empezo de nuevo
    const nuevo = readFileSync(actual, 'utf8').slice(leidos);
    leidos = tamano;
    nuevo.split('\n').map(parsearLinea).filter(esLinea).filter((l) => coincide(l, filtros)).forEach(mostrar);
  });
}
