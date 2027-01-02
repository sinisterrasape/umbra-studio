import { spawn, type SpawnOptions } from 'node:child_process';
import { CERRADA, parado, vigilar } from './programas.js';

export interface ResultadoProceso { codigo: number; salida: string; error: string }

/** Ejecuta un programa sin shell y devuelve su salida completa (para comandos cortos). «siempre»: también con Umbra cerrada por falta de permiso. «entrada» va por stdin: no se ve en la lista de procesos. */
export function ejecutar(cmd: string, args: string[], { entrada, siempre, ...opts }: SpawnOptions & { timeoutMs?: number; entrada?: string; siempre?: boolean } = {}): Promise<ResultadoProceso> {
  return new Promise((resolve) => {
    let salida = '', error = '';
    let hijo;
    if (parado() && !siempre) return resolve({ codigo: -1, salida: '', error: CERRADA });
    try {
      hijo = spawn(cmd, args, { windowsHide: true, ...opts });
      if (!siempre) vigilar(hijo);
    } catch (e) {
      resolve({ codigo: -1, salida: '', error: String(e) });
      return;
    }
    if (entrada !== undefined) { hijo.stdin?.on('error', () => { /* se cerró antes de leerla: lo dice el código */ }); hijo.stdin?.end(entrada); }
    const t = opts.timeoutMs ? setTimeout(() => hijo.kill(), opts.timeoutMs) : undefined;
    // Así una letra con tilde o un ideograma partido entre dos trozos no se estropea.
    hijo.stdout?.setEncoding('utf8'); hijo.stderr?.setEncoding('utf8');
    hijo.stdout?.on('data', (d) => (salida += d));
    hijo.stderr?.on('data', (d) => (error += d));
    hijo.on('error', (e) => { if (t) clearTimeout(t); resolve({ codigo: -1, salida, error: error + String(e) }); });
    hijo.on('close', (c) => { if (t) clearTimeout(t); resolve({ codigo: c ?? -1, salida, error }); });
  });
}

/** Abre una carpeta en el explorador de archivos del equipo. */
export function abrirCarpeta(dir: string) {
  const p = spawn({ win32: 'explorer.exe', darwin: 'open' }[process.platform as string] ?? 'xdg-open', [dir], { detached: true, stdio: 'ignore' });
  p.on('error', () => { /* sin explorador de archivos */ });
  p.unref();
}

export const ahora = () => new Date().toISOString();

/** Qué imagen es, por su firma entera y no por su nombre. Null si no es JPG, PNG ni WebP. */
export function tipoImagen(b: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  return b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : null;
}

/** «\\equipo\carpeta» y parecidas: abrirlas ya manda datos a otro ordenador. */
export const rutaDeRed = (r: string) => /^[\\/]{2}/.test(r.trim());

/** El id de un vídeo a partir de su enlace. Null si no es un vídeo de YouTube. */
export function idDeVideo(enlace: string): string | null {
  try {
    const u = new URL(/^https?:/i.test(enlace.trim()) ? enlace.trim() : `https://${enlace.trim()}`), h = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
    const id = h === 'youtu.be' ? u.pathname.slice(1) : h === 'youtube.com' ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
