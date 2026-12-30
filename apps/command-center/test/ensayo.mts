// Ensayo: una Umbra de mentira (el servidor real con una IA simulada, datos temporales y otro puerto) para ver moverse la oficina.
// No gasta suscripción ni toca tu Umbra. npx tsx apps/command-center/test/ensayo.mts → Umbra en :4319
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(process.env.ENSAYO_DIR ?? os.tmpdir(), 'ensayo-')), est = path.join(tmp, 'estilos/ensayo');
for (const d of ['skill', 'plantilla', 'fases', 'scripts']) fs.mkdirSync(path.join(est, d), { recursive: true });
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Ensayo');
const s = Number(process.env.ENSAYO_SEGUNDOS ?? 12);
fs.writeFileSync(path.join(est, 'scripts/render.mjs'), `for (let i = 0; i <= 100; i += 5) { console.log('render: ' + i + '/100 fotogramas'); await new Promise((r) => setTimeout(r, ${s * 50})); }`);
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({
  id: 'ensayo', nombre: 'Ensayo', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', entrada: 'idea',
  fases: Object.fromEntries([['analisis', 'Análisis'], ['guion', 'Guion'], ['prueba', 'Prueba en baja'], ['entrega', 'Entrega']].map(([id, titulo]) => [id, {
    titulo, modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', ...(id === 'entrega' ? { pausa: false } : {}), ...(['prueba', 'entrega'].includes(id) ? { local: ['node {estilo}/scripts/render.mjs'], recurso: 'gpu' } : {}),
  }])),
}));
const ia = path.join(tmp, 'ia.mjs');
fs.writeFileSync(ia, `if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n'), session_id = crypto.randomUUID(); process.stdin.resume();
out({ type: 'system', subtype: 'init', session_id, model: 'simulado' });
for (const [name, input] of [['Read', { file_path: 'ESTADO.md' }], ['WebSearch', { query: 'por qué ronronean los gatos' }], ['Write', { file_path: 'guion.json' }], ['Bash', { command: 'node revisar.mjs' }]]) { out({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } }); await new Promise((r) => setTimeout(r, ${s * 250})); }
out({ type: 'result', subtype: 'success', is_error: false, session_id, result: 'Encargo de ensayo terminado.', total_cost_usd: 0.5, num_turns: 4, duration_ms: ${s * 1000} }); process.exit(0);`);
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: ia, PLATAFORMA_PORT: '4319' });
console.log(`Datos del ensayo: ${path.join(tmp, 'datos')}`);
await import('../../server/src/index.js');
