// Instala o pone al día gemini-api, el programa oficial de Google con el que Gemini ve un vídeo por su enlace.
// Lo llaman aplicar.mjs en cada actualización e iniciar.cmd / iniciar.command al volver a abrir la copia de desarrollo.
// Baja el archivo de la página de Google en GitHub, comprueba su huella y que arranca, y solo entonces cambia el que había.
// Si algo falla (sin conexión, antivirus…), se queda el anterior y Umbra sigue igual. No toca la clave.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WIN = process.platform === 'win32', NOMBRE = WIN ? 'gemini-api.exe' : 'gemini-api';
/** Solo pruebas: otra dirección y otra carpeta. */
const BASE = process.env.UMBRA_GEMINI_URL ?? 'https://github.com/google-gemini/gemini-api-cli/releases';
// Las mismas carpetas donde lo busca Umbra (apps/server/src/tendencias/gemini.ts).
const carpeta = process.env.UMBRA_GEMINI_CARPETA ?? (WIN ? path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'gemini-api') : path.join(os.homedir(), '.local', 'bin'));
const destino = path.join(carpeta, NOMBRE), viejo = `${destino}.anterior`;
const versionDe = (f) => { const r = spawnSync(f, ['--version'], { encoding: 'utf8', timeout: 30_000, windowsHide: true }); return r.status === 0 ? r.stdout?.match(/\d+\.\d+\.\d+/)?.[0] ?? null : null; };
async function pedir(url, opciones = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(5 * 60_000), ...opciones });
  if (!r.ok && !(opciones.redirect === 'manual' && r.status < 400)) throw new Error(`la descarga contestó ${r.status}`);
  return r;
}

async function poner() {
  // «latest» lleva a la última versión publicada; no cuenta las de prueba.
  const etiqueta = (await pedir(`${BASE}/latest`, { redirect: 'manual', signal: AbortSignal.timeout(20_000) })).headers.get('location')?.match(/\/tag\/(v?(\d+\.\d+\.\d+))$/);
  if (!etiqueta) throw new Error('no se sabe cuál es la última versión');
  const [, tag, ultima] = etiqueta, tiene = fs.existsSync(destino) ? versionDe(destino) : null;
  if (tiene === ultima) return console.log(`gemini-api ya está al día (${ultima}).`);
  const sistema = { win32: 'Windows', darwin: 'Darwin', linux: 'Linux' }[process.platform];
  const archivo = `gemini-api_${sistema}_${process.arch === 'arm64' ? 'arm64' : 'x86_64'}.${WIN ? 'zip' : 'tar.gz'}`;
  const huella = (await (await pedir(`${BASE}/download/${tag}/checksums.txt`)).text()).split('\n').map((l) => l.trim().split(/\s+\*?/)).find((x) => x[1] === archivo)?.[0]?.toLowerCase();
  if (!huella) throw new Error('falta la huella del archivo');
  const datos = Buffer.from(await (await pedir(`${BASE}/download/${tag}/${archivo}`)).arrayBuffer());
  if (createHash('sha256').update(datos).digest('hex') !== huella) throw new Error('el archivo descargado no coincide con el de Google');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-gemini-'));
  try {
    fs.writeFileSync(path.join(tmp, archivo), datos);
    // El tar de Windows abre también ZIP; el de Git, no.
    const tar = WIN ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
    if (spawnSync(tar, ['-xf', archivo, NOMBRE], { cwd: tmp, windowsHide: true }).status !== 0) throw new Error('no se pudo abrir el archivo descargado');
    const nuevo = path.join(tmp, NOMBRE);
    if (versionDe(nuevo) !== ultima) throw new Error('la versión nueva no arranca en este equipo');
    fs.mkdirSync(carpeta, { recursive: true });
    fs.rmSync(viejo, { force: true });
    if (fs.existsSync(destino)) fs.renameSync(destino, viejo);
    try { fs.copyFileSync(nuevo, destino); if (!WIN) fs.chmodSync(destino, 0o755); } catch (e) {
      fs.rmSync(destino, { force: true });
      if (fs.existsSync(viejo)) fs.renameSync(viejo, destino);
      throw e;
    }
    fs.rmSync(viejo, { force: true });
  } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  console.log(tiene ? `gemini-api actualizado: ${tiene} → ${ultima}.` : `gemini-api ${ultima} instalado.`);
}

try { await poner(); } catch (e) {
  console.log(`gemini-api no se ha podido poner al día: ${e instanceof Error ? e.message : e}. Umbra funciona igual y lo intentará en la próxima actualización.`);
  process.exitCode = 1;
}
