// Un error ofrece soluciones hasta resolverlo: Umbra insiste sola, recuerda lo probado y sigue con otra voz sin usar la IA:
// npx tsx test/soluciones.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soluciones-')), est = path.join(tmp, 'estilos/prueba');
for (const d of ['skill', 'plantilla', 'fases', 'scripts']) fs.mkdirSync(path.join(est, d), { recursive: true });
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Nada');
// Falla como diga «modo.txt»; «cuenta.txt» lleva la cuenta de las veces que se ejecuta.
fs.writeFileSync(path.join(est, 'scripts/uno.mjs'), "import fs from 'node:fs'; fs.appendFileSync('uno.txt', 'x');");
fs.writeFileSync(path.join(est, 'scripts/voz.mjs'), `import fs from 'node:fs';
fs.appendFileSync('cuenta.txt', 'x');
const o = JSON.parse(fs.readFileSync('umbra_opciones.json', 'utf8')), modo = fs.existsSync('modo.txt') ? fs.readFileSync('modo.txt', 'utf8') : 'voz', n = fs.readFileSync('cuenta.txt', 'utf8').length;
const mal = (t) => { console.error(t); process.exit(1); };
if (modo === 'voz' && !/Svetlana/.test(o.voz)) mal('Traceback (most recent call last):\\n  File "nucleo.py", line 115, in _tts\\nRuntimeError: No se pudo generar la voz ' + o.voz + ': The service closed the connection before sending any audio');
if (modo === 'insistida') mal('ERROR: VOZ_NO_RESPONDE ' + o.voz + ': 24 intentos. Frases por decir: 9. Último aviso del servicio: x');
if (modo === 'pasajero' && n < 2) mal('Error: getaddrinfo ENOTFOUND speech.platform.bing.com');
if (modo === 'doblaje') { const v = o.idiomas.en.voz; if (/Guy/.test(v)) mal('[en] doblando vídeo completo…\\nERROR: VOZ_NO_RESPONDE ' + v + ': 10 intentos con una frase del doblaje.'); }
if (modo === 'raro') mal('kaput ' + Date.now());
fs.writeFileSync('voz.txt', o.voz);`);
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({ id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', fases: {
  prueba: { titulo: 'Prueba', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', local: ['node {estilo}/scripts/uno.mjs', 'node {estilo}/scripts/voz.mjs'], entregables: ['voz.txt'] } } }));
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), PLATAFORMA_ESPERAS: '60,60' });
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const { diagnosticar, reconocer } = await import('../src/errores.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => (await app.fetch(new Request(`http://localhost${ruta}`, init))).json() as Promise<any>;
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean, x?: unknown) => { console.log(c ? '✔' : '✘', n, c || x === undefined ? '' : JSON.stringify(x)); if (!c) fallos++; };
const fase = (d: any) => d.fases.find((f: any) => f.nombre === 'prueba');
async function parada(id: string) {
  for (const t = Date.now(); Date.now() - t < 40000;) {
    const d = await pedir(`/api/proyectos/${id}`);
    if (!d.trabajando && !['pendiente', 'en_curso'].includes(fase(d).estado)) return { d, f: fase(d), x: fase(d).fallo, t: path.join(d.proyecto.carpeta, 'trabajo') };
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('tiempo agotado');
}
const turnos = (d: any) => d.eventos.filter((e: any) => e.tipo === 'resultado').length, leer = (t: string, f: string) => (fs.existsSync(path.join(t, f)) ? fs.readFileSync(path.join(t, f), 'utf8') : '');
const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', video]);
const crear = async (opciones: object) => (await post('/api/proyectos', { estilo: 'prueba', origen: video, opciones })).id as string;

// ---- La voz del hermano: Dmitry falla siempre
const ru = { idioma: 'ru', voz: 'ru-RU-DmitryNeural', horizontal: true };
const id = await crear(ru);
let r = await parada(id);
ok('Umbra lo repite sola dos veces antes de dar el error', leer(r.t, 'cuenta.txt') === 'xxx', leer(r.t, 'cuenta.txt'));
ok('el aviso dice qué voz es, sin traza', r.x?.titulo === 'La voz «Dmitry» no responde' && !/Traceback/.test(r.x.explica), r.x);
ok('la traza queda en el detalle, sin «Pulsa…»', /Traceback/.test(r.x.detalle) && !/Pulsa/.test(r.x.detalle));
ok('dice lo que ya probó sola', r.x.hechos.some((h: any) => /por su cuenta/.test(h.texto) && h.veces === 2), r.x.hechos);
ok('lo primero es otra voz, y la rusa va delante', r.x.soluciones[0].que === 'voz' && r.x.voz.otras[0].id === 'ru-RU-SvetlanaNeural' && r.x.voz.otras.length === 3, r.x.voz);
ok('no propone la que falla', !r.x.voz.otras.some((v: any) => /Dmitry/.test(v.id)));
ok('solo la IA avisa de que gasta', r.x.soluciones.filter((s: any) => s.gasta).map((s: any) => s.que).join() === 'ia', r.x.soluciones);
await post(`/api/proyectos/${id}/solucion`, { que: 'reintentar' });
r = await parada(id);
ok('si reintentar no sirve, pasa al final y queda apuntado', r.x.soluciones.at(-1).que === 'reintentar' && r.x.soluciones.at(-1).hecha === 1 && r.x.soluciones[0].que === 'voz', r.x.soluciones);
ok('rechaza una voz que no habla el idioma', !!(await post(`/api/proyectos/${id}/solucion`, { que: 'voz', voz: 'es-MX-JorgeNeural' })).error);
ok('rechaza la misma voz', !!(await post(`/api/proyectos/${id}/solucion`, { que: 'voz', voz: 'ru-RU-DmitryNeural' })).error);
ok('rechaza lo que no se ofrece', !!(await post(`/api/proyectos/${id}/solucion`, { que: 'dora' })).error);
await post(`/api/proyectos/${id}/solucion`, { que: 'voz', voz: 'en-US-AndrewMultilingualNeural' });
r = await parada(id);
ok('si la otra también falla, no vuelve a ofrecer ninguna de las dos', r.x?.titulo === 'La voz «Andrew» no responde' && !r.x.voz.otras.some((v: any) => /Dmitry|AndrewMulti/.test(v.id)), r.x?.voz);
const antes = turnos(r.d);
await post(`/api/proyectos/${id}/solucion`, { que: 'voz', voz: 'ru-RU-SvetlanaNeural' });
r = await parada(id);
ok('con Svetlana el vídeo sigue', r.f.estado === 'esperando' && leer(r.t, 'voz.txt') === 'ru-RU-SvetlanaNeural' && r.d.opciones.voz === 'ru-RU-SvetlanaNeural', r.f.mensaje);
ok('sin gastar la IA ni repetir el primer paso', turnos(r.d) === antes && leer(r.t, 'uno.txt') === 'x', [antes, turnos(r.d), leer(r.t, 'uno.txt')]);
ok('resuelto: ya no hay error que enseñar', r.x === null);

// ---- Otros fallos, en el mismo proyecto
const con = async (modo: string) => { fs.writeFileSync(path.join(r.t, 'modo.txt'), modo); fs.rmSync(path.join(r.t, 'cuenta.txt'), { force: true }); await post(`/api/proyectos/${id}/repetir`); return (r = await parada(id)); };
await con('pasajero');
ok('un corte de internet se arregla solo', r.f.estado === 'esperando' && leer(r.t, 'cuenta.txt') === 'xx', r.f.mensaje);
await con('insistida');
ok('si la voz ya insistió, no se repite el paso', leer(r.t, 'cuenta.txt') === 'x' && r.x.hechos.some((h: any) => /insistido/.test(h.texto) && h.veces === 24), r.x.hechos);
await con('raro');
ok('un error desconocido también lleva soluciones', r.x.clase === 'otro' && ['reintentar', 'repetir', 'ia'].every((q) => r.x.soluciones.some((s: any) => s.que === q)), r.x);
ok('sin enseñar la orden interna fuera del detalle', !/node /.test(r.x.explica) && /kaput/.test(r.x.detalle), r.x);
ok('y no hereda lo probado con otro fallo', r.x.hechos.length === 0, r.x.hechos);
for (const que of ['reintentar', 'repetir', 'ia']) { await post(`/api/proyectos/${id}/solucion`, { que }); r = await parada(id); }
ok('recuerda las tres aunque cambie un número del error', r.x.soluciones.every((s: any) => s.hecha === 1), r.x.soluciones);
ok('la IA recibe el error y lo que ya se probó', r.d.eventos.some((e: any) => /kaput/.test(JSON.stringify(e.datos))) && r.x.hechos.length === 3);

// ---- La voz del doblaje no es la del narrador
const id2 = await crear({ idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, extras: { en: { horizontal: true } } });
r = await parada(id2);
fs.writeFileSync(path.join(r.t, 'modo.txt'), 'doblaje');
fs.mkdirSync(path.join(r.t, 'localization'), { recursive: true });
fs.writeFileSync(path.join(r.t, 'localization/en.json'), JSON.stringify({ voice: 'en-US-GuyNeural', lines: ['a'] }));
await post(`/api/proyectos/${id2}/solucion`, { que: 'reintentar' });
r = await parada(id2);
ok('reconoce la voz del doblaje', r.x?.voz?.doblaje === true && r.x.voz.codigo === 'en' && r.x.voz.nombre === 'Guy', r.x?.voz);
await post(`/api/proyectos/${id2}/solucion`, { que: 'voz', voz: 'en-US-AndrewNeural' });
r = await parada(id2);
const loc = JSON.parse(leer(r.t, 'localization/en.json'));
ok('cambia solo la del doblaje', r.f.estado === 'esperando' && r.d.opciones.voz === 'es-MX-JorgeNeural' && r.d.opciones.voces?.en === 'en-US-AndrewNeural' && loc.voice === 'en-US-AndrewNeural' && loc.lines.length === 1, [r.f.mensaje, r.d.opciones, loc]);

// ---- El catálogo
const casos: [string, string][] = [
  ['OSError: [Errno 28] No space left on device', 'disco'], ["ModuleNotFoundError: No module named 'edge_tts'", 'programa'], ["Error: Cannot find module 'remotion'", 'librerias'],
  ['npm error Lifecycle script `prueba` failed with error:\nnpm error code 1\nTypeError: x is not a function', 'codigo'], ['PermissionError: [WinError 32] El proceso no tiene acceso', 'ocupado'],
  ["FileNotFoundError: [Errno 2] No such file or directory: 'metadatos.json'", 'pieza'], ['ERROR: guion.json: falta «titulo»', 'contenido'], ['Claude no puede seguir ahora (límite de uso o servidores saturados).', 'limite'],
  ['La plataforma no responde: está cerrada. Ábrela', 'cerrada'], ['Hay que volver a conectar «Mi canal»', 'permiso'], ['Hace falta una IA conectada para analizar un vídeo, o la tuya no ha contestado. Mírala en Ajustes', 'ia'],
];
for (const [t, c] of casos) ok(`reconoce ${c}`, diagnosticar(t).clase === c, diagnosticar(t).clase);
for (const t of ['Escribe qué quieres cambiar', 'Ponle un título al libro', 'El horario no es válido', 'Falta el título', 'Ese canal no está conectado', 'Usa una imagen JPG, PNG o WebP']) ok(`«${t}» sigue siendo un aviso corto`, reconocer(t) === null, reconocer(t)?.clase);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo OK');
process.exit(fallos ? 1 : 0);
