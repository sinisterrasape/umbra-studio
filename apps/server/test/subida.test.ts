// Subida de Publisher contra un YouTube simulado: npx tsx test/subida.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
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
const { iniciarSubidas, mananaEnGoogle, largoEtiquetas, sincronizar, carpetaAudios } = await import('../src/publisher/subida.js');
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
const datos = (p: string, x = {}) => ({ proyecto: p, formato: 'largo', canal: 'UC1', titulo: 'Mi título', descripcion: 'Una descripción', etiquetas: ['uno', 'dos palabras'], miniatura: 'f2', ninos: false, sintetico: true, derechos: true, modo: 'privado', ...x });
const subir = async (x: any) => { const r = await pedir('publicaciones', json(x)); assert.equal(r.codigo, 200, JSON.stringify(r.d)); return r.d.ids[0] as string; };

// ---- Los tres formatos de metadatos
assert.deepEqual(leerTextos('=== TITLE / TÍTULO ===\nA contra B\n\n=== ALTERNATIVE TITLES (A/B TEST) ===\nOtro\n\n=== DESCRIPTION / DESCRIPCIÓN ===\nGancho\n\nFin\n\n=== TAGS (25, por relevancia) ===\nx, y z\n\n=== AUDIO ===\nVoz: x\n'), { titulo: 'A contra B', descripcion: 'Gancho\n\nFin', etiquetas: ['x', 'y z'] });
for (const cab of ['# Título\nLluvia\n', '# Lluvia\n', '## Título\nLluvia\n']) assert.deepEqual(leerTextos(`${cab}\n## Descripción\nPara dormir\n\n## Etiquetas\nlluvia, dormir\n\n## Créditos (Freesound)\n- «a» de b\n`), { titulo: 'Lluvia', descripcion: 'Para dormir\n\nCréditos (Freesound)\n- «a» de b', etiquetas: ['lluvia', 'dormir'] }, cab);
const viejo = await material(proyecto({ '01_MASTER_VIDEO/subtitulos_master.srt': 'm', '02_IDIOMAS/02_Espanol/subtitulos_es.srt': 'largo es', '02_IDIOMAS/01_Ingles/subtitulos_short_en.srt': 'short en', '03_SHORTS/subtitulos_short_es.srt': 'short es',
  '02_IDIOMAS/02_Espanol/metadatos_es.txt': '=== TITLE / TÍTULO ===\nLargo\n\n=== DESCRIPTION / DESCRIPCIÓN ===\nD\n\n=== TAGS (25, por relevancia) ===\nx\n', '03_SHORTS/metadatos_shorts.txt': 'METADATOS DE SHORTS\n\n===== ES · 02_Espanol =====\nTítulo: Corto\nDescripción:\nDC\n\n#s\nComentario fijado: p\n\n===== EN · 01_Ingles =====\nTítulo: Tiny\nDescripción:\nDE\n\n#s\nComentario fijado: p\n' }), 'short');
assert.equal(viejo.vertical, true);
assert.deepEqual(viejo.idiomas, [{ codigo: 'es', nombre: 'Español', textos: { titulo: 'Corto', descripcion: 'DC\n\n#s', etiquetas: ['x'] }, srt: 'short es', audio: null, video: null }, { codigo: 'en', nombre: 'Inglés', textos: { titulo: 'Tiny', descripcion: 'DE\n\n#s', etiquetas: [] }, srt: 'short en', audio: null, video: null }]);

// ---- Lo que se rechaza antes de subir nada
await conectar();
const p1 = proyecto();
const mat = (await pedir(`material/${p1}/largo`)).d;
assert.deepEqual([mat.miniaturas, mat.idiomas.map((i: any) => [i.codigo, i.srt])], [['f1', 'f2', 'f3'], [['es', true], ['en', true]]]);
assert.match(mat.idiomas[0].textos.descripcion, /Kevin MacLeod/, 'los créditos de música van en la descripción');
for (const [x, m] of [[{ derechos: false }, /derechos/], [{ ninos: null }, /preguntas/], [{ titulo: 'x'.repeat(101) }, /100/], [{ titulo: 'a<b' }, /signos/], [{ etiquetas: ['x'.repeat(501)] }, /500/], [{ canal: 'UC9' }, /canal/], [{ miniatura: 'f9' }, /miniatura/], [{ proyecto: 'nada' }, /terminado/], [{ modo: undefined }, /cuándo/], [{ modo: 'fecha' }, /día/], [{ modo: 'fecha', cuando: Date.now() }, /10 minutos/], [{ doblajes: [{ idioma: 'en', canal: 'UC1', titulo: 'x', descripcion: '' }] }, /no tiene audio/]] as const) {
  const r = await pedir('publicaciones', json(datos(p1, x)));
  assert.equal(r.codigo, 400); assert.match(r.d.error, m);
}
assert.equal(largoEtiquetas(['uno', 'dos palabras']), 3 + 1 + 14);
assert.equal((await app.request(`/api/publisher/material/${p1}/largo/miniatura/..%2f..%2fx`)).status, 404);
assert.equal((await pedir(`material/${p1}/largo/miniatura`, { method: 'PUT', headers: { 'content-length': '5' }, body: 'hola!' })).codigo, 400);

// ---- Subida normal: por trozos, en privado, con todo; pulsar dos veces no duplica
const [a, b] = await Promise.all([pedir('publicaciones', json(datos(p1))), pedir('publicaciones', json(datos(p1)))]);
assert.deepEqual([a.codigo, b.codigo].sort(), [200, 400]);
const id1 = (a.d.ids ?? b.d.ids)[0] as string;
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

// ---- Con fecha: viaja en la propia subida. Cambiarla después conserva lo demás; quitarla lo deja en privado
const HORA = 3_600_000, manana = Math.floor(Date.now() / 1000) * 1000 + 24 * HORA;
const fechar = (id: string, x: unknown) => pedir(`publicaciones/${id}/fecha`, json(x, 'PUT'));
const nubeDe = async (id: string) => g.videos.find((v) => v.id === (db.prepare('SELECT video FROM publicaciones WHERE id = ?').get(id) as any).video)!;
const p11 = proyecto(), id11 = await subir(datos(p11, { modo: 'fecha', cuando: manana }));
await hasta(id11, (x) => x.estado === 'lista');
const v11 = await nubeDe(id11);
assert.deepEqual([v11.cuerpo.status.privacyStatus, Date.parse(v11.cuerpo.status.publishAt), g.cambios], ['private', manana, 0]);
v11.cuerpo.status.embeddable = false;
assert.equal((await fechar(id11, { modo: 'fecha', cuando: manana + HORA })).codigo, 200);
assert.deepEqual(v11.cuerpo.status, { privacyStatus: 'private', publishAt: new Date(manana + HORA).toISOString(), selfDeclaredMadeForKids: false, containsSyntheticMedia: true, embeddable: false });
assert.match((await fechar(id11, { modo: 'fecha', cuando: Date.now() })).d.error, /10 minutos/);
assert.equal((await fechar(id11, { modo: 'privado' })).codigo, 200);
assert.equal(v11.cuerpo.status.publishAt, undefined); assert.equal((await una(id11)).cuando, null);
await fechar(id11, { modo: 'pronto' });
assert.ok(Math.abs((await una(id11)).cuando - Date.now() - HORA) < 5000);

// ---- Al mirar YouTube: otra fecha puesta en Studio, publicado y borrado
v11.cuerpo.status.publishAt = new Date(manana).toISOString(); await sincronizar(0);
assert.equal((await una(id11)).cuando, manana);
v11.cuerpo.status = { privacyStatus: 'public' }; v11.publicado = '2026-12-26T10:00:00Z'; await sincronizar(0);
assert.deepEqual([(await una(id11)).privacidad, (await una(id11)).cuando], ['public', Date.parse(v11.publicado)]);
assert.match((await fechar(id11, { modo: 'privado' })).d.error, /ya está publicado/);
g.videos.splice(g.videos.indexOf(v11), 1); await sincronizar(0);
assert.equal((await una(id11)).privacidad, 'borrado');

// ---- En oculto: sube así, sin fecha. Al ponérsela pasa a privado con la fecha en la misma petición y conserva lo demás; y vuelve
const idO = await subir(datos(proyecto(), { modo: 'oculto', cuando: manana }));
await hasta(idO, (x) => x.estado === 'lista');
const vO = await nubeDe(idO), estO = () => [vO.cuerpo.status.privacyStatus, vO.cuerpo.status.publishAt];
assert.deepEqual(estO(), ['unlisted', undefined]); assert.equal((await una(idO)).cuando, null);
Object.assign(vO.cuerpo.status, { license: 'creativeCommon', embeddable: false }); let cambiosO = g.cambios;
assert.equal((await fechar(idO, { modo: 'fecha', cuando: manana })).codigo, 200);
assert.deepEqual(estO(), ['private', new Date(manana).toISOString()]); assert.equal(g.cambios, ++cambiosO);
assert.deepEqual([vO.cuerpo.status.license, vO.cuerpo.status.embeddable, vO.cuerpo.status.containsSyntheticMedia], ['creativeCommon', false, true]);
assert.deepEqual([(await una(idO)).modo, (await una(idO)).privacidad], ['fecha', 'private']);
assert.equal((await fechar(idO, { modo: 'oculto' })).codigo, 200); assert.deepEqual(estO(), ['unlisted', undefined]);
vO.cuerpo.status.privacyStatus = 'private'; await sincronizar(0); assert.equal((await una(idO)).modo, 'privado'); // cambiado en YouTube Studio
vO.cuerpo.status.privacyStatus = 'unlisted'; await sincronizar(0); assert.deepEqual([(await una(idO)).modo, (await una(idO)).privacidad], ['oculto', 'unlisted']);
g.fallo = (r, m) => (m === 'PUT' && r === '/youtube/v3/videos' ? [400, 'invalidPublishAt'] : null);
assert.match((await fechar(idO, { modo: 'fecha', cuando: manana })).d.error, /nunca ha sido público/); assert.equal((await una(idO)).modo, 'oculto');
g.fallo = () => null; vO.cuerpo.status.privacyStatus = 'public';
assert.match((await fechar(idO, { modo: 'oculto' })).d.error, /ya está publicado/); assert.equal(vO.cuerpo.status.privacyStatus, 'public');

// ---- «Cuanto antes»: una hora después de procesarse, aunque los subtítulos esperen a mañana
g.fallo = (r) => (r.endsWith('/captions') ? [403, 'quotaExceeded'] : null);
const id12 = await subir(datos(proyecto(), { modo: 'pronto' }));
await hasta(id12, (x) => /mañana/.test(x.mensaje ?? ''));
assert.ok(Math.abs(Date.parse((await nubeDe(id12)).cuerpo.status.publishAt) - Date.now() - HORA) < 10_000);
g.fallo = () => null;

// ---- La fecha pasó con el PC apagado: no se publica a deshora; al elegir otra, sigue. Mientras sube no se cambia
g.fallo = (_r, m) => (m === 'PUT' ? 'cortar' : null);
const id13 = await subir(datos(proyecto(), { modo: 'fecha', cuando: manana }));
await hasta(id13, (x) => x.mensaje);
assert.match((await fechar(id13, { modo: 'privado' })).d.error, /subiendo/);
db.prepare('UPDATE publicaciones SET cuando = ?, hasta = NULL WHERE id = ?').run(Date.now() - 1, id13);
const antes13 = g.videos.length; iniciarSubidas(); // la conexión sigue cortada: un reintento ya en marcha no puede terminar
assert.match((await hasta(id13, (x) => x.estado === 'error')).mensaje, /Elige otra fecha/); assert.equal(g.videos.length, antes13); g.fallo = () => null;
await fechar(id13, { modo: 'fecha', cuando: manana });
await hasta(id13, (x) => x.estado === 'lista'); assert.equal(Date.parse((await nubeDe(id13)).cuerpo.status.publishAt), manana);

// ---- Audios. Dos canales; la entrega lleva inglés (audio) y portugués (vídeo entero, como los estilos sin narrador)
const wav = path.join(tmp, 'en.wav'), m4a = path.join(tmp, 'en.m4a'), ptv = path.join(tmp, 'pt.mp4');
for (const [f, hz] of [[wav, 440], [m4a, 550]] as const) assert.equal(spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=2`, f]).status, 0);
ff('320x180', ptv);
const doblado = (audio: [string, string]) => {
  const p = proyecto(), z = path.join(tmp, 'proyectos', p, 'trabajo/out/Entrega_Final.zip');
  const r = spawnSync(py, ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"a",zipfile.ZIP_DEFLATED)\na=sys.argv[2:]\nfor k in range(0,len(a),2): z.write(a[k],a[k+1])\nz.close()', z, audio[0], audio[1], ptv, '04_Portugues/video.mp4']);
  assert.equal(r.status, 0, String(r.stderr)); return p;
};
const pistas = (b: Buffer) => { const f = path.join(tmp, 'mirar.mp4'); fs.writeFileSync(f, b); return JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name:format=duration', '-of', 'json', f]).stdout.toString()); };

// Un solo vídeo: los audios quedan en una carpeta, iguales que en la entrega, y se van marcando
const p14 = doblado([wav, '01_Ingles/audio_en.wav']), mat14 = (await pedir(`material/${p14}/largo`)).d;
assert.deepEqual(mat14.idiomas.map((i: any) => [i.codigo, i.audio, i.video]), [['es', false, false], ['en', true, false], ['pt', false, true]]);
assert.ok(!JSON.stringify(mat14).includes(path.basename(tmp)), 'no se enseñan rutas del equipo');
const id14 = await subir(datos(p14));
const s14 = await hasta(id14, (x) => x.estado === 'lista');
assert.deepEqual(s14.audios, [{ codigo: 'en', nombre: 'Inglés', archivo: 'ingles_audio.wav', hecho: false }]);
const dir14 = await carpetaAudios(id14);
assert.ok(fs.readFileSync(path.join(dir14, 'ingles_audio.wav')).equals(fs.readFileSync(wav)));
assert.equal((await pedir(`publicaciones/${id14}/audios/fr`, json({ hecho: true }, 'PUT'))).codigo, 400);
await pedir(`publicaciones/${id14}/audios/en`, json({ hecho: true }, 'PUT'));
assert.equal((await una(id14)).audios[0].hecho, true); assert.equal(fs.existsSync(dir14), false);

// Un vídeo por idioma: misma imagen, otro audio, su canal, su fecha y solo sus textos
g.canal = { id: 'UC2', titulo: 'Curiosities', usuario: '@en' }; await conectar();
const p15 = doblado([m4a, '01_Ingles/video_audio.m4a']), t = { titulo: 'My title', descripcion: 'D' };
const mal = await pedir('publicaciones', json(datos(p15, { doblajes: [{ idioma: 'en', canal: 'UC2', ...t }, { idioma: 'pt', canal: 'UC9', ...t }] })));
assert.equal(mal.codigo, 400); assert.ok(!(await pedir('publicaciones')).d.publicaciones.some((x: any) => x.proyecto === p15), 'o todos o ninguno');
const r15 = await pedir('publicaciones', json(datos(p15, { modo: 'fecha', cuando: manana, doblajes: [{ idioma: 'en', canal: 'UC2', cuando: manana + HORA, ...t }, { idioma: 'pt', canal: 'UC1', ...t }] })));
assert.equal(r15.codigo, 200, JSON.stringify(r15.d)); assert.equal(r15.d.ids.length, 3);
for (const id of r15.d.ids) await hasta(id, (x) => x.estado === 'lista');
const [ves, ven, vpt] = await Promise.all(r15.d.ids.map(nubeDe));
assert.equal(ves.cuerpo.localizations, undefined, 'lo que va en su propio vídeo no se repite como traducción');
assert.deepEqual([ven.canal, ven.cuerpo.snippet.title, ven.cuerpo.snippet.defaultAudioLanguage, Date.parse(ven.cuerpo.status.publishAt)], ['UC2', 'My title', 'en', manana + HORA]);
assert.deepEqual(ven.subtitulos, { en: ZIP['01_Ingles/video.srt'] });
const x15 = pistas(ven.bytes);
assert.deepEqual(x15.streams.map((s: any) => s.codec_name), ['h264', 'aac']); assert.ok(Math.abs(Number(x15.format.duration) - 2) < 0.1);
assert.deepEqual([vpt.canal, Date.parse(vpt.cuerpo.status.publishAt)], ['UC1', manana]); assert.ok(vpt.bytes.equals(fs.readFileSync(ptv)));
assert.ok(!fs.readdirSync(path.join(tmp, 'datos/publisher')).some((x) => x.endsWith('.mp4')), 'los vídeos unidos se borran al subirlos');

// ---- Horario fijo de cada canal
{
  const poner = (horario: unknown, id = 'UC1') => pedir(`canales/${id}/horario`, json({ horario }, 'PUT')), leer = async () => (await pedir('canales')).d.canales.find((x: any) => x.id === 'UC1').horario;
  assert.deepEqual(await leer(), []);
  const f = (hora: unknown, dias: unknown, formato: unknown = '') => ({ hora, dias, formato });
  assert.equal((await poner([f('18:00', [4, 0, 0], 'largo'), f('09:30', [5], 'short')])).codigo, 200);
  const bueno = [f('09:30', [5], 'short'), f('18:00', [0, 4], 'largo')]; assert.deepEqual(await leer(), bueno);
  for (const malo of [null, {}, 'x', [null], [f('24:00', [1])], [f('9:30', [1])], [f(5, [1])], [f('10:00', [])], [f('10:00', [7, -1, 1.5, '1'])], [f('10:00', [1], 'otro')], [f('10:00', [1]), f('10:00', [1, 2], 'short')], Array(21).fill(f('10:00', [1]))]) assert.equal((await poner(malo)).codigo, 400, JSON.stringify(malo));
  assert.deepEqual(await leer(), bueno, 'lo que no vale no cambia nada');
  assert.equal((await poner([f('10:00', [1], 'largo'), f('10:00', [1], 'short'), f('10:00', [2])])).codigo, 200); assert.match((await poner([], 'otro')).d.error, /no está conectado/);
  const otro = g.canal; g.canal = { id: 'UC1', titulo: 'Curiosidades', usuario: '@curiosidades' }; await conectar(); g.canal = otro;
  assert.equal((await leer()).length, 3, 'volver a conectar no lo borra');
  assert.equal((await poner([])).codigo, 200); assert.deepEqual(await leer(), []);
}

// ---- Desde el celular: el conector de verdad contra una web simulada
{
  const { Conector } = await import('../src/nube/conector.js');
  const mandado: string[] = [], fotos: string[] = [], respuestas: any[] = []; let manda = ''; let cola: any[] = [], estado: any = null, vieja = false, conocido = false;
  const web = http.createServer((q, r) => { const t: Buffer[] = []; q.on('data', (d) => t.push(d)); q.on('end', () => {
    const texto = Buffer.concat(t).toString(), b = texto ? JSON.parse(texto) : {}, di = (x: unknown) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); };
    if (q.url === '/api/nodo/publisher/fotos') { fotos.push(b.clave); assert.ok(b.datos.startsWith('/9j/') && b.datos.length < 80_000); return di({}); }
    if (q.url !== '/api/nodo/sync') return di({});
    mandado.push(texto); if (vieja) return di({ ordenes: [], libre: 0 });
    if (b.publisher.estado) estado = b.publisher.estado; respuestas.push(...b.publisher.respuestas);
    const nueva = !conocido; conocido = true;
    di({ ordenes: [], libre: 0, ...(b.publisher.sinApp ? { youtubeApp: manda } : {}), publisher: { ordenes: cola.splice(0), falta: false, nueva, prisa: false } });
  }); });
  await new Promise<void>((r) => web.listen(0, '127.0.0.1', r));
  const con = new Conector({ url: `http://127.0.0.1:${(web.address() as { port: number }).port}`, clave: 'clave-de-la-web' });
  let nOrden = 0;
  const orden = async (tipo: string, datos: unknown) => { const id = `o${++nOrden}`; cola.push({ id, tipo, datos }); await con.vuelta(); await con.vuelta(); const r = respuestas.find((x) => x.id === id); assert.ok(r, tipo); return r; };
  const p20 = proyecto(), antesDe = g.videos.length;
  // A un equipo sin la credencial se la manda la web; una que no vale no se guarda, y la que ya hay no se toca.
  const app_ = path.join(tmp, 'datos/youtube-app.json'), lista = async () => (await pedir('canales')).d.listo;
  fs.rmSync(app_); assert.equal(await lista(), false);
  for (manda of ['{}', 'x', '{"installed":{"client_id":"a"}}']) { await con.vuelta(); assert.ok(!fs.existsSync(app_)); }
  manda = APP_FALSA; await con.vuelta(); assert.equal(await lista(), true); await con.vuelta(); assert.ok(!JSON.parse(mandado.at(-1)!).publisher.sinApp);
  assert.ok(!mandado.join().includes(JSON.parse(APP_FALSA).installed.client_secret), 'el PC nunca la devuelve');
  vieja = true; await con.vuelta(); await con.vuelta(); vieja = false; // una web anterior no sabe de Publisher
  await con.vuelta(); await con.vuelta();
  assert.ok(!JSON.parse(mandado.at(-1)!).publisher.estado, 'sin cambios no se manda otra vez');
  assert.ok(estado.listos.some((l: any) => l.proyecto === p20)); assert.ok(estado.publicaciones.length);
  for (let i = 0; i < 200 && !fotos.includes(`${p20}-largo`); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(fotos.includes(`${p20}-largo`)); assert.equal(new Set(fotos).size, fotos.length, 'cada miniatura, una vez');
  const m20 = await orden('material', { proyecto: p20, formato: 'largo' });
  assert.equal(m20.ok, true, JSON.stringify(m20).slice(0, 300)); assert.equal(m20.datos.idiomas[0].textos.titulo, 'Mi título'); assert.deepEqual(Object.keys(m20.datos.fotos), m20.datos.miniaturas);
  assert.equal((await orden('publicar', datos(p20, { derechos: false }))).ok, false); assert.match((await orden('publicar', datos(p20, { modo: 'fecha', cuando: Date.now() - 1000 }))).mensaje, /./);
  for (const t of ['conectar', 'desconectar', 'carpeta', 'x']) assert.equal((await orden(t, { id: 'UC1' })).ok, false, 'eso solo se hace en el PC');
  assert.equal(g.videos.length, antesDe, 'nada se sube sin confirmarlo');
  const pub = { id: 'fija', tipo: 'publicar', datos: datos(p20, { modo: 'fecha', cuando: manana }) };
  cola.push(pub); await con.vuelta(); cola.push(pub); await con.vuelta(); await con.vuelta();
  const [id20] = respuestas.find((x) => x.id === 'fija').datos.ids; await hasta(id20, (x) => x.estado === 'lista');
  assert.equal(g.videos.length, antesDe + 1, 'una orden repetida no sube dos veces');
  assert.equal(Date.parse((await nubeDe(id20)).cuerpo.status.publishAt), manana); await con.vuelta();
  assert.equal(estado.publicaciones.find((x: any) => x.id === id20).estado, 'lista'); assert.ok(estado.publicaciones.find((x: any) => x.id === id20).fecha);
  assert.equal((await orden('fecha', { id: id20, modo: 'privado' })).ok, true); assert.equal((await nubeDe(id20)).cuerpo.status.publishAt, undefined);
  // Horario fijo: desde el celular se guarda en el PC y vuelve con los canales.
  const h20 = [{ hora: '18:00', dias: [4, 0], formato: 'largo' }];
  assert.equal((await orden('horario', { id: 'UC1', horario: h20 })).ok, true); await con.vuelta();
  assert.deepEqual(estado.canales.find((x: any) => x.id === 'UC1').horario, [{ hora: '18:00', dias: [0, 4], formato: 'largo' }]);
  assert.match((await orden('horario', { id: 'UC1', horario: [{ hora: '25:00', dias: [0], formato: '' }] })).mensaje, /no es válido/);
  // Nada secreto ni de este equipo sale hacia la web.
  const todo = mandado.join('\n') + JSON.stringify(m20), llave = fs.existsSync(path.join(tmp, 'datos/publisher.llave')) ? fs.readFileSync(path.join(tmp, 'datos/publisher.llave'), 'utf8').trim() : '';
  for (const x of [...g.vivos.keys(), JSON.stringify(tmp).slice(1, -1), tmp, tmp.replaceAll('\\', '/'), os.homedir(), JSON.parse(APP_FALSA).installed.client_secret, 'clave-de-la-web', llave].filter(Boolean)) assert.ok(!todo.includes(x), 'se escapó un dato');
  // Umbra se cerró a mitad: no se repite y se dice.
  db.prepare("INSERT INTO nube_publisher (orden) VALUES ('rota')").run();
  new Conector({ url: 'http://127.0.0.1:1', clave: 'x' }); await con.vuelta(); assert.match(respuestas.find((x) => x.id === 'rota').mensaje, /se cerró/);
  for (let i = 0; i < 400 && (con as any).conFotos; i++) await new Promise((r) => setTimeout(r, 50)); // acaba las miniaturas antes de borrar la carpeta
  assert.equal((con as any).conFotos, false);
  web.close();
}
await pedir('canales/UC2', { method: 'DELETE' });
await pedir('canales/UC1', { method: 'DELETE' });
assert.equal((await pedir('publicaciones')).d.publicaciones.length, 0);
assert.deepEqual(fs.readdirSync(path.join(tmp, 'datos/publisher')).filter((x) => x !== 'audios'), ['miniaturas']);
// Umbra no hace público nada por su cuenta (el de la prueba en oculto se cambió a mano)
assert.ok(g.videos.every((v) => v === vO || v.cuerpo.status.privacyStatus === 'private'));

cerrar();
if (process.platform === 'darwin') spawnSync('security', ['delete-generic-password', '-s', 'Umbra Studio Publisher', '-a', fs.readFileSync(path.join(tmp, 'datos/publisher.llave'), 'utf8')]);
db.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log('subida: ok');
process.exit(0);
