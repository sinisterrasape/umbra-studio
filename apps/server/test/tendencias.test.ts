// Tendencias con YouTube e IA simulados: npx tsx test/tendencias.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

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
const result = p.includes('faceless') ? 'Aquí va:\\n\`\`\`json\\n{"canal-1": {"faceless": "probable", "motivo": "Dibujos"}, "canal-2": {"faceless": "inventado"}}\\n\`\`\`' : '{"es": ["volcanes", "por qué estalló"], "pt": ["vulcões"]}';
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 'x', result }) + '\\n');`);
const jpg = path.join(tmp, 'x.jpg');
const { ejecutar } = await import('../src/util.js');
await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=480x360', '-frames:v', '1', jpg]);
const web = http.createServer((q, r) => {
  const u = new URL(q.url!, 'http://x');
  if (u.pathname.endsWith('.jpg')) { r.end(fs.readFileSync(jpg)); return; }
  const id = new URL(u.searchParams.get('url')!).searchParams.get('v')!;
  const t: Record<string, string> = { nes: 'Los volcanes que no conoces y cómo son', npt: 'Os vulcões que você não conhece e como são', des: 'The original title', dpt: 'The original title' };
  r.end(JSON.stringify({ title: t[id.replace(/_+$/, '')] ?? `Original ${id}` }));
});
await new Promise<void>((r) => web.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${(web.address() as { port: number }).port}`;
Object.assign(process.env, { PLATAFORMA_DATOS: tmp, PLATAFORMA_PROYECTOS: path.join(tmp, 'p'), PLATAFORMA_YTDLP_FAKE: ytdlp, PLATAFORMA_CLAUDE_FAKE: claude, UMBRA_OEMBED: `${base}/oembed`, UMBRA_YTIMG: base });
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

web.close();
console.log('Tendencias: todo bien');
process.exit(0);
