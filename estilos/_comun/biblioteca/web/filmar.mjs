// Abre escenas.js en Chrome o Edge y saca fotogramas. Lo llama kit.py:  node filmar.mjs pedido.json
// pedido: { trabajo, raiz, modo: 'video'|'piezas'|'rotulos'|'hoja'|'datos', calidad, fps, datos, ts, n, piezas, rotulos, salida }
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const P = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const pedirDe = createRequire(path.join(P.raiz, 'apps/server/package.json'));
const { chromium } = pedirDe('playwright-core');
const web = path.join(P.trabajo, 'motor/web'), tres = path.resolve(path.dirname(pedirDe.resolve('three')), '..');
const V = P.datos.formato === 'vertical', W = V ? 1080 : 1920, H = V ? 1920 : 1080, esc = P.calidad === 'alta' ? 1 : 0.5;
const MIME = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const fuentes = fs.readdirSync(path.join(web, 'fuentes')).map((f) => /^(.+)-(latin|latin-ext)-(\d+)-normal\.woff2$/.exec(f)).filter(Boolean);
const NOMBRE = { b612: 'B612', 'b612-mono': 'B612 Mono', 'ibm-plex-sans': 'IBM Plex Sans', 'ibm-plex-mono': 'IBM Plex Mono', 'press-start-2p': 'Press Start 2P', vt323: 'VT323', 'im-fell-english': 'IM Fell English' };
const familia = (n) => NOMBRE[n] ?? n.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' ');
const caras = fuentes.map((m) => `@font-face{font-family:"${familia(m[1])}";font-weight:${m[3]};src:url(/web/fuentes/${m[0]});${m[2] === 'latin-ext' ? 'unicode-range:U+0100-02BA,U+1E00-1EFF,U+20A0-20AB' : 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215'}}`).join('\n');
const html = `<!doctype html><meta charset="utf-8"><style>${caras}
*{margin:0;box-sizing:border-box} body{width:${W}px;height:${H}px;overflow:hidden;background:#000} canvas{position:absolute;inset:0;width:${W}px;height:${H}px}
#subtitulo{position:absolute;z-index:9;display:flex;justify-content:center;align-items:center;text-align:center;left:${V ? 60 : 260}px;width:${V ? 960 : 1400}px;top:${V ? 1380 : 920}px;height:${V ? 200 : 120}px;font:600 ${V ? 54 : 42}px/1.25 Inter,"Segoe UI",sans-serif}
#subtitulo p{text-wrap:balance} #subtitulo[hidden]{display:none} #subtitulo b{font-weight:inherit}</style><link rel="stylesheet" href="/web/estilo.css">
<script type="importmap">{"imports":{"estilo":"/web/estilo.js","three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<div id="escena"></div><div id="subtitulo" hidden><p dir="auto"></p></div><script type="module">
import * as base from '/web/base.js';
await Promise.all([...document.fonts].map((f) => f.load()));
const estilo = await import('estilo'), escenas = await import('/escenas.js');
if (typeof escenas.dibujar !== 'function') throw new Error('escenas.js debe exportar la función dibujar(t, formato)');
const de = (x) => (typeof x === 'function' ? x(base.FORMATO) : Array.isArray(x) ? x : x?.[base.FORMATO]) ?? null;
window.montaje = { efectos: de(escenas.EFECTOS) ?? [], musica: de(escenas.MUSICA), ambiente: de(escenas.AMBIENTE) ?? [] };
const pinta = (t) => { base.TEXTOS.length = 0; estilo.empezar?.(t); escenas.dibujar(t, base.FORMATO); estilo.acabar?.(t); base.subtitular(t); };
window.verSubtitulo = base.verSubtitulo;
// Una foto o un fotograma de clip que aún no está en memoria se carga y el cuadro se dibuja otra vez.
window.pintar = async (t) => { for (let i = 0; i < 6; i++) { pinta(t); if (!(await base.cargarPendientes())) return; } throw new Error('no se pueden cargar las fotos o clips de material/'); };
window.revisar = () => { const { SUB, W, H } = base, conSub = !document.getElementById('subtitulo').hidden, r = [];
  for (const x of base.TEXTOS) { if (x.x1 < 0 || x.y1 < 0 || x.x0 > W || x.y0 > H) continue;
    if (x.x0 < 4 || x.y0 < 4 || x.x1 > W - 4 || x.y1 > H - 4) r.push('se corta por el borde: «' + x.texto + '»');
    else if (conSub && x.x1 > SUB.x && x.x0 < SUB.x + SUB.w && x.y1 > SUB.y && x.y0 < SUB.y + SUB.h) r.push('pisa los subtítulos: «' + x.texto + '»'); }
  return [...new Set(r)]; };
window.LISTO = true;</script>`;

// Material real descargado: material/fuentes.json = { nombre: { tipo: 'foto' | 'clip', archivo | carpeta, n, fps, w, h } }
const material = () => { const f = path.join(P.trabajo, 'material/fuentes.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };
const dentro = (base, rel) => { const f = path.resolve(base, `.${path.sep}${rel}`); return f.startsWith(path.resolve(base) + path.sep) ? f : null; };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  const dar = (c, tipo) => { r.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' }); r.end(c); };
  if (u === '/') return dar(html, 'text/html; charset=utf-8');
  if (u === '/datos.json') return dar(JSON.stringify({ ...P.datos, ...(P.modo === 'piezas' && { subtitulos: [] }), calidad: P.calidad, fps: P.fps, material: material() }), MIME['.json']);
  const f = u === '/escenas.js' ? path.join(P.trabajo, 'escenas.js') : u.startsWith('/web/') ? dentro(web, u.slice(5)) : u.startsWith('/three/') ? dentro(tres, u.slice(7)) : u.startsWith('/material/') ? dentro(path.join(P.trabajo, 'material'), u.slice(10)) : u.startsWith('/recursos/') ? dentro(path.join(P.trabajo, 'recursos'), u.slice(10)) : null;
  if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  dar(fs.readFileSync(f), MIME[path.extname(f)] ?? 'application/octet-stream');
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const origen = `http://127.0.0.1:${srv.address().port}`;
const abiertos = new Set(), procesos = new Set();
const fallo = (m) => { console.error(`ERROR: ${m}`); for (const p of procesos) p.kill(); setTimeout(() => process.exit(1), 4000); Promise.allSettled([...abiertos].map((b) => b.close())).then(() => process.exit(1)); return new Promise(() => {}); };

async function navegador() {
  const args = ['--enable-gpu', '--ignore-gpu-blocklist', '--font-render-hinting=none', '--force-color-profile=srgb'];
  for (const o of [process.env.UMBRA_NAVEGADOR && { executablePath: process.env.UMBRA_NAVEGADOR }, { channel: 'chrome' }, { channel: 'msedge' }, {}].filter(Boolean)) try { return await chromium.launch({ ...o, args }); } catch { /* el siguiente */ }
  return fallo('no se encuentra Google Chrome ni Microsoft Edge: instala uno de los dos');
}
async function abrir() {
  const b = await navegador(); abiertos.add(b);
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: esc });
  let mal; const roto = new Promise((r) => { mal = r; });
  // Solo lo del proyecto: un vídeo no puede depender de internet.
  await p.route('**/*', (r) => (r.request().url().startsWith(origen) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
  p.on('pageerror', (e) => mal(`escenas.js: ${e.message}\n${(e.stack ?? '').split('\n').slice(1, 5).join('\n').replaceAll(origen, '')}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) console.error(`[página] ${m.text().slice(0, 400)}`); });
  p.on('response', (r) => { if (r.status() >= 400 && !/favicon|estilo\.css/.test(r.url())) mal(`no existe ${r.url().replace(origen, '')}`); });
  await p.goto(origen);
  const e = await Promise.race([p.waitForFunction(() => window.LISTO, null, { timeout: 90000 }).then(() => null, (x) => `la página no arranca: ${x.message}`), roto]);
  if (e) await fallo(e);
  return { b, p };
}
async function foto(p, t) {
  try { await p.evaluate((t) => window.pintar(t), t); } catch (e) { await fallo(`escenas.js falla en el segundo ${t.toFixed(2)} (${P.datos.formato}): ${e.message.replaceAll(origen, '').split('\n').slice(0, 5).join('\n')}`); }
  return p.screenshot({ type: 'jpeg', quality: P.calidad === 'alta' ? 95 : 88 });
}

// Dibuja los fotogramas a…z-1 y los codifica en su propio archivo.
let hechos = 0;
async function rodar(p, a, z, f, extra = []) {
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(P.fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-threads', '3',
    '-preset', esc === 1 ? 'medium' : 'veryfast', '-crf', esc === 1 ? '16' : '22', ...extra, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', f], { stdio: ['pipe', 'inherit', 'inherit'] });
  procesos.add(ff); const fin = new Promise((r) => ff.on('close', r)); ff.stdin.on('error', () => {});
  for (let i = a; i < z; i++) {
    const im = await foto(p, i / P.fps);
    if (ff.exitCode !== null) await fallo('ffmpeg se cerró a mitad del vídeo');
    if (!ff.stdin.write(im)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), fin]);
    if (++hechos % 60 === 0 || hechos === P.n) console.log(`${P.datos.formato} ${P.calidad}: ${hechos}/${P.n} fotogramas`);
  }
  ff.stdin.end(); if (await fin) await fallo('ffmpeg no pudo codificar un tramo'); procesos.delete(ff);
}
const hilos = Math.min(P.hilos ?? 4, Math.max(1, Math.floor(os.cpus().length / 3)));

if (P.modo === 'video') {
  const por = Math.ceil(P.n / hilos), partes = [];
  await Promise.all(Array.from({ length: hilos }, async (_, k) => {
    const a = k * por, z = Math.min(P.n, a + por); if (a >= z) return;
    const f = `${P.salida}.${k}.mp4`; partes[k] = f; const { b, p } = await abrir();
    await rodar(p, a, z, f); await b.close(); abiertos.delete(b);
  }));
  fs.writeFileSync(`${P.salida}.txt`, partes.filter(Boolean).map((f) => `file '${path.basename(f)}'`).join('\n'));
} else if (P.modo === 'piezas') {
  // Cada navegador coge la siguiente pieza libre. Sin fotogramas B, se unen después sin volver a codificar.
  const cola = [...P.piezas];
  await Promise.all(Array.from({ length: Math.min(hilos, cola.length) }, async () => {
    const { b, p } = await abrir();
    for (let x; (x = cola.shift());) await rodar(p, ...x, ['-bf', '0']);
    await b.close(); abiertos.delete(b);
  }));
} else if (P.modo === 'rotulos') {
  const { b, p } = await abrir();
  await p.addStyleTag({ content: 'html,body{background:transparent!important}#escena{display:none!important}' });
  for (const [i, s] of P.rotulos.entries()) {
    await p.evaluate((s) => window.verSubtitulo(s), s);
    await p.screenshot({ type: 'png', omitBackground: true, path: path.join(path.dirname(P.salida), `${String(i).padStart(5, '0')}.png`) });
  }
  await b.close();
} else {
  const { b, p } = await abrir(), r = { montaje: await p.evaluate(() => window.montaje), avisos: [] };
  if (P.modo === 'hoja') for (const [i, t] of P.ts.entries()) {
    fs.writeFileSync(`${P.salida}_${String(i).padStart(3, '0')}.jpg`, await foto(p, t));
    for (const x of await p.evaluate(() => window.revisar())) r.avisos.push([t, x]);
  }
  fs.writeFileSync(`${P.salida}.json`, JSON.stringify(r)); await b.close();
}
srv.close(); srv.closeAllConnections?.();
