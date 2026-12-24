// Prueba del lanzador: npx tsx test/lanzador.test.ts [--real]
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const real = process.argv.includes('--real');
if (!real) process.env.PLATAFORMA_CLAUDE_FAKE = path.join(dir, 'claude-falso.mjs');
const { lanzarTurno } = await import('../src/motores/comun.js');
const { claude } = await import('../src/motores/claude.js');
const lanzarClaude = (o: Parameters<typeof lanzarTurno>[1]) => lanzarTurno(claude, o);

const base = { cwd: os.tmpdir(), modelo: 'haiku', esfuerzo: 'low', onEvento: (e: unknown) => console.log('  evento', JSON.stringify(e).slice(0, 120)) };
let fallos = 0;
const comprobar = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };

const r1 = await lanzarClaude({ ...base, prompt: 'Responde solo con la palabra: hola' }).resultado;
comprobar(`instrucción simple → ok=${r1.ok} texto="${r1.texto.slice(0, 60)}"`, r1.ok && !!r1.sesionId);
const r2 = await lanzarClaude({ ...base, prompt: '¿Qué palabra dijiste antes? Responde solo esa palabra.', resume: r1.sesionId }).resultado;
comprobar(`--resume misma sesión → ${r2.texto.slice(0, 60)}`, r2.ok && r2.sesionId === r1.sesionId);

if (!real) {
  process.env.FAKE_MODO = 'limite';
  const r3 = await lanzarClaude({ ...base, prompt: 'x' }).resultado;
  comprobar('límite de uso simulado → limite=true', r3.limite && !r3.ok);
  process.env.FAKE_MODO = 'sesion';
  const r4 = await lanzarClaude({ ...base, prompt: 'x' }).resultado;
  comprobar('sesión caducada simulada → sinSesion=true', r4.sinSesion && !r4.limite);
}
process.exit(fallos ? 1 : 0);
