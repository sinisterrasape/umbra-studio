import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_BIN, DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';

export interface SesionClaude { instalado: boolean; sesion: boolean; metodo?: string; detalle: string }

/** Estado de la sesión del CLI. Solo usa `claude auth status`: la plataforma nunca lee las credenciales. */
export async function estadoSesion(): Promise<SesionClaude> {
  const a = await ejecutar(CLAUDE_BIN, ['auth', 'status'], { timeoutMs: 20000 });
  if (a.codigo === -1 && !a.salida) return { instalado: false, sesion: false, detalle: 'Claude Code no está instalado (https://claude.com/claude-code)' };
  try {
    const j = JSON.parse(a.salida);
    return j.loggedIn
      ? { instalado: true, sesion: true, metodo: j.authMethod, detalle: `Sesión iniciada (${j.authMethod})` }
      : { instalado: true, sesion: false, detalle: 'Sin sesión iniciada' };
  } catch {
    return { instalado: true, sesion: false, detalle: (a.salida || a.error).trim().slice(0, 300) || 'No se pudo leer el estado de la sesión' };
  }
}

let ultimaVentana = 0;

/**
 * Abre una ventana de terminal con `claude auth login --claudeai` (suscripción de Claude). El usuario inicia sesión
 * en su navegador; la plataforma no ve ni guarda nada: después solo consulta `claude auth status`.
 */
export function abrirInicioSesion(): void {
  if (Date.now() - ultimaVentana < 5000) return; // evita abrir varias ventanas por doble clic
  ultimaVentana = Date.now();
  const orden = `${CLAUDE_BIN} auth login --claudeai`;
  if (process.platform === 'win32') {
    const titulo = 'Iniciar sesión en Claude';
    const script = `echo Se abrira el navegador para iniciar sesion en Claude con tu suscripcion. & echo. & ${orden} & echo. & echo Ya puedes cerrar esta ventana y volver a la plataforma. & pause`;
    // El script va entre comillas para que sus «&» los ejecute la ventana nueva y no el cmd que la abre.
    spawn('cmd.exe', ['/d', '/c', 'start', `"${titulo}"`, 'cmd.exe', '/d', '/c', `"${script}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
  } else if (process.platform === 'darwin') {
    // Un .command se abre en Terminal sin pedir permiso para controlarla. La ventana nueva no hereda el PATH.
    const f = path.join(DATOS_DIR, 'iniciar-sesion.command');
    const texto = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
    fs.writeFileSync(f, `#!/bin/bash\nexport PATH=${texto(process.env.PATH ?? '')}\nclear\necho 'Se abrirá el navegador para iniciar sesión en Claude con tu suscripción.'\necho\n${texto(CLAUDE_BIN)} auth login --claudeai\necho\necho 'Ya puedes cerrar esta ventana y volver a Umbra.'\n`, { mode: 0o755 });
    spawn('open', [f], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('x-terminal-emulator', ['-e', orden], { detached: true, stdio: 'ignore' }).unref();
  }
}
