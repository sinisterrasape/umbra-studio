import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

/** Raíz del repositorio (PLATAFORMA/). */
export const ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
export const PORT = Number(process.env.PLATAFORMA_PORT ?? 4317);
export const ESTILOS_DIR = process.env.PLATAFORMA_ESTILOS ?? path.join(ROOT, 'estilos');
export const PROYECTOS_DIR = process.env.PLATAFORMA_PROYECTOS ?? path.join(ROOT, 'proyectos');
export const DATOS_DIR = process.env.PLATAFORMA_DATOS ?? path.join(ROOT, 'datos');
// Los generadores de voz de los estilos (procesos hijos) piden aquí las voces clonadas: scripts/umbra_clon.py.
process.env.UMBRA_URL = `http://127.0.0.1:${PORT}`;
process.env.UMBRA_SCRIPTS = path.join(ROOT, 'apps', 'server', 'scripts');
export const WEB_DIST = path.join(ROOT, 'apps', 'web', 'dist');

/** Ejecutable de Claude Code. PLATAFORMA_CLAUDE_FAKE=ruta.js sustituye el CLI por un simulador (pruebas). */
export const CLAUDE_BIN = process.env.PLATAFORMA_CLAUDE_BIN ?? 'claude';
export const CLAUDE_FAKE = process.env.PLATAFORMA_CLAUDE_FAKE;

/** Recursos de la cola: 1 trabajo de GPU a la vez y hasta 8 de CPU. */
export const LIMITES = { gpu: 1, cpu: 8 } as const;

for (const d of [PROYECTOS_DIR, DATOS_DIR]) fs.mkdirSync(d, { recursive: true });
