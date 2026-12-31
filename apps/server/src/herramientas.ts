import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ejecutar } from './util.js';
import { equipo } from './voces/instalar.js';
import { hayNuevo, instalado } from './voces/motor.js';
import { PROYECTOS_DIR } from './config.js';
import { motorActivo } from './motores/index.js';

export interface Herramienta { id: string; nombre: string; ok: boolean; detalle: string; obligatoria: boolean }

const primeraLinea = (s: string) => s.trim().split(/\r?\n/)[0] ?? '';

async function version(id: string, nombre: string, cmd: string, args: string[], obligatoria = true): Promise<Herramienta> {
  const r = await ejecutar(cmd, args, { timeoutMs: 20000 });
  return { id, nombre, ok: r.codigo === 0, detalle: r.codigo === 0 ? primeraLinea(r.salida || r.error) : 'No encontrado en el PATH', obligatoria };
}

/** El motor de IA elegido en Ajustes, sin tocar sus credenciales. */
async function ia(): Promise<Herramienta> {
  const m = await motorActivo(), s = await m.estado();
  return { id: 'ia', nombre: `Motor de IA: ${m.nombre}`, ok: s.sesion, obligatoria: true, detalle: s.sesion ? s.detalle : `${s.detalle}: conéctalo en «Motor de IA»` };
}

async function gpu(): Promise<Herramienta> {
  const r = await ejecutar('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader'], { timeoutMs: 20000 });
  return { id: 'gpu', nombre: 'GPU NVIDIA', ok: r.codigo === 0, detalle: r.codigo === 0 ? primeraLinea(r.salida) : 'No detectada (los renders irán más lentos)', obligatoria: false };
}

async function modulo(id: string, nombre: string, mod: string, falta: string, obligatoria = true): Promise<Herramienta> {
  const r = await ejecutar('python', ['-c', `import importlib.metadata as m, ${mod}; print(m.version('${id}'))`], { timeoutMs: 30000 });
  return { id, nombre, ok: r.codigo === 0, obligatoria, detalle: r.codigo === 0 ? `${id} ${primeraLinea(r.salida)}` : falta };
}

/** Voz rusa de Piper que usa localize.py (PIPER_VOICES o ~/tools/piper-voices). */
function vozRusa(): Herramienta {
  const dir = process.env.PIPER_VOICES ?? path.join(os.homedir(), 'tools', 'piper-voices');
  const ok = ['ru_RU-dmitri-medium.onnx', 'ru_RU-dmitri-medium.onnx.json'].every((f) => fs.existsSync(path.join(dir, f)));
  return { id: 'piper-ru', nombre: 'Voz rusa de Piper', ok, obligatoria: false, detalle: ok ? `ru_RU-dmitri-medium en ${dir}` : `Falta en ${dir} (respaldo del doblaje ruso, ver guia-localizacion.md)` };
}

async function clonacion(): Promise<Herramienta> {
  const e = instalado() ? null : await equipo();
  return { id: 'clonacion', nombre: 'Voces clonadas (VoxCPM2)', ok: !e, obligatoria: false, detalle: !e ? (hayNuevo() ? 'instalado; hay una versión nueva en Voces → Clonar mi voz' : 'instalado') : e.apto ? `Opcional, unos ${e.gb} GB: se instala en Voces → Clonar mi voz` : e.motivo };
}

async function tiktok(): Promise<Herramienta> {
  const r = await ejecutar('python', ['-c', 'import curl_cffi'], { timeoutMs: 30000 });
  return {
    id: 'curl_cffi', nombre: 'curl_cffi (links de TikTok)', ok: r.codigo === 0, obligatoria: false,
    detalle: r.codigo === 0 ? 'instalado' : 'No instalado: los links de TikTok fallarán (python -m pip install curl_cffi)',
  };
}

function espacio(): Herramienta {
  try {
    const s = fs.statfsSync(PROYECTOS_DIR);
    const gb = (s.bavail * s.bsize) / 1e9;
    return { id: 'disco', nombre: 'Espacio libre', ok: gb > 10, detalle: `${gb.toFixed(1)} GB libres en ${PROYECTOS_DIR}`, obligatoria: false };
  } catch (e) {
    return { id: 'disco', nombre: 'Espacio libre', ok: false, detalle: String(e), obligatoria: false };
  }
}

export async function comprobarHerramientas(): Promise<Herramienta[]> {
  return Promise.all([
    ia(),
    version('node', 'Node.js', process.execPath, ['--version']),
    version('ffmpeg', 'FFmpeg', 'ffmpeg', ['-version']),
    version('ffprobe', 'FFprobe', 'ffprobe', ['-version']),
    version('ytdlp', 'yt-dlp', 'yt-dlp', ['--version']),
    version('python', 'Python', 'python', ['--version']),
    ...(process.platform === 'darwin' ? [] : [gpu()]),   // un Mac no lleva NVIDIA
    clonacion(),
    modulo('edge-tts', 'edge-tts (voz del narrador y doblajes)', 'edge_tts', 'No instalado: python -m pip install edge-tts'),
    modulo('numpy', 'numpy (localización)', 'numpy', 'No instalado: python -m pip install numpy'),
    modulo('piper-tts', 'Piper (respaldo de voz)', 'piper', 'No instalado: solo hace falta si edge-tts falla en algún idioma (pip install piper-tts)', false),
    Promise.resolve(vozRusa()),
    tiktok(),
    Promise.resolve(espacio()),
  ]);
}
