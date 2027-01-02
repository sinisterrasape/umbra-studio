// Demostración de la Oficina: el Umbra de esta carpeta con una IA simulada, datos temporales y proyectos que avanzan solos.
// No gasta suscripción ni toca tus proyectos. Antes, npm run build. Desde apps/server: npx tsx test/oficina-demo.ts → :4329 (3 horas)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PUERTO = Number(process.env.DEMO_PORT ?? 4329);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-demo-')), est = path.join(tmp, 'estilos/ensayo');
for (const d of ['skill', 'plantilla', 'fases', 'scripts']) fs.mkdirSync(path.join(est, d), { recursive: true });
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Ensayo');
const s = Number(process.env.DEMO_SEGUNDOS ?? 16);
fs.writeFileSync(path.join(est, 'scripts/render.mjs'), `for (let i = 0; i <= 100; i += 5) { console.log('render: ' + i + '/100 fotogramas'); await new Promise((r) => setTimeout(r, ${s * 50})); }`);
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({
  id: 'ensayo', nombre: 'Ejemplo', descripcion: 'Estilo simulado para ver la Oficina.', skill: 'skill', plantilla: 'plantilla', entrada: 'idea',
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
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: ia, PLATAFORMA_PORT: String(PUERTO) });
console.log(`Datos del ensayo: ${path.join(tmp, 'datos')}`);
(await import('../src/acceso.js')).usarClave(null); // sin cuenta
await import('../src/index.js');

const U = `http://localhost:${PUERTO}/api/proyectos`, z = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mandar = (r: string, b = {}) => fetch(U + r, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const TUYO = 'Ejemplo: este lo apruebas tú', TEMAS = ['¿Por qué ronronean los gatos?', 'Lo que vive en el fondo del mar', 'Cómo duermen los pulpos', 'El volcán más grande del mundo', '¿Por qué el cielo es azul?'];
const crear = (t: string) => mandar('', { estilo: 'ensayo', titulo: t, origen: `Un vídeo de ejemplo: ${t}` });
let n = 0, ultimo = 0; const visto = new Map<string, number>(), fin = Date.now() + 3 * 3600_000;
while (Date.now() < fin) {
  await z(700);
  try {
    const vivos = ((await (await fetch(U)).json()) as { id: string; titulo: string; estado: string; fase_actual: string }[]).filter((p) => p.estado !== 'terminado');
    if (!vivos.some((p) => p.titulo === TUYO)) await crear(TUYO);
    if (vivos.filter((p) => p.titulo !== TUYO).length < 2 && Date.now() - ultimo > 20_000 && n < 40) { ultimo = Date.now(); await crear(`Ejemplo: ${TEMAS[n++ % TEMAS.length]}`); }
    for (const p of vivos) if (p.estado === 'esperando' && p.titulo !== TUYO) {
      const k = p.id + p.fase_actual; if (!visto.has(k)) visto.set(k, Date.now());
      if (Date.now() - visto.get(k)! > 12_000) { visto.set(k, Infinity); await mandar(`/${p.id}/aprobar`); }
    }
  } catch { /* arrancando */ }
}
process.exit(0);
