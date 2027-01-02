// Casting: fichas, imágenes y dibujo con IA. La IA es simulada: npx tsx test/casting.test.ts
// Con una IA de verdad (gasta un poco de la suscripción) y la lámina guardada para mirarla: npx tsx test/casting.test.ts --real
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const real = process.argv.includes('--real'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'casting-')), en = (f: string) => path.join(tmp, f);
fs.writeFileSync(en('claude.mjs'), `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const f = ${JSON.stringify(en('cola'))}, cola = JSON.parse(fs.readFileSync(f, 'utf8')), result = cola.shift() ?? 'no sé';
fs.writeFileSync(f, JSON.stringify(cola));
fs.appendFileSync(${JSON.stringify(en('recibido'))}, JSON.stringify({ p, archivos: fs.readdirSync('.') }) + '\\n');
if (result === 'ESPERA') await new Promise((r) => setTimeout(r, 60000));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', total_cost_usd: 0.1, result }) + '\\n');`);
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_CLAVES: en('claves.json'), ...(!real && { PLATAFORMA_CLAUDE_FAKE: en('claude.mjs') }) });
const { crearApp } = await import('../src/api/app.js');
const { leerLamina } = await import('../src/casting/dibujar.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => {
  const r = await app.fetch(new Request(`http://localhost/api/casting${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? (cuerpo as any) : JSON.stringify(cuerpo) }));
  const t = await r.text(); return { s: r.status, t, x: t.startsWith('{') || t.startsWith('[') ? JSON.parse(t) : null, h: r.headers };
};
const cola = (...xs: string[]) => { fs.writeFileSync(en('cola'), JSON.stringify(xs)); fs.rmSync(en('recibido'), { force: true }); };
const recibido = () => fs.readFileSync(en('recibido'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) as { p: string; archivos: string[] }[];
const acabar = async (id: string) => { for (let i = 0; i < 12000; i++) { const { x } = await pedir('GET', `/${id}`); if (x.tarea?.estado !== 'en_curso') return x; await new Promise((s) => setTimeout(s, 50)); } throw new Error('no acaba'); };

const colores = { piel: '#f3c6a0', pelo: '#3a2352', ropa: '#e9a23b', pantalon: '#33507e', acento: '#d8342f' };
const nora = { nombre: 'Nora', oficio: 'Exploradora', peinado: 'melena', complemento: 'bufanda', caracter: 'curioso', colores, rasgos: '', siempre: 'La bufanda roja' };

if (real) {
  const { x } = await pedir('POST', '', { ...nora, rasgos: 'Cabeza grande, mide tres cabezas. Melena morada oscura con flequillo recto, ojos grandes, chaqueta mostaza con dos bolsillos, pantalón azul y botas marrones.' });
  assert.equal((await pedir('POST', `/${x.id}/dibujar`, {})).s, 200);
  const desde = Date.now(), d = await acabar(x.id);
  console.log(d.tarea, d.dibujo, `${Math.round((Date.now() - desde) / 1000)} s`);
  const vistas = ['frente', 'perfil', 'espalda', 'busto-normal', 'busto-alegre', 'busto-serio', 'busto-sorpresa'];
  for (const v of vistas) fs.writeFileSync(en(`${v}.svg`), (await pedir('GET', `/${x.id}/dibujo/${v}.svg`)).t);
  fs.writeFileSync(en('lamina.html'), `<body style="background:#eceaf1;margin:10px">${vistas.map((v) => `<img src="${v}.svg" style="height:${v.startsWith('busto') ? 220 : 480}px">`).join('')}`);
  const D = (await import('better-sqlite3')).default, b = new D(en('datos/plataforma.db'), { readonly: true }); console.log(b.prepare('select * from medidas').all());
  console.log(en('lamina.html')); process.exit(d.dibujo ? 0 : 1);
}

// ---- La ficha
assert.match((await pedir('POST', '', { ...nora, nombre: ' ' })).x.error, /Ponle un nombre/);
assert.match((await pedir('POST', '', { ...nora, peinado: 'cresta' })).x.error, /Peinado/);
assert.match((await pedir('POST', '', { ...nora, colores: { ...colores, ropa: 'red"/><script>' } })).x.error, /Color de ropa/);
const p = (await pedir('POST', '', nora)).x, id = p.id as string;
assert.equal(p.dibujo, null); assert.equal(p.tarea, null);
const g = await pedir('PUT', `/${id}`, { ...nora, oficio: 'Cartera', revision: p.revision });
assert.equal(g.x.oficio, 'Cartera');
assert.match((await pedir('PUT', `/${id}`, { ...nora, revision: p.revision })).x.error, /otra ventana/);
assert.equal((await pedir('GET', '/cs_nada')).s, 404);
assert.equal((await pedir('GET', `/${id}/dibujo/frente.svg`)).s, 404);

// ---- Las imágenes
assert.match((await pedir('POST', `/${id}/entender`, {})).x.error, /Añade alguna imagen/);
assert.equal((await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red@0.0:s=301x403,format=rgba', '-frames:v', '1', en('a.png')])).codigo, 0);
const png = new Uint8Array(fs.readFileSync(en('a.png'))), subir = (n: string, b: Uint8Array) => pedir('POST', `/${id}/imagenes`, b, { 'x-nombre': encodeURIComponent(n) });
assert.match((await subir('a.svg', png)).x.error, /JPG, PNG o WebP/);
assert.match((await subir('rota.png', new Uint8Array([1, 2, 3]))).x.error, /no se pudo abrir/);
const con = (await subir('..\\..\\niña.png', png)).x;
assert.deepEqual([con.imagenes.length, con.imagenes[0].nombre, con.imagenes[0].ancho], [1, 'niña.png', 301]);
const im = con.imagenes[0].id, carpeta = en(`datos/casting/${id}`);
assert.equal(fs.readdirSync(carpeta).length, 2, 'la que falló no deja restos');
assert.equal((await pedir('GET', `/${id}/imagenes/${im}`)).h.get('content-type'), 'image/jpeg');
// Sin fondo, queda sobre blanco.
await ejecutar('ffmpeg', ['-v', 'error', '-y', '-i', path.join(carpeta, `${im}-vista.jpg`), '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', en('punto')]);
assert.ok(fs.readFileSync(en('punto')).every((v) => v > 250), 'sobre blanco');

// ---- Entender las imágenes
cola('{"oficio":"Maga","peinado":"corto","complemento":"espada","caracter":"serio","colores":{"piel":"#111111","pelo":"rojo"},"rasgos":"Mide tres cabezas","siempre":"El parche"}');
assert.equal((await pedir('POST', `/${id}/entender`, {})).s, 200);
let x = await acabar(id);
assert.deepEqual([x.tarea.estado, x.nombre, x.oficio, x.peinado, x.complemento, x.caracter, x.colores.piel, x.colores.pelo, x.rasgos, x.siempre], ['lista', 'Nora', 'Maga', 'corto', 'bufanda', 'serio', '#111111', colores.pelo, 'Mide tres cabezas', 'El parche'], 'lo que no vale se queda como estaba');
assert.ok(recibido()[0].archivos.includes('imagen-1.jpg')); assert.ok(!fs.existsSync(path.join(carpeta, 'ia')), 'no deja la carpeta de la IA');

// ---- El dibujo
const vista = (v: string, dentro: string) => `<svg id="${v}" viewBox="0 0 400 600">${dentro}</svg>`;
const lamina = (ropa = 'ropa') => [vista('frente', `<path d="M100 300H300V500H100Z" fill="${ropa}" stroke="trazo"/><g><circle cx="200" cy="150" r="90" fill="piel"/><g id="cara"><circle cx="170" cy="150" r="9" fill="trazo"/></g></g><script>alert(1)</script><text x="1" y="2">hola</text>`),
  vista('perfil', '<circle cx="200" cy="150" r="90" fill="piel-sombra" onclick="x()"/>'), vista('espalda', '<circle cx="200" cy="150" r="90" fill="pelo"/>'),
  ...['alegre', 'serio', 'sorpresa'].map((v, i) => vista(v, `<ellipse cx="170" cy="150" rx="${20 + i}" ry="5" fill="trazo"/>`)), 'CABEZA: 90 40 220'].join('\n');
const quejas: string[] = []; assert.equal(leerLamina(lamina().replace('id="espalda"', 'id="otra"'), quejas), null); assert.match(quejas.join(), /espalda/);
assert.equal(leerLamina(lamina().replace('<g id="cara">', '<g>')), null, 'sin cara no se pueden cambiar los gestos');
cola('Lo siento', lamina(), 'BIEN');
assert.equal((await pedir('POST', `/${id}/dibujar`, {})).s, 200);
assert.match((await pedir('POST', `/${id}/dibujar`, {})).x.error, /ya está trabajando/); assert.match((await pedir('DELETE', `/${id}`)).x.error, /Tu IA está/);
x = await acabar(id);
assert.equal(x.tarea.estado, 'lista', x.tarea.paso); assert.deepEqual([x.dibujo.viejo, x.dibujo.hayAntes, x.dibujo.v], [false, false, 1]);
const r = recibido(); assert.equal(r.length, x.tarea.avisos.length ? 2 : 3, 'corrige una vez y se mira'); assert.match(r[1].p, /no se pudo usar/); if (r[2]) assert.ok(r[2].archivos.includes('queda.png'));
const f = await pedir('GET', `/${id}/dibujo/frente.svg`);
assert.match(f.h.get('content-security-policy')!, /sandbox/); assert.match(f.t, /fill="#e9a23b"/); assert.match(f.t, /fill="#111111"/); assert.doesNotMatch(f.t, /script|hola|onclick|id=/);
assert.match((await pedir('GET', `/${id}/dibujo/alegre.svg`)).t, /rx="20"/); assert.doesNotMatch((await pedir('GET', `/${id}/dibujo/alegre.svg`)).t, /r="9"/);
assert.match((await pedir('GET', `/${id}/dibujo/busto-sorpresa.svg`)).t, /viewBox="90 40 220 220".*rx="22"/s);
assert.match((await pedir('GET', `/${id}/dibujo/frente.svg?c=111111-222222-abcdef-444444-555555`)).t, /#abcdef/, 'otro color sin gastar IA');
assert.equal((await pedir('GET', `/${id}/dibujo/constructor.svg`)).s, 404);

// ---- Cambiarlo, volver atrás y quedarse viejo
cola(lamina('acento'), 'BIEN');
assert.match((await pedir('POST', `/${id}/dibujar`, { cambio: ' ' })).x.error, /Escribe qué/);
await pedir('POST', `/${id}/dibujar`, { cambio: 'chaqueta roja' }); x = await acabar(id);
assert.match(recibido()[0].p, /chaqueta roja/); assert.equal(x.dibujo.hayAntes, true); assert.match((await pedir('GET', `/${id}/dibujo/frente.svg`)).t, /#d8342f/);
await pedir('POST', `/${id}/volver`); assert.doesNotMatch((await pedir('GET', `/${id}/dibujo/frente.svg`)).t, /#d8342f/);
const guardar = async (mas: object) => { const y = (await pedir('GET', `/${id}`)).x; return (await pedir('PUT', `/${id}`, { ...y, ...mas })).x; };
assert.equal((await guardar({ colores })).dibujo.viejo, false, 'los colores no lo dejan viejo'); assert.equal((await guardar({ rasgos: 'Con capa' })).dibujo.viejo, true);

// ---- Si falla o se cancela, el dibujo de antes sigue
cola('nada', 'nada'); await pedir('POST', `/${id}/dibujar`, {}); x = await acabar(id);
assert.equal(x.tarea.estado, 'error'); assert.match(x.tarea.paso, /sin un dibujo/); assert.ok(x.dibujo);
cola('ESPERA'); await pedir('POST', `/${id}/dibujar`, {}); await new Promise((s) => setTimeout(s, 800)); await pedir('POST', '/cancelar'); x = await acabar(id);
assert.equal(x.tarea.estado, 'cancelada'); assert.ok(x.dibujo);

// ---- Quitar y borrar
assert.equal((await pedir('DELETE', `/${id}/imagenes/${im}`)).x.imagenes.length, 0); assert.equal(fs.readdirSync(carpeta).length, 0);
assert.equal((await pedir('GET', '')).x.length, 1); assert.equal((await pedir('DELETE', `/${id}`)).s, 200); assert.equal((await pedir('GET', '')).x.length, 0); assert.ok(!fs.existsSync(carpeta));
console.log('Casting: todo bien'); process.exit(0);
