// Subida de Publisher contra un YouTube simulado: npx tsx test/subida.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { APP_FALSA, googleFalso } from './google-falso.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'subida-'));
const { g, cerrar } = await googleFalso();
for (const d of ['estilos/prueba/skill', 'estilos/prueba/plantilla', 'estilos/prueba/fases', 'proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'estilos/prueba/fases/a.md'), 'x');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/estilo.json'), JSON.stringify({ id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', entrada: 'idea',
  fases: { entrega: { titulo: 'Entrega', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', entregables: ['out/Entrega_Final.zip', { ruta: 'out/video.mp4', si: 'horizontal' }, { ruta: 'out/short.mp4', si: 'vertical' }] } } }));
fs.writeFileSync(path.join(tmp, 'datos/youtube-app.json'), APP_FALSA);
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), UMBRA_GOOGLE: g.url });
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const { leerTextos, material } = await import('../src/publisher/material.js');
const { iniciarSubidas, mananaEnGoogle, largoEtiquetas } = await import('../src/publisher/subida.js');
const { borrarProyecto } = await import('../src/proyectos/borrado.js');
const app = crearApp();
const pedir = async (r: string, init?: RequestInit) => { const x = await app.request(`/api/publisher/${r}`, init); return { codigo: x.status, d: await x.json().catch(() => null) as any }; };
const json = (cuerpo: unknown, method = 'POST') => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
const conectar = async () => { const v = new URL((await fetch((await app.request('/api/publisher/conectar')).headers.get('location')!, { redirect: 'manual' })).headers.get('location')!); await app.request(v.pathname + v.search); };
const una = async (id: string) => (await pedir('publicaciones')).d.publicaciones.find((x: any) => x.id === id);
const hasta = async (id: string, f: (x: any) => boolean) => { let x: any; for (let i = 0; i < 400; i++) { x = await una(id); if (f(x)) return x; await new Promise((r) => setTimeout(r, 25)); } throw new Error(`No llegó: ${JSON.stringify(x)}`); };

/** Un proyecto terminado: vídeo real corto (con relleno, para que vaya en tres trozos) y su ZIP hecho como los motores, con Python. */
let n = 0;
const ff = (tam: string, f: string) => { const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc2=size=${tam}:rate=10:duration=2`, '-pix_fmt', 'yuv420p', f]); assert.equal(r.status, 0, String(r.stderr)); };
const base = { largo: path.join(tmp, 'l.mp4'), short: path.join(tmp, 's.mp4') };
ff('320x180', base.largo); ff('180x320', base.short);
fs.appendFileSync(base.largo, Buffer.alloc(20_000_000, 7));
const ZIP = { '02_Espanol/video.srt': '1\n00:00:00,000 --> 00:00:01,000\nHola, niño\n', '02_Espanol/short.srt': '1\n00:00:00,000 --> 00:00:01,000\nCorto\n', '01_Ingles/video.srt': '1\n00:00:00,000 --> 00:00:01,000\nHi\n',
  '02_Espanol/metadatos.txt': 'TÍTULO\nMi título\n\nDESCRIPCIÓN\nUna descripción\n\n#a #b\n\n"Morning" Kevin MacLeod\n\nETIQUETAS\nuno, dos palabras\n', '01_Ingles/metadatos.txt': `TÍTULO\n${'Long '.repeat(30)}\n\nDESCRIPCIÓN\nIn <English>\n\nETIQUETAS\none\n` };
const py = process.platform === 'win32' ? 'python' : 'python3';
const zipear = (f: string, xs: Record<string, string>) => { const r = spawnSync(py, ['-c', 'import sys,json,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED)\nfor k,v in json.loads(sys.stdin.buffer.read()).items(): z.writestr(k,v)\nz.close()', f], { input: JSON.stringify(xs) }); assert.equal(r.status, 0, String(r.stderr)); };
function proyecto(zip: Record<string, string> = ZIP) {
  const id = `p${++n}`, c = path.join(tmp, 'proyectos', id), out = path.join(c, 'trabajo/out');
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(base.largo, path.join(out, 'video.mp4')); fs.copyFileSync(base.short, path.join(out, 'short.mp4'));
  zipear(path.join(out, 'Entrega_Final.zip'), zip);
  db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, estado, creado, opciones) VALUES (?, ?, 'prueba', 'x', 'idea', ?, 'terminado', ?, ?)")
    .run(id, `Proyecto ${n}`, c, new Date().toISOString(), JSON.stringify({ idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: true, extras: { en: { subtitulos: true, metadatos: true } } }));
  db.prepare("INSERT INTO fases (proyecto_id, nombre, orden, estado) VALUES (?, 'entrega', 1, 'hecha')").run(id);
  return id;
}
const datos = (p: string, x = {}) => ({ proyecto: p, formato: 'largo', canal: 'UC1', titulo: 'Mi título', descripcion: 'Una descripción', etiquetas: ['uno', 'dos palabras'], miniatura: 'f2', ninos: false, sintetico: true, derechos: true, ...x });
const subir = async (x: any) => { const r = await pedir('publicaciones', json(x)); assert.equal(r.codigo, 200, JSON.stringify(r.d)); return r.d.id as string; };

// ---- Los tres formatos de metadatos
assert.deepEqual(leerTextos('=== TITLE / TÍTULO ===\nA contra B\n\n=== ALTERNATIVE TITLES (A/B TEST) ===\nOtro\n\n=== DESCRIPTION / DESCRIPCIÓN ===\nGancho\n\nFin\n\n=== TAGS (25, por relevancia) ===\nx, y z\n\n=== AUDIO ===\nVoz: x\n'), { titulo: 'A contra B', descripcion: 'Gancho\n\nFin', etiquetas: ['x', 'y z'] });
for (const cab of ['# Título\nLluvia\n', '# Lluvia\n', '## Título\nLluvia\n']) assert.deepEqual(leerTextos(`${cab}\n## Descripción\nPara dormir\n\n## Etiquetas\nlluvia, dormir\n\n## Créditos (Freesound)\n- «a» de b\n`), { titulo: 'Lluvia', descripcion: 'Para dormir\n\nCréditos (Freesound)\n- «a» de b', etiquetas: ['lluvia', 'dormir'] }, cab);
const viejo = await material(proyecto({ '01_MASTER_VIDEO/subtitulos_master.srt': 'm', '02_IDIOMAS/02_Espanol/subtitulos_es.srt': 'largo es', '02_IDIOMAS/01_Ingles/subtitulos_short_en.srt': 'short en', '03_SHORTS/subtitulos_short_es.srt': 'short es',
  '02_IDIOMAS/02_Espanol/metadatos_es.txt': '=== TITLE / TÍTULO ===\nLargo\n\n=== DESCRIPTION / DESCRIPCIÓN ===\nD\n\n=== TAGS (25, por relevancia) ===\nx\n', '03_SHORTS/metadatos_shorts.txt': 'METADATOS DE SHORTS\n\n===== ES · 02_Espanol =====\nTítulo: Corto\nDescripción:\nDC\n\n#s\nComentario fijado: p\n\n===== EN · 01_Ingles =====\nTítulo: Tiny\nDescripción:\nDE\n\n#s\nComentario fijado: p\n' }), 'short');
assert.equal(viejo.vertical, true);
assert.deepEqual(viejo.idiomas, [{ codigo: 'es', nombre: 'Español', textos: { titulo: 'Corto', descripcion: 'DC\n\n#s', etiquetas: ['x'] }, srt: 'short es' }, { codigo: 'en', nombre: 'Inglés', textos: { titulo: 'Tiny', descripcion: 'DE\n\n#s', etiquetas: [] }, srt: 'short en' }]);

// ---- Lo que se rechaza antes de subir nada
await conectar();
const p1 = proyecto();
const mat = (await pedir(`material/${p1}/largo`)).d;
assert.deepEqual([mat.miniaturas, mat.idiomas.map((i: any) => [i.codigo, i.srt])], [['f1', 'f2', 'f3'], [['es', true], ['en', true]]]);
assert.match(mat.idiomas[0].textos.descripcion, /Kevin MacLeod/, 'los créditos de música van en la descripción');
for (const [x, m] of [[{ derechos: false }, /derechos/], [{ ninos: null }, /preguntas/], [{ titulo: 'x'.repeat(101) }, /100/], [{ titulo: 'a<b' }, /signos/], [{ etiquetas: ['x'.repeat(501)] }, /500/], [{ canal: 'UC9' }, /canal/], [{ miniatura: 'f9' }, /miniatura/], [{ proyecto: 'nada' }, /terminado/]] as const) {
  const r = await pedir('publicaciones', json(datos(p1, x)));
  assert.equal(r.codigo, 400); assert.match(r.d.error, m);
}
assert.equal(largoEtiquetas(['uno', 'dos palabras']), 3 + 1 + 14);
assert.equal((await app.request(`/api/publisher/material/${p1}/largo/miniatura/..%2f..%2fx`)).status, 404);
assert.equal((await pedir(`material/${p1}/largo/miniatura`, { method: 'PUT', headers: { 'content-length': '5' }, body: 'hola!' })).codigo, 400);

// ---- Subida normal: por trozos, en privado, con todo; pulsar dos veces no duplica
const [a, b] = await Promise.all([pedir('publicaciones', json(datos(p1))), pedir('publicaciones', json(datos(p1)))]);
assert.deepEqual([a.codigo, b.codigo].sort(), [200, 400]);
const id1 = (a.d.id ?? b.d.id) as string;
const s1 = await hasta(id1, (x) => x.estado === 'lista');
const v1 = g.videos[0];
assert.ok(v1.bytes.equals(fs.readFileSync(base.largo)), 'el vídeo llega entero');
assert.equal(g.trozos.length, 3);
assert.equal(v1.partes, 'snippet,status,localizations');
assert.deepEqual(v1.cuerpo.status, { privacyStatus: 'private', selfDeclaredMadeForKids: false, containsSyntheticMedia: true });
assert.deepEqual([v1.cuerpo.snippet.title, v1.cuerpo.snippet.tags, v1.cuerpo.snippet.defaultLanguage], ['Mi título', ['uno', 'dos palabras'], 'es']);
assert.ok([...v1.cuerpo.localizations.en.title].length <= 100); assert.equal(v1.cuerpo.localizations.en.description, 'In English');
assert.deepEqual(v1.subtitulos, { es: ZIP['02_Espanol/video.srt'], en: ZIP['01_Ingles/video.srt'] });
assert.deepEqual([...v1.miniatura!.subarray(0, 2)], [0xff, 0xd8]);
assert.deepEqual([s1.video, s1.avisos, s1.subtitulos], ['v1', [], { hechos: 2, total: 2 }]);

// ---- Short: su vídeo y sus subtítulos; la miniatura espera a que YouTube termine
let listo = false;
const ya = g.procesado;
g.procesado = (v) => (listo ? ya(v) : { status: { uploadStatus: 'uploaded' }, processingDetails: { processingStatus: 'processing' } });
const id2 = await subir(datos(p1, { formato: 'short' }));
await hasta(id2, () => (g.videos[1]?.consultas ?? 0) > 2);
assert.equal(g.videos[1].miniatura, null); assert.equal((await una(id2)).estado, 'procesando');
listo = true;
await hasta(id2, (x) => x.estado === 'lista');
assert.ok(g.videos[1].bytes.equals(fs.readFileSync(base.short))); assert.ok(g.videos[1].miniatura);
assert.deepEqual(g.videos[1].subtitulos, { es: ZIP['02_Espanol/short.srt'] });
g.procesado = ya;

// ---- Cortes: se corta un trozo, YouTube falla y se pierde la última respuesta. Sigue donde iba y hay un solo vídeo
const fallos: Record<string, any> = { 'bytes 8388608-': 'cortar', 'bytes 0-': [503, 'backendError'], 'bytes 16777216-': 'cortar-despues' };
g.trozos.length = 0;
g.fallo = (_r, m, rango) => { const k = m === 'PUT' && Object.keys(fallos).find((x) => rango.startsWith(x)); if (!k) return null; const x = fallos[k]; delete fallos[k]; return x; };
await hasta(await subir(datos(proyecto())), (x) => x.estado === 'lista');
assert.equal(Object.keys(fallos).length, 0); assert.equal(g.videos.length, 3); assert.ok(g.videos[2].bytes.equals(v1.bytes));
assert.equal(g.trozos.filter((x) => x.startsWith('bytes 0-')).length, 1, 'no vuelve a empezar');

// ---- La sesión caduca a mitad: empieza otra. Si caduca justo tras el último trozo, pregunta en vez de duplicar
let borrada = false;
g.fallo = (_r, m, rango) => { if (m === 'PUT' && rango.startsWith('bytes 8388608-') && !borrada) { borrada = true; g.sesiones.clear(); return 'cortar'; } return null; };
await hasta(await subir(datos(proyecto())), (x) => x.estado === 'lista');
assert.equal(g.videos.length, 4);
borrada = false;
g.fallo = (_r, m, rango) => { if (m === 'PUT' && rango.startsWith('bytes 16777216-') && !borrada) { borrada = true; setTimeout(() => g.sesiones.clear(), 0); return 'cortar-despues'; } return null; };
const id5 = await subir(datos(proyecto()));
assert.match((await hasta(id5, (x) => x.estado === 'error')).mensaje, /Studio/); assert.equal(g.videos.length, 5);
g.fallo = () => null;

// ---- Umbra se cierra a medias y se abre: continúa con la misma sesión
g.fallo = (_r, m, rango) => (m === 'PUT' && !rango.startsWith('bytes 0-') ? 'cortar' : null);
const id6 = await subir(datos(proyecto()));
await hasta(id6, (x) => x.progreso > 0 && x.mensaje);
const guardada = db.prepare('SELECT sesion FROM publicaciones WHERE id = ?').get(id6) as { sesion: string };
assert.ok(!guardada.sesion.includes('upload_id'), 'la dirección de la subida se guarda cifrada');
g.fallo = () => null;
db.prepare('UPDATE publicaciones SET hasta = NULL WHERE id = ?').run(id6);
g.trozos.length = 0; iniciarSubidas();
await hasta(id6, (x) => x.estado === 'lista');
assert.ok(!g.trozos.some((x) => x.startsWith('bytes 0-')));

// ---- Límite diario en los subtítulos: espera a mañana; luego sigue sin repetir. La miniatura rechazada queda como aviso y se reintenta
let quedan = 1;
g.fallo = (r) => (r.endsWith('/captions') && quedan-- <= 0 ? [403, 'quotaExceeded'] : r.endsWith('/set') ? [403, 'forbidden'] : null);
const id7 = await subir(datos(proyecto()));
const s7 = await hasta(id7, (x) => /mañana/.test(x.mensaje ?? ''));
assert.equal(s7.estado, 'procesando'); assert.equal(s7.subtitulos.hechos, 1); assert.match(s7.avisos[0], /teléfono/);
g.fallo = (r) => (r.endsWith('/set') ? [403, 'forbidden'] : null);
const antes = g.subtitulosPedidos;
db.prepare('UPDATE publicaciones SET hasta = NULL WHERE id = ?').run(id7); iniciarSubidas();
assert.equal((await hasta(id7, (x) => x.estado === 'lista')).incompleta, true);
assert.equal(g.subtitulosPedidos, antes + 1);
g.fallo = () => null;
await pedir(`publicaciones/${id7}/reintentar`, { method: 'POST' });
const s7b = await hasta(id7, (x) => x.estado === 'lista' && !x.incompleta);
assert.deepEqual(s7b.avisos, []); assert.equal(g.subtitulosPedidos, antes + 1); assert.ok(g.videos.at(-1)!.miniatura);
assert.equal(new Date(mananaEnGoogle(Date.parse('2026-12-26T20:00:00Z'))).toISOString(), '2026-12-27T08:05:00.000Z');

// ---- El subtítulo llegó, pero se perdió la respuesta: no es un error
let perdido = false;
g.fallo = (r) => (r.endsWith('/captions') && !perdido ? (perdido = true, 'cortar-despues') : null);
assert.deepEqual((await hasta(await subir(datos(proyecto())), (x) => x.estado === 'lista')).subtitulos, { hechos: 2, total: 2 });
g.fallo = () => null;

// ---- YouTube lo rechaza; el vídeo cambia en el disco
g.procesado = () => ({ status: { uploadStatus: 'rejected', rejectionReason: 'duplicate' } });
assert.match((await hasta(await subir(datos(proyecto())), (x) => x.estado === 'error')).mensaje, /repetido/);
g.procesado = ya;
g.fallo = (_r, m) => (m === 'PUT' ? 'cortar' : null);
const p9 = proyecto(), id9 = await subir(datos(p9));
await hasta(id9, (x) => x.mensaje);
await assert.rejects(borrarProyecto(p9), /subiendo a YouTube/);
fs.appendFileSync(path.join(tmp, 'proyectos', p9, 'trabajo/out/video.mp4'), 'x');
assert.match((await hasta(id9, (x) => x.estado === 'error')).mensaje, /cambió/);

// ---- Cancelar corta la subida y permite publicar otra vez; desconectar el canal olvida sus subidas
const hechos = g.videos.length;
const p10 = proyecto(), id10 = await subir(datos(p10));
await hasta(id10, (x) => x.mensaje);
assert.equal((await pedir(`publicaciones/${id10}`, { method: 'DELETE' })).codigo, 200);
g.fallo = () => null;
await new Promise((r) => setTimeout(r, 300));
assert.equal(g.videos.length, hechos); assert.equal(await una(id10), undefined);
assert.equal((await pedir('publicaciones')).d.listos.find((x: any) => x.proyecto === p10 && x.formato === 'largo').canales.length, 0);
await hasta(await subir(datos(p10)), (x) => x.estado === 'lista');
await borrarProyecto(p10);
assert.equal(fs.readdirSync(path.join(tmp, 'datos/publisher/miniaturas')).some((x) => x.startsWith(`${p10}-`)), false);
await pedir('canales/UC1', { method: 'DELETE' });
assert.equal((await pedir('publicaciones')).d.publicaciones.length, 0);
assert.deepEqual(fs.readdirSync(path.join(tmp, 'datos/publisher')), ['miniaturas']);
assert.ok(g.videos.every((v) => v.cuerpo.status.privacyStatus === 'private'));

cerrar();
if (process.platform === 'darwin') spawnSync('security', ['delete-generic-password', '-s', 'Umbra Studio Publisher', '-a', fs.readFileSync(path.join(tmp, 'datos/publisher.llave'), 'utf8')]);
db.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log('subida: ok');
process.exit(0);
