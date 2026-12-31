// El proceso común: los estilos que lo siguen cumplen los cinco pasos, y uno nuevo de cuatro líneas llega a la entrega.
// npx tsx test/proceso.test.ts                   (IA simulada, sin renders)
// npx tsx test/proceso.test.ts --antes <commit>  además, compara cada ficha completa con la que había en ese commit
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '../../..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'proceso-')), est = path.join(tmp, 'estilos');
const pon = (f: string, x: string | object) => { const r = path.join(tmp, f); fs.mkdirSync(path.dirname(r), { recursive: true }); fs.writeFileSync(r, typeof x === 'string' ? x : JSON.stringify(x)); };
for (const d of fs.readdirSync(path.join(raiz, 'estilos'))) if (fs.existsSync(path.join(raiz, 'estilos', d, 'estilo.json'))) fs.cpSync(path.join(raiz, 'estilos', d), path.join(est, d), { recursive: true, filter: (x) => !/node_modules|[\\/]skill[\\/]|[\\/]plantilla[\\/]/.test(x) });
fs.cpSync(path.join(raiz, 'estilos/_comun'), path.join(est, '_comun'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'datos/skills/stickman/directing-stickman-videos'), { recursive: true });
// Un proceso pequeño que hereda los pasos y opciones de Umbra, pero con órdenes que no dibujan nada.
const nodo = (que: string) => `node motor.mjs ${que}`;
pon('estilos/_comun/mini/proceso.json', { hereda: 'umbra', skill: '../_comun/mini/skill', instalar: '', plantilla: '../_comun/mini/plantilla', preparar: [nodo('preparar')], textos: { familia: 'Mini', leer: 'x', referencia: 'x', dibujo: 'x', escenas: 'escenas.js' },
  fases: { guion: { local: [nodo('voz')] }, prueba: { instrucciones: '../_comun/biblioteca/fases/prueba.md', local: [nodo('baja')], entregables: ['out/video_baja.mp4'] }, entrega: { local: [nodo('final')], verificar: nodo('verificar'), entregables: ['out/Entrega_Final.zip'] } } });
pon('estilos/_comun/mini/skill/x', 'x');
pon('estilos/_comun/mini/plantilla/motor.mjs', "import fs from 'node:fs';const q=process.argv[2];fs.mkdirSync('out',{recursive:true});fs.appendFileSync('ordenes.txt',q+'\\n');if(q==='voz')fs.writeFileSync('guion_para_aprobar.md','# Guion');if(q==='baja')fs.writeFileSync('out/video_baja.mp4','x');if(q==='final')fs.writeFileSync('out/Entrega_Final.zip','x');");
pon('estilos/nuevo/estilo.json', { id: 'nuevo', nombre: 'Nuevo', descripcion: 'Cuatro líneas', proceso: 'mini' });
pon('estilos/nuevo/ESTILO.md', '# Nuevo');
pon('claude.mjs', `import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
fs.appendFileSync('recibido.txt', p + '\\n=====\\n');
for (const f of p.match(/umbra escribe: (.+?) -->/)[1].split(' ')) if (!f.includes('{')) fs.writeFileSync(f, f.endsWith('.json') ? '{}' : 'x');
process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init', session_id: 's' + Date.now() }) + '\\n' + JSON.stringify({ type: 'result', is_error: false, result: 'hecho' }) + '\\n');`);
Object.assign(process.env, { PLATAFORMA_ESTILOS: est, PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: path.join(tmp, 'claude.mjs') });
const { cargarEstilos, estilo, fasesDe } = await import('../src/estilos/cargador.js');
const { conProceso, instruccionesDe, PASOS } = await import('../src/estilos/proceso.js');

// Los de verdad.
const suyos = cargarEstilos().filter((e) => e.proceso);
assert.equal(suyos.length, 105);
for (const e of suyos) {
  assert.deepEqual(e.errores, [], e.id);
  assert.deepEqual(fasesDe(e), Object.keys(PASOS).filter((p) => p !== 'analisis'), e.id);
  for (const f of Object.values(e.fases)) assert.ok(!instruccionesDe(e, f).includes('{{'), e.id);
}
const b8 = estilo('stickman-b8')!, b10 = estilo('stickman-b10')!, g = estilo('grabado')!;
assert.deepEqual([b8.fases.prueba.recurso, b8.fases.prueba.modelo, b8.opciones!.length, (b8.opciones![0] as any).max, b8.entrega!.formatos!.length], ['gpu', 'opus', 6, 300, 2]);
assert.deepEqual([b10.opciones!.at(-1)!.id, b10.opciones!.length, g.opciones!.length], ['tono', 7, 6]);

// Lo que no vale se dice con palabras claras.
const con = (x: object) => { pon('estilos/roto/estilo.json', { id: 'roto', nombre: 'R', descripcion: '', proceso: 'mini', ...x }); return estilo('roto')!.errores.join(' | '); };
assert.match(con({}), /falta «ESTILO\.md»/);
pon('estilos/roto/ESTILO.md', 'x');
assert.equal(con({}), '');
assert.match(con({ proceso: 'otro' }), /no existe el proceso «otro»/);
assert.match(con({ proceso: '../x' }), /«proceso» no es válido/);
assert.match(con({ fases: { render: { local: ['x'] } } }), /«render» no es un paso/);
assert.match(con({ fases: { analisis: { modelo: 'opus', esfuerzo: 'low', instrucciones: 'ESTILO.md', documento: 'a.md' } } }), /los pasos van en este orden/);
assert.match(con({ fases: { guion: { pausa: false } } }), /esperar la aprobación/);
assert.match(con({ fases: { entrega: { verificar: '' } } }), /fase entrega: falta «verificar»/);
pon('estilos/_comun/bucle/proceso.json', { hereda: 'bucle' });
assert.match(con({ proceso: 'bucle' }), /se hereda a sí mismo/);
pon('estilos/_comun/hueco/proceso.json', { hereda: 'mini', fases: { prueba: { instrucciones: 'ESTILO.md' } } });
pon('estilos/roto/ESTILO.md', 'Lee {{nada}}');
assert.match(con({ proceso: 'hueco' }), /falta el texto de \{\{nada\}\}/);
assert.deepEqual(conProceso({ id: 'x', fases: {} }), { id: 'x', fases: {} });

// El estilo de cuatro líneas, de la idea a la entrega.
const app = (await import('../src/api/app.js')).crearApp();
const pedir = async (r: string, b?: object) => (await app.fetch(new Request(`http://localhost${r}`, { method: b ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) }))).json() as any;
const { id } = await pedir('/api/proyectos', { estilo: 'nuevo', origen: 'una idea' });
const hasta = async (f: string, estado: string) => { for (let i = 0; i < 200; i++) { const d = await pedir(`/api/proyectos/${id}`), x = d.fases.find((y: any) => y.nombre === f); if (x.estado === estado && !d.trabajando) return d; assert.notEqual(x.estado, 'error', `${f}: ${x.mensaje}`); await new Promise((r) => setTimeout(r, 100)); } throw new Error(`${f} no llegó a ${estado}`); };
for (const f of ['guion', 'prueba']) { await hasta(f, 'esperando'); await pedir(`/api/proyectos/${id}/aprobar`, {}); }
const d = await hasta('entrega', 'hecha'), t = path.join(d.proyecto.carpeta, 'trabajo');
assert.deepEqual(fs.readFileSync(path.join(t, 'ordenes.txt'), 'utf8').trim().split('\n'), ['preparar', 'voz', 'baja', 'final', 'verificar']);
assert.match(fs.readFileSync(path.join(t, 'recibido.txt'), 'utf8'), /# Fase · Guion \(Mini\)/);

const i = process.argv.indexOf('--antes');
if (i > 0) {
  const commit = process.argv[i + 1], de = (f: string) => execFileSync('git', ['show', `${commit}:estilos/${f}`], { cwd: raiz, encoding: 'utf8', maxBuffer: 1e8 }).replaceAll('\r\n', '\n'), memo = new Map<string, string>();
  let iguales = 0;
  for (const e of suyos.filter((x) => x.id !== 'nuevo')) {
    const antes = JSON.parse(de(`${e.id}/estilo.json`)), { proceso: _p, textos: _t, dir: _d, errores: _e, ...ahora } = structuredClone(e) as any;
    assert.deepEqual(Object.keys(ahora.fases), Object.keys(antes.fases));
    for (const [n, f] of Object.entries(antes.fases) as [string, any][]) {
      const r = path.posix.join(e.id, f.instrucciones);
      if (!memo.has(r)) memo.set(r, de(r));
      assert.equal(instruccionesDe(e, e.fases[n]), memo.get(r), `${e.id} ${n}: otras instrucciones`);
      delete f.instrucciones; delete ahora.fases[n].instrucciones;
    }
    assert.deepEqual(ahora, antes, e.id);
    iguales++;
  }
  console.log(`${iguales} estilos: ficha e instrucciones idénticas a las de ${commit}`);
}
console.log('Proceso común: todo bien');
process.exit(0);
