// Versión de Umbra en este equipo. Descarga la nueva de GitHub, espera a que no haya ningún vídeo haciéndose y se cierra:
// el cambio de archivos lo hace scripts/aplicar.mjs desde iniciar.cmd o iniciar.command, que vuelven a abrirla.
// La web solo puede pedir «actualízate»: de dónde se descarga está fijado aquí.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR, ROOT } from './config.js';
import { db } from './db.js';
import { estadoCola } from './jobs/cola.js';
import { algunoTrabajando } from './proyectos/motor.js';
import { cabeceras, leerConfig, type ConfigNube } from './nube/conexion.js';
import { ejecutar } from './util.js';
import { hablando } from './voces/motor.js';

export interface Version { version: string; fecha: string; novedades: string[] }
type Estado = 'quieta' | 'descargando' | 'esperando' | 'reiniciando' | 'error';

/** Solo pruebas: una dirección con version.json y umbra.tgz. */
const PRUEBA = process.env.UMBRA_VERSIONES;
/** Las versiones nuevas solo están en la web de Umbra, y solo para los PC de personas con acceso. Sin conectar, no hay dónde mirar. */
function pedirWeb(que: 'version' | 'paquete', ms: number): Promise<Response> | null {
  const signal = AbortSignal.timeout(ms);
  if (PRUEBA) return fetch(`${PRUEBA}/${que === 'version' ? 'version.json' : 'umbra.tgz'}`, { signal, cache: 'no-store' });
  let c: ConfigNube | null = null;
  try { c = leerConfig(); } catch { /* archivo roto: como sin conectar */ }
  return c && fetch(`${c.url}/api/nodo/umbra/${que}`, { signal, cache: 'no-store', redirect: 'manual', headers: cabeceras(c) });
}
const DIR = path.join(DATOS_DIR, 'actualizacion');
const de = (n: string) => path.join(DIR, n);

function leer(carpeta: string): Version | null {
  try { return validar(JSON.parse(fs.readFileSync(path.join(carpeta, 'version.json'), 'utf8'))); } catch { return null; }
}
function validar(x: any): Version {
  if (!/^\d+(\.\d+){1,2}$/.test(x?.version)) throw new Error('La versión no se entiende');
  return { version: x.version, fecha: String(x.fecha ?? ''), novedades: Array.isArray(x.novedades) ? x.novedades.map(String).slice(0, 10) : [] };
}
export function mayor(a: string, b: string) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

const actual = leer(ROOT) ?? { version: '1.0', fecha: '', novedades: [] };
/** La copia donde se programa Umbra (con Git) no se descarga encima de sí misma: solo se vuelve a abrir con lo último. */
/** El PC del dueño: el único con el repositorio. Las demás Umbra llegan en un paquete. */
export const desarrollo = fs.existsSync(path.join(ROOT, '.git'));
const cambios = () => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const alAbrir = desarrollo ? cambios() : '';

let nueva: Version | null = null;
let estado: Estado = 'quieta';
let mensaje: string | null = null;
let mirado = 0;
let espera: NodeJS.Timeout | undefined;

/** Mira si hay versión nueva; como mucho una vez por minuto. Sin conexión se queda con lo que sabía. */
async function mirar() {
  if (Date.now() - mirado < 60_000) return;
  mirado = Date.now();
  if (desarrollo) { nueva = cambios() !== alAbrir ? leer(ROOT) ?? actual : null; return; }
  try {
    const r = await pedirWeb('version', 10_000);
    if (!r) { nueva = null; mirado = 0; return; }
    if (!r.ok) throw new Error(String(r.status));
    const v = validar(await r.json());
    nueva = mayor(v.version, actual.version) ? v : null;
  } catch { mirado = Date.now() - 50_000; }
}

const motivo = () => (process.env.UMBRA_LANZADOR ? null : 'Cierra Umbra y ábrela con «iniciar.cmd» en Windows o «Umbra Studio» en Mac: así podrá actualizarse sola.');
export async function estadoVersion() {
  await mirar();
  return { ...actual, nueva, estado, mensaje, desarrollo, motivo: motivo() };
}
/** Lo que se cuenta a la web en cada vuelta. */
export const resumenVersion = () => ({ version: actual.version, estado, mensaje, pendiente: !!nueva });

async function descargar() {
  for (const n of ['nueva', 'umbra.tgz', 'pedida.json', 'fallo.json']) fs.rmSync(de(n), { recursive: true, force: true });
  fs.mkdirSync(de('nueva'), { recursive: true });
  const r = await pedirWeb('paquete', 10 * 60_000)?.catch(() => null);
  if (!r?.ok) throw new Error('No se pudo descargar la versión nueva. Comprueba la conexión y vuelve a intentarlo.');
  fs.writeFileSync(de('umbra.tgz'), Buffer.from(await r.arrayBuffer()));
  // El tar de Windows, no el de Git, que confunde «C:» con otro ordenador.
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  const t = await ejecutar(tar, ['-xzf', 'umbra.tgz', '--options', 'hdrcharset=UTF-8', '-C', 'nueva', '--strip-components', '1'], { cwd: DIR, timeoutMs: 5 * 60_000, siempre: true });
  fs.rmSync(de('umbra.tgz'), { force: true });
  const v = leer(de('nueva'));
  if (t.codigo !== 0 || !v || !fs.existsSync(de('nueva/scripts/aplicar.mjs')) || !fs.existsSync(de('nueva/apps/server/src/index.ts'))) throw new Error('La descarga llegó incompleta. Vuelve a intentarlo.');
  if (!mayor(v.version, actual.version)) throw new Error('La versión nueva todavía no se puede descargar. Prueba dentro de unos minutos.');
  return v;
}

const libre = () => { const c = estadoCola(); return !algunoTrabajando() && !hablando() && !c.enCola.length && !c.ocupados.gpu && !c.ocupados.cpu; };
function esperar(a: string) {
  clearTimeout(espera);
  if (!libre()) {
    estado = 'esperando'; mensaje = 'Se actualizará sola en cuanto termine lo que está haciendo.';
    espera = setTimeout(() => esperar(a), 3000);
    return;
  }
  estado = 'reiniciando'; mensaje = null;
  fs.writeFileSync(de(desarrollo ? 'reiniciar' : 'lista.json'), JSON.stringify({ a }));
  setTimeout(() => { db.close(); process.exit(0); }, 400);
}

/** Empieza a actualizar y vuelve enseguida: cómo va se ve en estadoVersion(). */
export function actualizar() {
  if (['descargando', 'esperando', 'reiniciando'].includes(estado)) return;
  const no = motivo();
  if (no) { estado = 'error'; mensaje = no; return; }
  fs.mkdirSync(DIR, { recursive: true });
  if (desarrollo) return esperar(actual.version);
  estado = 'descargando'; mensaje = null;
  void descargar().then((v) => { nueva = v; fs.writeFileSync(de('pedida.json'), JSON.stringify({ a: v.version })); esperar(v.version); })
    .catch((e) => { estado = 'error'; mensaje = e instanceof Error ? e.message : String(e); });
}

/** Al abrir: esta versión funciona, así que sobra la copia de la anterior; y se retoma lo que quedó esperando. */
export function iniciarVersion() {
  const f = (() => { try { return JSON.parse(fs.readFileSync(de('fallo.json'), 'utf8')) as { mensaje: string }; } catch { return null; } })();
  fs.rmSync(de('lista.json'), { force: true });
  if (f) { estado = 'error'; mensaje = f.mensaje; }
  if (fs.existsSync(de('probando.json'))) {
    fs.rmSync(de('probando.json'), { force: true });
    console.log(`Umbra se ha actualizado a la versión ${actual.version}.`);
  }
  const v = fs.existsSync(de('pedida.json')) ? leer(de('nueva')) : null;
  if (v && mayor(v.version, actual.version) && !motivo()) { nueva = v; esperar(v.version); }
  else for (const n of ['nueva', 'anterior', 'pedida.json', 'reiniciar']) fs.rm(de(n), { recursive: true, force: true, maxRetries: 5 }, () => {});
  void mirar();
  setInterval(() => void mirar(), 60 * 60_000).unref();
}
