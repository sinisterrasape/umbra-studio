import { spawn, type SpawnOptions } from 'node:child_process';

export interface ResultadoProceso { codigo: number; salida: string; error: string }

/** Ejecuta un programa sin shell y devuelve su salida completa (para comandos cortos). */
export function ejecutar(cmd: string, args: string[], opts: SpawnOptions & { timeoutMs?: number } = {}): Promise<ResultadoProceso> {
  return new Promise((resolve) => {
    let salida = '', error = '';
    let hijo;
    try {
      hijo = spawn(cmd, args, { windowsHide: true, ...opts });
    } catch (e) {
      resolve({ codigo: -1, salida: '', error: String(e) });
      return;
    }
    const t = opts.timeoutMs ? setTimeout(() => hijo.kill(), opts.timeoutMs) : undefined;
    hijo.stdout?.on('data', (d) => (salida += d));
    hijo.stderr?.on('data', (d) => (error += d));
    hijo.on('error', (e) => { if (t) clearTimeout(t); resolve({ codigo: -1, salida, error: error + String(e) }); });
    hijo.on('close', (c) => { if (t) clearTimeout(t); resolve({ codigo: c ?? -1, salida, error }); });
  });
}

export const ahora = () => new Date().toISOString();
