// La puerta de Umbra: se intentan los ataques de verdad contra un servidor en marcha. Uso: npx tsx test/puerta.test.ts
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-puerta-'));
process.env.PLATAFORMA_PROYECTOS = path.join(tmp, 'proyectos');
process.env.PLATAFORMA_DATOS = path.join(tmp, 'datos');
const { serve } = await import('@hono/node-server');
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const motor = await import('../src/proyectos/motor.js');
const ed = await import('../src/proyectos/edicion.js');
const { ESTILOS_DIR } = await import('../src/config.js');

let fallos = 0;
const ok = (n: string, v: unknown, x?: unknown) => { if (!v) fallos++; console.log(`${v ? '✔' : '✘'} ${n}${v || x === undefined ? '' : ` — ${JSON.stringify(x)}`}`); };
const puerto = await new Promise<number>((r) => { const s = serve({ fetch: crearApp().fetch, port: 0, hostname: '127.0.0.1' }, (i) => r(i.port)); s.unref?.(); });
const pedir = (ruta: string, cab: Record<string, string> = {}, metodo = 'GET', cuerpo?: string) => new Promise<{ s: number; h: http.IncomingHttpHeaders; t: string }>((bien, mal) => {
  const q = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers: { host: `localhost:${puerto}`, ...cab } }, (r) => { let t = ''; r.setEncoding('utf8'); r.on('data', (d) => (t += d)); r.on('end', () => bien({ s: r.statusCode!, h: r.headers, t })); });
  q.on('error', mal); q.end(cuerpo);
});
const cuantos = () => (db.prepare('SELECT count(*) n FROM proyectos').get() as { n: number }).n;

// ---- otra web
ok('Umbra se atiende a sí misma (localhost y 127.0.0.1)', (await pedir('/api/salud')).s === 200 && (await pedir('/api/salud', { host: `127.0.0.1:${puerto}` })).s === 200);
for (const r of ['/api/herramientas', '/api/proyectos', '/api/publisher/canales', '/']) ok(`una web que se hace pasar por Umbra no lee ${r}`, (await pedir(r, { host: `malo.example:${puerto}` })).s === 403);
ok('ni con un nombre parecido', (await pedir('/api/salud', { host: `localhost.malo.example:${puerto}` })).s === 403);
const cuerpo = JSON.stringify({ estilo: 'acuarela', origen: 'Una idea ajena' }), texto = { 'content-type': 'text/plain' };
ok('otra web no crea proyectos', (await pedir('/api/proyectos', { ...texto, origin: 'https://malo.example', 'sec-fetch-site': 'cross-site' }, 'POST', cuerpo)).s === 403 && (await pedir('/api/proyectos', { ...texto, origin: 'null' }, 'POST', cuerpo)).s === 403 && cuantos() === 0);
ok('ni para las descargas de sonidos', (await pedir('/api/sonidos/cancelar', { origin: 'https://malo.example' }, 'POST')).s === 403);
ok('ni usa voces con una imagen o un audio', (await pedir('/api/voces/x/muestra?frase=hola', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' })).s === 403);
ok('ni abre un archivo con un enlace', (await pedir('/api/herramientas', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' })).s === 403);
for (const r of ['/api/publisher/vuelta', '/api/tendencias/fuentes/vuelta']) ok(`Google y los demás sí pueden volver a ${r}`, (await pedir(r, { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' })).s !== 403);
ok('la página de Umbra se abre desde un enlace de fuera', (await pedir('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' })).s !== 403);
ok('la propia interfaz y los programas de los estilos pasan', (await pedir('/api/estilos', { origin: `http://localhost:${puerto}`, 'sec-fetch-site': 'same-origin' })).s === 200 && (await pedir('/api/estilos')).s === 200);
const h = (await pedir('/api/salud')).h;
ok('cabeceras de protección', /script-src 'self'/.test(String(h['content-security-policy'])) && h['x-content-type-options'] === 'nosniff');

// ---- carpetas de red
for (const o of ['\\\\malo.example\\x\\v.mp4', '//malo.example/x/v.mp4', '\\\\?\\UNC\\malo.example\\x\\v.mp4']) {
  const t0 = Date.now(), r = await pedir('/api/proyectos', { 'content-type': 'application/json' }, 'POST', JSON.stringify({ estilo: '100vs100', origen: o }));
  ok(`no abre ${o}`, r.s === 400 && /red/.test(r.t) && Date.now() - t0 < 1000 && cuantos() === 0, r);
}

// ---- lo que pudo escribir la IA en un proyecto
const carpeta = path.join(tmp, 'proyectos/p1');
db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, fase_actual, estado, creado, opciones) VALUES ('p1', 'P', 'acuarela', 'x', 'idea', ?, 'prueba', 'esperando', '2026-12-30', '{}')").run(carpeta);
const t = motor.rutas(motor.proyecto('p1')!).trabajo, escribe = (r: string, x: string) => { fs.mkdirSync(path.dirname(path.join(t, r)), { recursive: true }); fs.writeFileSync(path.join(t, r), x); };
const malo = '<script>fetch("/api/proyectos")</script>';
escribe('malo.html', malo); escribe('malo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
const de = (f: string) => `/api/proyectos/p1/archivo?ruta=${encodeURIComponent(f)}`;
for (const f of ['malo.html', 'malo.svg']) { const r = await pedir(de(f)); ok(`${f} se abre sin ejecutar nada`, r.s === 200 && String(r.h['content-security-policy']).startsWith('sandbox;'), r); }
escribe('motor/web/capa.js', 'alert(1)'); escribe('motor/web/otro.js', 'alert(1)'); escribe('motor/web/estilo.css', 'p{color:red}');
const web = '/api/proyectos/p1/edicion/web/';
ok('la vista previa usa el código de Umbra, no el del proyecto', (await pedir(web + 'capa.js')).t === fs.readFileSync(path.join(ESTILOS_DIR, '_comun/biblioteca/web/capa.js'), 'utf8') && (await pedir(web + 'editor.js')).s === 200 && (await pedir(web + 'otro.js')).s === 404 && (await pedir(web + 'estilo.css')).s === 200);
escribe('bien.mp3', 'x');
escribe('motor/catalogo.json', JSON.stringify([['a', 'malo.html'], ['b', '\\\\malo.example\\x\\a.mp3'], ['c', 'bien.mp3'], ['d', 7]].map(([id, ruta]) => ({ id, ruta, titulo: id, dura: 1, tipo: 'efecto', grupo: '' }))));
const son = async (id: string) => (await pedir(`/api/proyectos/p1/edicion/sonido?id=${id}`)).s;
ok('del catálogo de sonidos solo salen sonidos de este PC', (await son('a')) === 404 && (await son('b')) === 404 && (await son('d')) === 404 && (await son('c')) === 200);
escribe('edicion/notas.json', JSON.stringify([{ id: '../../../../cuenta', formato: 'horizontal' }, null, { id: '0123abcd', formato: 'horizontal', desde: 0, hasta: 1, texto: 'x', estado: 'pendiente' }]));
ok('una nota con un nombre trampa se descarta', JSON.stringify(ed.leer('p1').notas.map((n) => n.id)) === '["0123abcd"]');

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
