// Tendencias con YouTube e IA simulados: npx tsx test/tendencias.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fuentesFalsas } from './fuentes-falsas.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tendencias-'));
const poner = (f: string, t: string) => { fs.writeFileSync(path.join(tmp, f), t); return path.join(tmp, f); };
const DIA = 86400;
// Falso yt-dlp: dos canales por idioma, uno propio y otro doblado del inglés. «modo» cambia lo que pasa.
const ytdlp = poner('ytdlp.mjs', `
import fs from 'node:fs';
const a = process.argv.slice(2), url = decodeURIComponent(a.at(-1)), lang = (a.find((x) => x.startsWith('youtube:lang=')) ?? '').slice(13);
fs.appendFileSync(${JSON.stringify(path.join(tmp, 'pedidos.log'))}, url + '\\n');
const modo = fs.readFileSync(${JSON.stringify(path.join(tmp, 'modo'))}, 'utf8');
if (modo === 'frenado') { process.stderr.write("ERROR: Sign in to confirm you're not a bot"); process.exit(1); }
if (modo === 'lento') await new Promise((r) => setTimeout(r, 1500));
if (a.includes('--print')) { process.stdout.write('5400\\n'); process.exit(0); }
if (a.includes('--write-info-json')) { fs.writeFileSync('original.info.json', JSON.stringify({ title: 'T', channel: 'Autor', automatic_captions: { 'es-orig': [] } })); process.exit(0); }
if (a.includes('--write-subs')) { fs.writeFileSync('subs.es-orig.vtt', 'WEBVTT\\n\\n00:00:00.000 --> 00:00:02.000\\nEl volcán despierta\\n'); process.exit(0); }
if (a.includes('--merge-output-format')) { fs.copyFileSync(${JSON.stringify(path.join(tmp, 'x.mp4'))}, 'original.mp4'); process.exit(0); }
const ya = Math.floor(Date.now() / 1000), C = (l) => 'UC' + l.padEnd(22, 'x');
const v = (id, title, view_count, dias, duration = 600, mas = {}) => ({ id: id.padEnd(11, '_'), title, view_count, duration, timestamp: ya - dias * ${DIA}, url: 'https://www.youtube.com/watch?v=x', ...mas });
let d;
if (url.includes('EgQIBRAB')) d = { entries: [
  v('n' + lang, lang === 'pt' ? 'Os vulcões que você não conhece e como são' : 'Los volcanes que no conoces y cómo son', 50000, 20, 600, { channel_id: C('propio' + lang), channel: 'Propio ' + lang }),
  v('d' + lang, 'Título traducido por YouTube', 900000, 20, 600, { channel_id: C('doblado'), channel: 'Doblado' }),
  v('c' + lang, 'Corto', 900000, 20, 50, { channel_id: C('cortos'), channel: 'Cortos' }) ] };
else if (url.includes('EgIQAg')) d = { entries: [{ id: C('propiopt'), channel_follower_count: 16000 }] };
else { const id = url.split('/').at(-2); d = { channel_id: id, channel: 'Canal ' + id.slice(2, 10), uploader_id: '@x', entries: [v('a', 'Éxito 日本', 90000, 30), v('b', 'B', 10000, 40), v('e', 'E', 10000, 50), v('f', 'F', 12000, 60), v('g', 'Nuevo', 100, 1), v('s', 'Short', 9e6, 9, 30)] }; }
process.stdout.write(JSON.stringify(d));`);
const claude = poner('claude.mjs', `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: !fs.existsSync(${JSON.stringify(path.join(tmp, 'sin-ia'))}), authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
if (p.includes('segunda ronda') || p.includes('primera ronda')) fs.appendFileSync(${JSON.stringify(path.join(tmp, 'rondas.log'))}, 'x');
fs.appendFileSync(${JSON.stringify(path.join(tmp, 'modelos.log'))}, process.argv[process.argv.indexOf('--model') + 1] + '\\n');
const e = (o) => JSON.stringify(o);
const result = p.startsWith('Clasifica') ? e({ nicho: 'Volcanes en dibujos', temas: { Erupciones: 'x', Rocas: 'y' }, formulas: { 'Lo que [X] esconde': 'z' }, videos: { 1: ['Erupciones', 'Lo que [X] esconde'], 2: ['Rocas', 'inventada'], 3: ['Rocas', 'Lo que [X] esconde'], 4: ['Erupciones', 'constructor'] }, busquedas: { es: 'volcanes', pt: 'vulcões' } })
  : p.startsWith('Propón') ? e({ ideas: [{ titulo: 'Idea uno', tema: 'Erupciones', formula: 'Lo que [X] esconde', base: 1, enfoque: 'E', gancho: 'G', puntos: ['p1', 'p2'], porque: 'P', busqueda: 'idea uno' }, { titulo: 'Idea dos', base: 99, busqueda: 'idea dos' }, { nada: 1 }] })
  : p.startsWith('Para cada idea de vídeo') ? e({ 1: [1], 2: [] })
  : p.startsWith('Desmonta') ? (fs.existsSync('hoja_fotogramas.jpg') && p.includes('El volcán despierta') ? e({ resumen: 'R', visual: 'V', partes: [{ inicio: '0:00', nombre: 'Gancho', cuenta: 'C', seve: 'S', engancha: 'E' }, { inicio: 'mal', cuenta: 'D' }, {}] }) : 'no')
  : p.includes('faceless') ? 'Aquí va:\\n\`\`\`json\\n{"canal-1": {"faceless": "probable", "motivo": "Dibujos"}, "canal-2": {"faceless": "inventado"}}\\n\`\`\`' : '{"es": ["volcanes", "por qué estalló"], "pt": ["vulcões"]}';
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 'x', result }) + '\\n');`);
const jpg = path.join(tmp, 'x.jpg');
const { ejecutar } = await import('../src/util.js');
await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=480x360', '-frames:v', '1', jpg]);
await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=320x180:d=2', path.join(tmp, 'x.mp4')]);
const web = http.createServer((q, r) => {
  const u = new URL(q.url!, 'http://x');
  if (u.pathname.endsWith('.jpg')) { r.end(fs.readFileSync(jpg)); return; }
  const id = new URL(u.searchParams.get('url')!).searchParams.get('v')!;
  const t: Record<string, string> = { nes: 'Los volcanes que no conoces y cómo son', npt: 'Os vulcões que você não conhece e como são', des: 'The original title', dpt: 'The original title' };
  r.end(JSON.stringify({ title: t[id.replace(/_+$/, '')] ?? `Original ${id}`, author_url: 'https://www.youtube.com/@por_ficha' }));
});
await new Promise<void>((r) => web.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${(web.address() as { port: number }).port}`;
for (const d of ['estilos/ver/skill', 'estilos/ver/plantilla']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
poner('estilos/ver/a.md', 'x');
poner('estilos/ver/estilo.json', JSON.stringify({ id: 'ver', nombre: 'Ver', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', fases: { analisis: { titulo: 'A', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'a.md', documento: 'analisis.md' } } }));
// Falso gemini-api: apunta lo que recibe (sin la clave) y contesta según «gemini-modo».
const geminiApi = poner('gemini-api.mjs', `
import fs from 'node:fs';
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const b = JSON.parse(p), modo = fs.readFileSync(${JSON.stringify(path.join(tmp, 'gemini-modo'))}, 'utf8');
fs.appendFileSync(${JSON.stringify(path.join(tmp, 'gemini.log'))}, JSON.stringify({ args: process.argv.slice(2).join(' '), clave: process.env.GEMINI_API_KEY === 'clave-secreta-de-prueba', model: b.model, store: b.store, v: b.input[0] }) + '\\n');
const mal = (status_code) => { process.stderr.write(JSON.stringify({ status_code, message: 'x' })); process.exit(1); };
if (modo === 'lento') await new Promise((r) => setTimeout(r, 20000));
if (modo === 'saturado' && b.model !== 'gemini-3.5-flash-lite') mal(503);
if (modo === 'agotado') mal(429);
if (modo === 'clave') mal(401);
process.stdout.write(JSON.stringify({ status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ resumen: 'G', sonido: 'Piano', partes: [{ inicio: '00:14', nombre: 'N', cuenta: 'C', seve: 'S', suena: 'Golpe', engancha: 'E' }] }) }] }] }));`);
poner('gemini-modo', 'ok');
process.env.PLATAFORMA_GEMINI_API_FAKE = geminiApi;
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_DATOS: tmp, PLATAFORMA_PROYECTOS: path.join(tmp, 'p'), PLATAFORMA_YTDLP_FAKE: ytdlp, PLATAFORMA_CLAUDE_FAKE: claude, UMBRA_OEMBED: `${base}/oembed`, UMBRA_YTIMG: base });
const servicios = await fuentesFalsas();
process.env.UMBRA_FUENTES = servicios.url;
poner('modo', 'ok');
const { crearApp } = await import('../src/api/app.js');
const { medir, interes } = await import('../src/tendencias/buscador.js');
const { pareceIdioma } = await import('../src/tendencias/idiomas.js');
const { refDeCanal } = await import('../src/tendencias/youtube.js');
const app = crearApp();
const pedir = (r: string, metodo = 'GET', cuerpo?: unknown, mas = {}) => app.request(`/api/tendencias${r}`, { method: metodo, headers: { 'content-type': 'application/json', ...mas }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
const terminar = async (id: string) => { for (;;) { const b = await (await pedir(`/busquedas/${id}`)).json(); if (b.estado !== 'en_curso') { await new Promise((r) => setTimeout(r, 30)); return b; } await new Promise((r) => setTimeout(r, 50)); } };
const buscar = async (tema: string, idiomas = ['es', 'pt'], faceless = true) => { const r = await pedir('/busquedas', 'POST', { tema, idiomas, faceless }), j = await r.json(); assert.equal(r.status, 200, j.error); return j.id as string; };

// Piezas sueltas.
assert.equal(refDeCanal('https://www.youtube.com/@canal/videos?x=1'), '@canal');
assert.equal(refDeCanal('youtube.com/channel/UCsXVk37bltHxD1rDPwtNM8Q'), 'UCsXVk37bltHxD1rDPwtNM8Q');
assert.equal(refDeCanal('https://youtube.com.malo.net/@canal'), null);
assert.equal(refDeCanal('volcanes'), null);
assert.ok(pareceIdioma(['火山のストーリー'], 'ja') && !pareceIdioma(['The story of the volcano that changed the world'], 'ja'));
assert.ok(!pareceIdioma(['The story of the volcano that changed the world'], 'pt') && !pareceIdioma(['火山のストーリー'], 'es') && pareceIdioma(['Pompeya 79'], 'es'));
const m = medir([1000, 1000, 1000, 5000].map((vistas, i) => ({ id: String(i), titulo: '', vistas, segundos: 600, fecha: Date.now() - 30 * DIA * 1000 })));
assert.deepEqual([m.mediana, m.outlier, m.exitos, m.leidos], [1000, 5, 1, 4]);
const canal = (outlier: number, vistas: number, exitos: number) => ({ outlier, exitos, videos: [{ id: '', titulo: '', vistas, segundos: 0, dias: 1, outlier }] });
assert.ok(interes(canal(8, 500000, 5)) > interes(canal(600, 30000, 1)), 'un golpe de suerte no pasa delante');

// Lo que no vale.
for (const c of [{ tema: '', idiomas: ['es'] }, { tema: 'x y', idiomas: [] }, { tema: 'x y', idiomas: ['zz'] }, { tema: 'https://vimeo.com/1', idiomas: ['es'] }]) assert.equal((await pedir('/busquedas', 'POST', c)).status, 400);
assert.equal((await pedir('/busquedas', 'POST', { tema: 'volcanes', idiomas: ['es'] }, { origin: 'https://otra.web' })).status, 403);

// Búsqueda completa: fuera los doblados y los cortos; el éxito se mide contra lo normal del canal.
const b = await terminar(await buscar('volcanes'));
assert.equal(b.estado, 'lista', b.paso);
assert.deepEqual(b.canales.map((c: any) => c.idioma).sort(), ['es', 'pt']);
const pt = b.canales.find((c: any) => c.idioma === 'pt');
assert.deepEqual([pt.suscriptores, pt.mediana, pt.leidos, pt.exitos], [16000, 11000, 5, 1]);
assert.match(pt.videos[0].titulo, /^Original a/);
assert.equal(pt.videos[0].outlier, 8.2);
assert.deepEqual(b.canales.map((c: any) => c.faceless ?? null).sort(), [null, 'probable'].sort(), 'solo valen las respuestas previstas');
assert.ok(!fs.readdirSync(path.join(tmp, 'tendencias', b.id)).some((f) => f.endsWith('.jpg')));

// Guardar un canal: sigue guardado aunque se borre la búsqueda.
assert.equal((await pedir(`/guardados/${pt.id}`, 'PUT', { busqueda: b.id })).status, 200);
assert.equal((await pedir('/guardados/UCotro', 'PUT', { busqueda: b.id })).status, 400);
assert.equal((await pedir(`/busquedas/${b.id}`, 'DELETE')).status, 200);
let todo = await (await pedir('')).json();
assert.deepEqual([todo.busquedas.length, todo.guardados[0].id], [0, pt.id]);
await pedir(`/guardados/${pt.id}`, 'DELETE');
assert.equal((await (await pedir('')).json()).guardados.length, 0);

// Partir de un canal: se buscan parecidos, sin él mismo.
const c = await terminar(await buscar(`https://www.youtube.com/channel/${pt.id}`, ['pt'], false));
assert.deepEqual([c.estado, c.canales.length], ['lista', 0]);

// Sin IA también busca, y lo avisa.
poner('sin-ia', '');
const s = await terminar(await buscar('volcanes', ['es']));
assert.equal(s.canales.length, 1);
assert.equal(s.avisos.length, 2);
fs.rmSync(path.join(tmp, 'sin-ia'));

// Si YouTube frena, se para enseguida y se explica.
poner('modo', 'frenado'); poner('pedidos.log', '');
const f = await terminar(await buscar('volcanes'));
assert.equal(f.estado, 'error'); assert.match(f.paso, /pausa/);
assert.ok(fs.readFileSync(path.join(tmp, 'pedidos.log'), 'utf8').trim().split('\n').length <= 2, 'no insiste');

// Una a la vez, y se puede cancelar.
poner('modo', 'lento');
const l = await buscar('volcanes');
assert.equal((await pedir('/busquedas', 'POST', { tema: 'otra', idiomas: ['es'] })).status, 400);
assert.equal((await pedir(`/busquedas/${l}`, 'DELETE')).status, 400);
await pedir('/cancelar', 'POST');
assert.equal((await terminar(l)).estado, 'cancelada');

// ---- NexLev y vidIQ
poner('modo', 'ok');
const { argumentos, cuotaNexlev, hallazgos } = await import('../src/tendencias/fuentes.js');
const { db } = await import('../src/db.js');
const UC = (l: string) => 'UC' + l.padEnd(22, 'x');
assert.deepEqual(argumentos({ name: 'x', inputSchema: { properties: { languages: { type: 'array', items: { enum: ['english', 'spanish'] } }, query: { type: 'string' } } } }, 'volcanes', ['es', 'en']), { query: 'volcanes', languages: ['spanish', 'english'] });
assert.deepEqual(argumentos({ name: 'x', inputSchema: { properties: { language: { type: 'string', description: 'ISO code' } } } }, 'v', ['ja']), { language: 'ja' });
assert.throws(() => argumentos({ name: 'x', inputSchema: { properties: { nicheId: {} }, required: ['nicheId'] } }, 'v', ['es']), /nicheId/);
assert.deepEqual(hallazgos({ content: [{ text: 'Mira https://youtu.be/abcdefghijk y https://www.youtube.com/watch?v=ABCDEFGHIJK.' }] }).map((h) => h.id), ['abcdefghijk', 'ABCDEFGHIJK']);
assert.deepEqual(hallazgos({ structuredContent: { items: [{ videoId: 'abcdefghijk', title: 'T', views: '900', channel: { id: UC('a') } }] } }), [{ id: 'abcdefghijk', titulo: 'T', vistas: 900, canalId: UC('a'), idioma: undefined, destaca: undefined }]);
// Formas reales vistas el 2026-12-27: NexLev pide el idioma en minúsculas.
const vq = (videoId: string, viewCount: number, breakoutScore: number) => ({ videoId, videoTitle: 'T', channelId: UC('b'), viewCount, breakoutScore });
const real = hallazgos({ structuredContent: { videos: [vq('poco_______', 300, 9), vq('mucho______', 90000, 9), vq('normal_____', 90000, 1.1)] }, content: [{ type: 'text', text: '- **Video:** videoId `mucho______` · thumbnail x\n- **Video:** videoId `solotexto__` ·' }] });
assert.deepEqual(real.map((h) => h.id), ['mucho______', 'poco_______', 'normal_____', 'solotexto__']);
assert.deepEqual([real[0].titulo, real[0].vistas, real[0].canalId], ['T', 90000, UC('b')]);
assert.deepEqual(argumentos({ name: 'x', inputSchema: { properties: { languages: { type: 'array', items: { type: 'string' }, description: 'EXACT, lowercase, e.g. ["english", "spanish"] — NOT ["English"].' }, excludeSeenVideos: { type: 'boolean' } } } }, 'v', ['es']), { languages: ['spanish'], excludeSeenVideos: false });

const estados = async () => (await (await pedir('/fuentes')).json()).map((x: any) => x.estado);
/** Lo que hace el navegador: ir al servicio y volver con lo que responda. */
const conectar = async (id: string, cambiar = (_u: URL) => {}) => {
  const ida = await pedir(`/fuentes/${id}/conectar`);
  assert.equal(ida.status, 302);
  const v = new URL((await fetch(ida.headers.get('location')!, { redirect: 'manual' })).headers.get('location')!);
  cambiar(v);
  const r = await app.request(v.pathname + v.search);
  return { estado: r.status, texto: await r.text(), ruta: v.pathname + v.search };
};
const conFuentes = async (idiomas = ['es', 'pt'], mas = {}) => terminar((await (await pedir('/busquedas', 'POST', { tema: 'volcanes', idiomas, faceless: false, modo: 'auto', ...mas })).json()).id);

// Sin conectar no se pregunta a nadie.
await conFuentes(); assert.equal(servicios.llamadas.length, 0);
// Conexiones que no valen: sin permiso, de otro sitio, repetidas o sin la búsqueda.
servicios.negar = true; assert.match((await conectar('nexlev')).texto, /No se dio el permiso/); servicios.negar = false;
assert.equal((await conectar('nexlev', (u) => u.searchParams.set('state', 'inventado'))).estado, 400);
servicios.sinFirma = true; assert.match((await conectar('vidiq')).texto, /no viene de vidIQ/); servicios.sinFirma = false;
servicios.sinHerramienta = true; assert.match((await conectar('nexlev')).texto, /no ofrece/); servicios.sinHerramienta = false;
assert.deepEqual(await estados(), [null, null]);
const n = await conectar('nexlev'); assert.match(n.texto, /NexLev está conectado/);
assert.equal((await app.request(n.ruta)).status, 400, 'cada intento vale una vez');
assert.match((await conectar('vidiq')).texto, /vidIQ está conectado/);
assert.deepEqual([await estados(), servicios.altas], [['conectado', 'conectado'], 2]);
assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM tendencias_fuentes').all()) + await (await pedir('')).text(), /pase-|refresco-|cliente-/, 'el permiso va cifrado y no llega a la interfaz');

// NexLev suma canales con una sola consulta: uno nuevo, uno ya conocido (se anota) y uno del que solo se sabe el vídeo.
const cuotas = async () => (await pedir('/cuotas')).json();
assert.deepEqual([(await cuotas()).nexlev.quedan, (await cuotas()).vidiq.quedan], [5, 150]);
servicios.respuesta = (sv, a) => sv === 'nexlev'
  ? { content: [{ type: 'text', text: JSON.stringify({ data: [{ ytVideoId: 'nuevo______', ytChannelId: UC('nexlev'), title: 'T', videoViews: 5000, language: 'spanish' }, { videoId: 'yaestaba___', channelId: UC('propioes'), title: 'T' }, { url: 'https://www.youtube.com/watch?v=solovideo__', language: 'portuguese' }, { videoId: 'otroidioma_', channelId: UC('ingles'), language: 'english' }] }) }] }
  : { structuredContent: a.channelId ? { country: 'MX', growth: { viewsGained: 1000000, subscribersGained: 5000, videosPublished: 12 } } : { viewCount: 500000, isShort: false, estimate: { low: 100, mid: 200, high: 400, currency: 'USD' } } };
const pensadas = () => fs.existsSync(path.join(tmp, 'rondas.log')) ? fs.readFileSync(path.join(tmp, 'rondas.log'), 'utf8').length : 0;
assert.ok(pensadas() > 0, 'sin NexLev, la IA hace la segunda ronda'); fs.rmSync(path.join(tmp, 'rondas.log'));
const q = await conFuentes();
assert.equal(q.estado, 'lista', q.paso);
const de = (id: string) => q.canales.find((x: any) => x.id === id);
assert.deepEqual([de(UC('nexlev')).fuentes, de(UC('propioes')).fuentes, de(UC('propiopt')).fuentes, de(UC('ingles'))], [['NexLev'], ['NexLev'], undefined, undefined]);
assert.equal(q.canales.filter((x: any) => x.fuentes).length, 3);
assert.deepEqual(servicios.llamadas.map((x) => [x.nombre, x.args.languages, x.args.limit]), [['faceless_outliers_videos', ['Spanish', 'Portuguese'], 100]], 'una consulta para todos, y vidIQ no se toca');
assert.deepEqual([(await cuotas()).nexlev.quedan, pensadas()], [4, 0], 'si NexLev aporta no hace falta segunda ronda');

// Solo mi IA: dos rondas y ninguna consulta. A mi gusto: lo que se marque.
await conFuentes(['es'], { modo: 'ia' });
assert.deepEqual([servicios.llamadas.length, pensadas()], [1, 1]);
await conFuentes(['es'], { modo: 'gusto', nexlev: false, ronda: false });
assert.deepEqual([servicios.llamadas.length, pensadas()], [1, 1]);
assert.equal((await pedir('/busquedas', 'POST', { tema: 'volcanes', idiomas: ['es'], ia: 'inventada' })).status, 400);

// Sin consultas: la IA hace la segunda ronda y no se vuelve a llamar a NexLev ese día.
servicios.agotado = true;
const ag = await conFuentes(['es']);
assert.deepEqual([ag.estado, ag.canales.length, ag.avisos, pensadas()], ['lista', 1, ['NexLev no tiene más consultas por hoy.'], 2]);
servicios.agotado = false;
const llamadas = servicios.llamadas.length;
await conFuentes(['es']);
assert.deepEqual([servicios.llamadas.length, (await cuotas()).nexlev.quedan, pensadas()], [llamadas, 0, 3]);
db.prepare("UPDATE tendencias_cuota SET dia = '2020-01-01'").run();
assert.equal(cuotaNexlev().quedan, 5, 'al día siguiente vuelven');
await pedir('/plan', 'PUT', { plan: 'lite' });
assert.equal((await cuotas()).nexlev.quedan, 150);
assert.equal((await pedir('/plan', 'PUT', { plan: 'constructor' })).status, 400);

// Análisis con vidIQ: a petición, se paga una vez aunque se pulse dos y queda guardado.
const propio = UC('propioes');
const [a1] = await Promise.all([pedir(`/analisis/${propio}`, 'POST'), pedir(`/analisis/${propio}`, 'POST')]);
const an = await a1.json();
assert.deepEqual([an.pais, an.vistasMes, an.suscriptoresMes, an.mes, an.video.medio], ['MX', 1000000, 5000, { bajo: 200, medio: 400, alto: 800 }, 200]);
assert.deepEqual([servicios.creditos, (await cuotas()).vidiq.quedan, (await (await pedir('')).json()).analisis[propio].vistasMes], [140, 140, 1000000]);
assert.equal((await pedir(`/analisis/${UC('nadie')}`, 'POST')).status, 404);
servicios.creditos = 5;
assert.match((await (await pedir(`/analisis/${propio}`, 'POST')).json()).error, /Te quedan 5 créditos/);
assert.equal(servicios.creditos, 5);

// El pase caduca y se renueva solo; si retiran el permiso, se pide conectar otra vez.
servicios.dura = 1; await conectar('nexlev'); servicios.dura = 3600;
await conFuentes(['es']); await conFuentes(['es']);
assert.equal(servicios.renovados, 1);
servicios.pases.clear(); servicios.refrescos.clear();
const sin = await conFuentes(['es']);
assert.equal(sin.estado, 'lista'); assert.ok(sin.avisos.some((a: string) => /volver a conectar NexLev/.test(a)));
assert.equal((await pedir(`/analisis/${propio}`, 'POST')).status, 400);
assert.deepEqual(await estados(), ['caducado', 'caducado']);
await pedir('/fuentes/nexlev', 'DELETE');
assert.deepEqual(await estados(), [null, 'caducado']);
assert.equal((await pedir('/fuentes/nexlev/ia/gemini', 'POST')).status, 400);

// ---- Estudiar un canal y desmontar un vídeo
const { nivel } = await import('../src/tendencias/mercado.js');
const { compactar } = await import('../src/tendencias/desmontaje.js');
const rival = (suscriptores: number | null, mediana: number) => ({ suscriptores, mediana });
assert.deepEqual([nivel(0, []), nivel(5, [rival(2000, 900)]), nivel(3, [rival(200000, 10)]), nivel(8, [rival(200000, 10)]), nivel(9, [rival(null, 90000), rival(1e6, 1), rival(1e5, 1)])], ['libre', 'hueco', 'hueco', 'competido', 'duro']);
assert.equal(compactar('# T\n\n[00:01] a\n[00:20] b\n[00:40] c\n[1:00:05] d'), '[00:01] a b\n[00:40] c\n[1:00:05] d');
assert.ok(q.mercado.es.propios >= 1 && q.mercado.es.mirados >= 1 && ['libre', 'hueco'].includes(q.mercado.es.nivel));

const hasta = async (r: string, de: string) => { for (;;) { const x = (await (await pedir(r)).json())[de]; if (x.estado !== 'en_curso') { await new Promise((s) => setTimeout(s, 30)); return x; } await new Promise((s) => setTimeout(s, 50)); } };
const estudiar = (id: string, mas = {}) => pedir(`/estudios/${id}`, 'POST', { idioma: 'es', idiomas: ['pt'], ...mas });
for (const r of [estudiar(UC('nadie')), estudiar(propio, { idioma: 'zz' }), estudiar(propio, { idiomas: ['en', 'pt', 'fr', 'de', 'it'] }), estudiar(propio, { ia: 'inventada' })]) assert.equal((await r).status, 400);
assert.equal((await (await pedir(`/estudios/${propio}`)).json()).estudio, null);
const antesDe = servicios.llamadas.length;
assert.equal((await estudiar(propio)).status, 200);
assert.equal((await estudiar(propio)).status, 400, 'una tarea a la vez');
const es = await hasta(`/estudios/${propio}`, 'estudio');
assert.equal(es.estado, 'lista', es.paso);
assert.deepEqual(es.temas.map((g: any) => [g.nombre, g.videos, g.mejor.id]), [['Erupciones', 2, 'a__________'], ['Rocas', 2, 'b__________']]);
assert.deepEqual(es.formulas.map((g: any) => [g.nombre, g.videos]), [['Lo que [X] esconde', 2]], 'solo cuentan las fórmulas declaradas');
assert.deepEqual(es.mercado.map((x: any) => [x.idioma, x.propios, x.rivales.length]), [['es', 0, 0], ['pt', 1, 1]], 'él mismo y los doblados no son competencia');
assert.deepEqual([es.mercado[1].rivales[0].suscriptores, es.mercado[1].rivales[0].videos], [16000, 6]);
assert.deepEqual(es.ideas.map((x: any) => [x.titulo, x.base.id, x.competencia.length]), [['Idea uno', 'a__________', 1], ['Idea dos', 'a__________', 0]]);
assert.equal(servicios.llamadas.length, antesDe, 'no gasta NexLev ni vidIQ');
assert.match(fs.readFileSync(path.join(tmp, 'modelos.log'), 'utf8'), /sonnet/);
// Repetirlo y que falle no borra lo que había.
poner('modo', 'frenado'); await estudiar(propio);
const otra = await hasta(`/estudios/${propio}`, 'estudio');
assert.deepEqual([otra.estado, otra.ideas.length], ['lista', 2]); assert.match(otra.avisos.at(-1), /pausa/);
poner('modo', 'ok');

assert.equal((await pedir('/videos/no-es', 'POST', {})).status, 400);
assert.equal((await pedir('/videos/abcdefghijk', 'POST', {})).status, 200);
const dv = await hasta('/videos/abcdefghijk', 'desmontaje');
assert.equal(dv.estado, 'lista', dv.paso);
assert.deepEqual([dv.canal, dv.conTexto, dv.resumen, dv.partes.map((x: any) => [x.inicio, x.cuenta])], ['Autor', true, 'R', [['0:00', 'C'], ['', 'D']]]);
assert.ok(!fs.existsSync(path.join(tmp, 'tendencias', 'video-abcdefghijk')), 'la copia del vídeo se borra');
todo = await (await pedir('')).json();
assert.deepEqual([todo.estudios.length, todo.desmontados.length], [1, 1]);
await pedir(`/estudios/${propio}`, 'DELETE'); await pedir('/videos/abcdefghijk', 'DELETE');
todo = await (await pedir('')).json();
assert.deepEqual([todo.estudios.length, todo.desmontados.length], [0, 0]);

// Gemini ve el vídeo entero, sin bajar nada; si no puede, sigue otra IA y se dice por qué.
const { fotogramas } = await import('../src/tendencias/gemini.js');
const { duracionVista } = await import('../src/tendencias/desmontaje.js');
assert.deepEqual([600, 3000, 9000].map(fotogramas), [1, 0.25, 0.1]);
assert.equal(duracionVista('a__________'), 600); assert.equal(duracionVista('noexiste___'), null);
const vistos = () => (fs.existsSync(path.join(tmp, 'gemini.log')) ? fs.readFileSync(path.join(tmp, 'gemini.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const conGemini = async (id: string, ia = 'gemini-video') => { const r = await pedir(`/videos/${id}`, 'POST', { ia }); assert.equal(r.status, 200); return hasta(`/videos/${id}`, 'desmontaje'); };
const sinClave = await conGemini('a__________');
assert.deepEqual([sinClave.estado, sinClave.resumen, vistos().length], ['lista', 'R', 0]); assert.match(sinClave.avisos[0], /falta tu clave/); await pedir('/videos/a__________', 'DELETE');
poner('claves.json', JSON.stringify({ gemini: 'clave-secreta-de-prueba' }));
poner('pedidos.log', '');
const g1 = await conGemini('a__________');
assert.deepEqual([g1.estado, g1.segundos, g1.resumen, g1.sonido, g1.partes[0].inicio, g1.partes[0].suena, g1.por, g1.avisos], ['lista', 600, 'G', 'Piano', '0:14', 'Golpe', 'Gemini, con el vídeo completo', []]);
assert.equal(fs.readFileSync(path.join(tmp, 'pedidos.log'), 'utf8'), '', 'no pregunta nada a YouTube');
assert.deepEqual(vistos(), [{ args: 'generate --body @- --stream=false --no-interactive -o json', clave: true, model: 'gemini-helium', store: false, v: { type: 'video', uri: 'https://www.youtube.com/watch?v=a__________', resolution: 'low', processing: { type: 'static', fps: 1 } } }]);
const gemini = async () => (await (await pedir('/videos/a__________')).json()).gemini;
assert.deepEqual(await gemini(), { instalado: true, clave: true, usados: 600, tope: 28800 });
poner('gemini-modo', 'saturado');
const largo = await conGemini('largo______'), antesLargo = vistos().length;
assert.deepEqual([largo.estado, largo.segundos, antesLargo], ['error', 5400, 1]); assert.match(largo.paso, /más de una hora/);
const g2 = await conGemini('largo______');
assert.deepEqual([g2.segundos, g2.resumen, vistos().at(-1).model, vistos().at(-1).v.processing.fps, (await gemini()).usados], [5400, 'G', 'gemini-3.5-flash-lite', 0.1, 6000]);
for (const [modo, dice] of [['agotado', /uso gratis/], ['clave', /rechaza tu clave/]] as const) {
  poner('gemini-modo', modo);
  const x = await conGemini('a__________');
  assert.deepEqual([x.estado, x.resumen, x.por], ['lista', 'R', 'Claude, con el texto y 24 imágenes']); assert.match(x.avisos[0], dice);
}
assert.equal((await gemini()).usados, 6000, 'lo que falla no cuenta');
db.prepare('UPDATE tendencias_gemini SET segundos = 28000').run();
const antesTope = vistos().length, g3 = await conGemini('largo______');
assert.match(g3.avisos[0], /8 horas/); assert.equal(vistos().length, antesTope);
db.prepare('UPDATE tendencias_gemini SET segundos = 0').run();
// Cancelar para el programa y no pasa a otra IA; se conserva lo que había.
poner('gemini-modo', 'lento');
await pedir('/videos/a__________', 'POST', { ia: 'gemini-video' });
await new Promise((s) => setTimeout(s, 700));
await pedir('/cancelar', 'POST');
const g4 = await hasta('/videos/a__________', 'desmontaje');
assert.match(g4.avisos.at(-1), /Cancelada/);
assert.doesNotMatch(await (await pedir('/videos/a__________')).text() + JSON.stringify(db.prepare('SELECT * FROM tendencias_desmontajes').all()), /clave-secreta/, 'la clave no sale de su archivo');

// El plan con los cambios acompaña al enlace hasta la carpeta de entrada, y el resumen que lee cada fase lo anuncia.
const crear = (mas = {}) => app.request('/api/proyectos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estilo: 'ver', origen: 'https://youtu.be/abcdefghijk', plan: 'Que trate de tiburones', ...mas }) });
assert.equal((await crear({ plan: 'x'.repeat(20001) })).status, 400);
const pr = await crear(), proyecto = await pr.json();
assert.equal(pr.status, 200, proyecto.error);
const entrada = path.join(proyecto.carpeta, 'entrada');
for (let i = 0; i < 200 && !fs.existsSync(path.join(entrada, 'entrada.json')); i++) await new Promise((s) => setTimeout(s, 100));
await new Promise((s) => setTimeout(s, 300));
assert.equal(fs.readFileSync(path.join(entrada, 'plan.md'), 'utf8'), 'Que trate de tiburones\n');
assert.match(fs.readFileSync(path.join(entrada, 'RESUMEN.md'), 'utf8'), /Plan del usuario/);

servicios.cerrar();
web.close();
console.log('Tendencias: todo bien');
process.exit(0);
