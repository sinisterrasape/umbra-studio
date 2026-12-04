import fs from 'node:fs';
import { ejecutar } from './util.js';
import { CLAUDE_BIN, PROYECTOS_DIR } from './config.js';

export interface Herramienta { id: string; nombre: string; ok: boolean; detalle: string; obligatoria: boolean }

const primeraLinea = (s: string) => s.trim().split(/\r?\n/)[0] ?? '';

async function version(id: string, nombre: string, cmd: string, args: string[], obligatoria = true): Promise<Herramienta> {
  const r = await ejecutar(cmd, args, { timeoutMs: 20000 });
  return { id, nombre, ok: r.codigo === 0, detalle: r.codigo === 0 ? primeraLinea(r.salida || r.error) : 'No encontrado en el PATH', obligatoria };
}

/** Comprueba Claude Code sin tocar sus credenciales: solo `claude --version` y `claude auth status`. */
async function claude(): Promise<Herramienta> {
  const v = await ejecutar(CLAUDE_BIN, ['--version'], { timeoutMs: 20000 });
  if (v.codigo !== 0) return { id: 'claude', nombre: 'Claude Code', ok: false, detalle: 'No está instalado (https://claude.com/claude-code)', obligatoria: true };
  const a = await ejecutar(CLAUDE_BIN, ['auth', 'status'], { timeoutMs: 20000 });
  let sesion = false;
  try { sesion = JSON.parse(a.salida).loggedIn === true; } catch { /* formato desconocido */ }
  return {
    id: 'claude', nombre: 'Claude Code', ok: sesion, obligatoria: true,
    detalle: `${primeraLinea(v.salida)} · ${sesion ? 'sesión iniciada' : 'SIN sesión: abre una terminal, ejecuta «claude» y usa /login'}`,
  };
}

async function gpu(): Promise<Herramienta> {
  const r = await ejecutar('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader'], { timeoutMs: 20000 });
  return { id: 'gpu', nombre: 'GPU NVIDIA', ok: r.codigo === 0, detalle: r.codigo === 0 ? primeraLinea(r.salida) : 'No detectada (los renders irán más lentos)', obligatoria: false };
}

async function whisper(): Promise<Herramienta> {
  const r = await ejecutar('python', ['-c', 'import faster_whisper;print(faster_whisper.__version__)'], { timeoutMs: 30000 });
  return {
    id: 'whisper', nombre: 'Whisper (faster-whisper)', ok: r.codigo === 0, obligatoria: false,
    detalle: r.codigo === 0 ? `faster-whisper ${primeraLinea(r.salida)}` : 'No instalado: solo se transcriben vídeos con subtítulos (pip install faster-whisper)',
  };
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
    claude(),
    version('node', 'Node.js', process.execPath, ['--version']),
    version('ffmpeg', 'FFmpeg', 'ffmpeg', ['-version']),
    version('ffprobe', 'FFprobe', 'ffprobe', ['-version']),
    version('ytdlp', 'yt-dlp', 'yt-dlp', ['--version']),
    version('python', 'Python', 'python', ['--version']),
    gpu(),
    whisper(),
    tiktok(),
    Promise.resolve(espacio()),
  ]);
}
