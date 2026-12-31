// «Reintentar» sigue desde el comando local que falló (no repite los anteriores) y «{estilo}» apunta a la carpeta
// del estilo: npx tsx test/reintento.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reintento-'));
const est = path.join(tmp, 'estilos/prueba');
for (const d of ['skill', 'plantilla', 'fases', 'scripts']) fs.mkdirSync(path.join(est, d), { recursive: true });
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Nada');
// Paso 1: cuenta cuántas veces se ejecuta. Paso 2: falla hasta que exista «permitir».
fs.writeFileSync(path.join(est, 'scripts/uno.mjs'), "import fs from 'node:fs'; fs.appendFileSync('cuenta.txt', 'x');");
fs.writeFileSync(path.join(est, 'scripts/dos.mjs'), "import fs from 'node:fs'; if (!fs.existsSync('permitir')) { console.error('aún no'); process.exit(3); }");
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({
  id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla',
  fases: {
    render: { titulo: 'Render', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', pausa: false,
      local: ['node {estilo}/scripts/uno.mjs', 'node {estilo}/scripts/dos.mjs'], entregables: ['cuenta.txt'] },
  },
}));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'),
});
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => (await app.fetch(new Request(`http://localhost${ruta}`, init))).json() as Promise<any>;
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const render = (d: any) => d.fases.find((f: any) => f.nombre === 'render');
async function esperar(id: string, cond: (d: any) => boolean) {
  for (const t = Date.now(); Date.now() - t < 60000;) {
    const d = await pedir(`/api/proyectos/${id}`);
    if (!d.trabajando && cond(d)) return d;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('tiempo agotado');
}

const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', video]);
const p = await post('/api/proyectos', { estilo: 'prueba', origen: video });
let d = await esperar(p.id, (d) => render(d).estado === 'error');
const trabajo = path.join(d.proyecto.carpeta, 'trabajo');
ok(`falla en el paso 2 (${render(d).etapa})`, render(d).etapa === 'local:1' && /dos\.mjs/.test(render(d).mensaje));
ok('«{estilo}» resuelto: el paso 1 se ejecutó una vez', fs.readFileSync(path.join(trabajo, 'cuenta.txt'), 'utf8') === 'x');

fs.writeFileSync(path.join(trabajo, 'permitir'), '');
await post(`/api/proyectos/${p.id}/reintentar`);
d = await esperar(p.id, (d) => d.proyecto.estado === 'terminado' || render(d).estado === 'error');
ok('reintentar termina la fase', render(d).estado === 'hecha');
ok('el paso 1 NO se repitió', fs.readFileSync(path.join(trabajo, 'cuenta.txt'), 'utf8') === 'x');
ok('aviso de continuación en el registro', d.eventos.some((e: any) => e.tipo === 'aviso' && /continúa desde/.test(e.datos.texto)));

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo OK');
process.exit(fallos ? 1 : 0);
