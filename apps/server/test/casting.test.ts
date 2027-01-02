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
const { alDia, COLORES } = await import('../src/casting/rasgos.js');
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
assert.match((await pedir('POST', '', { ...nora, peinado: 'tentáculos' })).x.error, /Pelo|Peinado/);
assert.match((await pedir('POST', '', { ...nora, complementos: { gafas: 'url(x)' } })).x.error, /Color de gafas/);
assert.match((await pedir('POST', '', { ...nora, colores: { ...colores, ropa: 'red"/><script>' } })).x.error, /Color de parte de arriba/);
const p = (await pedir('POST', '', nora)).x, id = p.id as string;
assert.deepEqual([p.complementos, p.complexion, 'complemento' in p], [{ bufanda: colores.acento }, 'normal', false], 'las fichas de antes se ponen al día');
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
cola('{"oficio":"Maga","peinado":"corto","complexion":"atletica","arriba":"armadura","complementos":{"parche":"#222222","espada":"#333333","gafas":"rojo"},"caracter":"serio","colores":{"piel":"#111111","pelo":"rojo"},"rasgos":"Mide tres cabezas","siempre":"El parche"}', '{"calzado":"botas","nombre":"Otra"}');
assert.equal((await pedir('POST', `/${id}/entender`, {})).s, 200);
let x = await acabar(id);
assert.deepEqual([x.tarea.estado, x.nombre, x.oficio, x.peinado, x.complexion, x.arriba, x.complementos, x.calzado, x.caracter, x.colores.piel, x.colores.pelo, x.rasgos, x.siempre], ['lista', 'Nora', 'Maga', 'corto', 'atletica', p.arriba, { parche: '#222222' }, 'botas', 'serio', '#111111', colores.pelo, 'Mide tres cabezas', 'El parche'], 'lo que no vale se queda como estaba');
assert.ok(recibido()[0].archivos.includes('imagen-1.jpg')); assert.ok(recibido()[1].archivos.includes('figura.png'), 'se ve dibujado y se corrige'); assert.ok(!fs.existsSync(path.join(carpeta, 'ia')), 'no deja la carpeta de la IA');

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
assert.match((await pedir('GET', `/${id}/dibujo/frente.svg?c=${COLORES.map(([k]) => (k === 'ropa' ? 'abcdef' : '444444')).join('-')}`)).t, /#abcdef/, 'otro color sin gastar IA');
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

// ---- Las láminas de Flow: se recortan, se sabe cuál falta y se repite una sola
const { LAMINAS, FONDOS, laminaDe, fondoPara, peticion } = await import('../src/casting/laminas.js'), { plantilla } = await import('../../web/src/casting/maniqui.js'), { chromium } = await import('playwright-core');
const nav = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })), pag = await nav.newPage({ viewport: { width: 1920, height: 1080 } });
const foto = async (svg: string) => { await pag.setContent(`<body style="margin:0">${svg}`); return new Uint8Array(await pag.screenshot({ type: 'jpeg', quality: 80 })); };
const lam = (cual: string, b: Uint8Array, mas = '') => pedir('POST', `/${id}/laminas/${cual}${mas}`, b, { 'x-nombre': 'flow.jpg' });
/** Alfa de un recorte en un punto, en tanto por uno, y su color. */
const punto = async (cual: string, x: number, y: number) => { const ps = (await pedir('GET', `/${id}`)).x.poses.find((z: any) => z.id === cual), f = path.join(carpeta, 'poses', `${cual}-${ps.v}.png`); await ejecutar('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', `format=rgba,crop=1:1:${Math.floor(x * (ps.ancho - 1))}:${Math.floor(y * (ps.alto - 1))}`, '-f', 'rawvideo', en('p')]); return [...fs.readFileSync(en('p'))]; };
for (const [n, l] of LAMINAS.entries()) for (const fondo of n === 2 ? FONDOS : [FONDOS[n % 3]]) {
  const y = await lam(l.id, await foto(plantilla(l, fondo[2]))); assert.equal(y.s, 200, `${l.id}: ${y.t}`);
  assert.deepEqual([y.x.recorte.puestas, y.x.recorte.faltan, y.x.recorte.limpio], [l.casillas.length, [], true], `${l.id} ${fondo[0]}`);
}
x = (await pedir('GET', `/${id}`)).x; assert.equal(x.poses.length, LAMINAS.reduce((s, l) => s + l.casillas.length, 0)); assert.equal(fs.readdirSync(path.join(carpeta, 'poses')).length, x.poses.length, 'los recortes viejos se borran');
assert.equal((await punto('poses-celebra', 0.5, 0.02))[3], 0, 'entre los brazos no queda fondo'); const pecho = await punto('poses-saluda', 0.4, 0.35); assert.equal(pecho[3], 255); assert.ok(Math.max(...pecho.slice(0, 3)) - Math.min(...pecho.slice(0, 3)) < 25, 'sin tinte del fondo');
assert.equal((await pedir('GET', `/${id}/poses/gestos-alegre`)).h.get('content-type'), 'image/png');
// Una casilla vacía no borra la que había; la mano que se mete en la de al lado sigue siendo suya; sobre blanco también se puede.
const gestos = laminaDe('gestos'), vieja = x.poses.find((z: any) => z.id === 'gestos-miedo').v, sinMiedo = plantilla(gestos, '#ffffff').replace('</svg>', '<rect x="964" y="544" width="470" height="530" fill="#fff"/></svg>').replace(/<path d="M480[^>]*>/, '');
let y = await lam('gestos', await foto(sinMiedo)); assert.deepEqual([y.x.recorte.puestas, y.x.recorte.faltan, y.x.recorte.limpio], [7, ['Miedo'], false], y.t.slice(0, 300)); assert.equal(y.x.poses.find((z: any) => z.id === 'gestos-miedo').v, vieja); assert.equal((await punto('gestos-sorpresa', 0.5, 0.3))[3], 255, 'no se vacía por dentro');
const bola = (cx: number, mas = '') => `<svg width="1920" height="1080" style="display:block"><rect width="1920" height="1080" fill="#00b140"/>${[240, 720, 1200, 1680].map((c) => `<rect x="${c - 80}" y="200" width="160" height="700" fill="#c33"/>`).join('')}<rect x="${cx}" y="300" width="260" height="40" fill="#c33"/>${mas}</svg>`;
y = await lam('angulos', await foto(bola(300))); const [fr, tr] = ['angulos-frente', 'angulos-tres'].map((c) => y.x.poses.find((z: any) => z.id === c)); assert.ok(fr.ancho > 380 && fr.ancho < 430 && tr.ancho < 190, `${fr.ancho} ${tr.ancho}`);
y = await lam('angulos', await foto(plantilla(laminaDe('angulos', 'lado'), FONDOS[1][2])), '?casilla=lado'); assert.deepEqual([y.x.recorte.puestas, y.x.poses.find((z: any) => z.id === 'angulos-frente').v], [1, fr.v], 'solo cambia esa');
// Lo que no se puede usar no toca nada.
const cuantas = y.x.poses.length; for (const [b, c, dice] of [[await foto('<div style="width:1920px;height:1080px;background:repeating-linear-gradient(45deg,red 0 90px,blue 90px 180px,white 180px 270px)">'), 'poses', /fondo/], [await foto('<div style="width:1920px;height:1080px;background:#00b140">'), 'poses', /ninguna figura/], [new Uint8Array([1, 2]), 'poses', /abrir/], [png, 'nada', /plantilla no existe/]] as const) assert.match((await lam(c, b)).x.error, dice);
assert.equal((await pedir('GET', `/${id}`)).x.poses.length, cuantas); assert.ok(!fs.readdirSync(carpeta).some((f) => f.startsWith('recorte-')), 'sin restos');
await nav.close();
// El prompt
assert.equal(fondoPara({ ...colores, ropa: '#00b140' }) === 'verde', false);
const nuevo = peticion(laminaDe('angulos'), alDia(nora) as any, { nuevo: true, fondo: 'verde' }), con2 = peticion(laminaDe('gestos'), alDia(nora) as any, { nuevo: false, fondo: 'azul' });
assert.match(nuevo, /Te adjunto una plantilla[\s\S]*Exploradora[\s\S]*La bufanda roja/); assert.match(con2, /La primera es mi personaje[\s\S]*8\. Pensativo[\s\S]*#0a3cff/); assert.doesNotMatch(con2, /Exploradora/);
if (process.env.VER) { fs.writeFileSync(process.env.VER, `${nuevo}\n\n======\n\n${con2}`); }
// La IA recibe las poses que mejor lo enseñan.
cola('{"oficio":"Maga"}', 'BIEN'); await pedir('POST', `/${id}/entender`, {}); await acabar(id); assert.equal(recibido()[0].archivos.filter((f) => f.startsWith('imagen-')).length, 7);
// Las poses van a un vídeo: al doble, con su nombre y sin pisar lo que ya hubiera.
{ const { llevarAlVideo, apodo } = await import('../src/casting/material.js'), v = en('video'); fs.mkdirSync(path.join(v, 'material'), { recursive: true }); fs.writeFileSync(path.join(v, 'material/fuentes.json'), '{"puerto":{"tipo":"foto"}}'); const r = await llevarAlVideo(id, v), q = JSON.parse(fs.readFileSync(path.join(v, 'material/fuentes.json'), 'utf8')), p = (await pedir('GET', `/${id}`)).x.poses[0], k = q[`${r.apodo}/${p.id}`];
  assert.equal(r.poses.length, cuantas); assert.ok(q.puerto); assert.deepEqual([k.w, k.h], [p.ancho * 2, p.alto * 2]); assert.ok(fs.existsSync(path.join(v, 'material', k.archivo))); assert.equal(apodo('Ñandú  Azul!'), 'nandu-azul'); }
assert.equal((await pedir('DELETE', `/${id}/poses/gestos-alegre`)).x.poses.length, cuantas - 1); assert.equal((await pedir('GET', `/${id}/poses/gestos-alegre`)).s, 404);

// ---- En un vídeo: se copian sus rasgos, la IA recibe la ley y, con el guion aprobado, ya no cambian
{ const { prepararPersonajes, encargoPersonajes } = await import('../src/casting/video.js'), { normalizarOpciones } = await import('../src/proyectos/opciones.js'), v = en('vid'); fs.mkdirSync(v);
  const elige = (x: unknown, estilo = {}) => normalizarOpciones({ personajes: x }, estilo).personajes, uno = elige([{ id, nombre: 'Nora', papel: 'jefe', modo: 'x' }, { id }, { id: '../x' }, null])!;
  assert.deepEqual(uno, [{ id, nombre: 'Nora', papel: 'auto', modo: 'adaptar' }]); assert.equal(elige([{ id }], { personajes: false }), undefined); assert.equal(elige([]), undefined);
  const leer = () => JSON.parse(fs.readFileSync(path.join(v, 'personajes.json'), 'utf8')).personajes;
  assert.equal(encargoPersonajes(v, 'guion', 'figura'), ''); assert.deepEqual(await prepararPersonajes(v, uno, 'figura', false), []);
  const q = leer().nora; assert.equal(q.nombre, 'Nora'); assert.ok(q.rasgos.musculo > 0 && q.rasgos.extras.parche === '#222222'); for (const f of q.imagenes) assert.ok(fs.existsSync(path.join(v, f)), f); assert.ok(q.imagenes.length > 5);
  assert.match(encargoPersonajes(v, 'guion', 'figura'), /Ley de los personajes[\s\S]*verbos de acción/); assert.match(encargoPersonajes(v, 'prueba', 'figura'), /PERSONAJES\['nora'\]/); assert.doesNotMatch(encargoPersonajes(v, 'prueba', 'texto'), /PERSONAJES\[/);
  await guardar({ complexion: 'musculosa' }); const antes = JSON.stringify(leer()); await prepararPersonajes(v, uno, 'figura', true); assert.equal(JSON.stringify(leer()), antes, 'con el guion aprobado no cambia'); await prepararPersonajes(v, uno, 'figura', false); assert.notEqual(JSON.stringify(leer()), antes);
  assert.match((await prepararPersonajes(v, [...uno, { ...uno[0], id: 'cs_nadie', nombre: 'Leo' }], 'figura', false)).join(), /Leo/); await prepararPersonajes(v, [], 'figura', false); assert.equal(encargoPersonajes(v, 'guion', 'figura'), ''); }

// ---- Quitar y borrar
assert.equal((await pedir('DELETE', `/${id}/imagenes/${im}`)).x.imagenes.length, 0); assert.deepEqual(fs.readdirSync(carpeta), ['poses']);
assert.equal((await pedir('GET', '')).x.length, 1); assert.equal((await pedir('DELETE', `/${id}`)).s, 200); assert.equal((await pedir('GET', '')).x.length, 0); assert.ok(!fs.existsSync(carpeta));
console.log('Casting: todo bien'); process.exit(0);
