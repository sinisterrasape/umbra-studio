// Biblioteca de sonidos contra un Freesound falso (servidor local): npx tsx test/sonidos.test.ts
// Con --real hace además UNA búsqueda y UNA descarga real con la clave guardada en datos/claves.json (no la imprime).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const real = process.argv.includes('--real');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonidos-'));
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };

if (real) {
  // Prueba real mínima: la clave del usuario, 1 resultado, 1 vista previa.
  const claves = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../datos/claves.json'), 'utf8'));
  const k: string = claves.freesound;
  ok('hay clave guardada', !!k);
  const { CATEGORIAS, busquedaDe, descarte } = await import('../src/sonidos/biblioteca.js');
  // Muestra de lo que elegiría en cada categoría (solo búsquedas, sin descargar): 12 peticiones.
  let primero: any;
  for (const cat of CATEGORIAS) {
    const res: any[] = [];
    for (const consulta of cat.busquedas) {
      const r = await fetch(`https://freesound.org/apiv2/search/?${busquedaDe(cat, 1, consulta)}`, { headers: { Authorization: `Token ${k}` } });
      if (!r.ok) { ok(`búsqueda real ${cat.nombre} «${consulta}» → ${r.status}`, false); continue; }
      for (const x of (await r.json()).results ?? []) if (!res.some((y) => y.id === x.id)) res.push(x);
      if (res.filter((x) => !descarte(x, cat)).length >= 8) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    const buenos = res.filter((x) => !descarte(x, cat));
    for (const x of buenos) if (!primero || x.duration < primero.duration) primero = x; // la más corta: baja antes
    console.log(`\n▸ ${cat.nombre}: ${buenos.length}/${res.length} sirven; primeros 8:`);
    for (const x of buenos.slice(0, 8)) console.log(`   · ${x.name} (${Math.round(x.duration)} s)`);
    const fuera = res.filter((x) => descarte(x, cat)).slice(0, 3);
    if (fuera.length) console.log(`   descartados, p. ej.: ${fuera.map((x) => `${x.name} [${descarte(x, cat)}]`).join(' | ')}`);
    ok(`${cat.nombre}: al menos 8 válidos`, buenos.length >= 8);
    await new Promise((r) => setTimeout(r, 300));
  }
  const s = primero;
  ok(`resultado CC0 de ${s?.duration?.toFixed?.(0)} s: «${s?.name}» (licencia ${s?.license})`, /publicdomain\/zero|Creative Commons 0/i.test(String(s?.license)) && s.duration >= 60);
  const mp3 = await fetch(s.previews['preview-hq-mp3']);
  ok(`vista previa sin token → ${mp3.status}`, mp3.ok);
  const destino = path.join(tmp, 'real.mp3');
  fs.writeFileSync(destino, Buffer.from(await mp3.arrayBuffer()));
  const { ejecutar } = await import('../src/util.js');
  const p = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate', '-of', 'default=nw=1', destino]);
  ok(`mp3 real válido (${p.salida.trim().replace(/\n/g, ', ')})`, p.codigo === 0);
  process.exit(fallos ? 1 : 0);
}

const CLAVE = 'a'.repeat(32);
const { ejecutar } = await import('../src/util.js');
const muestra = path.join(tmp, 'muestra.mp3');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:a', 'libmp3lame', '-b:a', '64k', muestra]);
let peticiones = 0;
// 3 resultados por búsqueda y página (ids según la consulta), uno con licencia BY que debe saltarse.
const servidor = http.createServer((req, res) => {
  const u = new URL(req.url!, 'http://x');
  if (u.pathname.startsWith('/previews/')) { res.writeHead(200, { 'content-type': 'audio/mpeg' }); return fs.createReadStream(muestra).pipe(res); }
  peticiones++;
  if (req.headers.authorization !== `Token ${CLAVE}`) { res.writeHead(401); return res.end('{}'); }
  if (u.pathname !== '/apiv2/search/') { res.writeHead(404); return res.end('{}'); }
  const filtro = u.searchParams.get('filter') ?? '';
  if (filtro && u.searchParams.get('sort') !== 'downloads_desc') { res.writeHead(400); return res.end('{}'); }
  if (filtro && (!filtro.includes('license:"Creative Commons 0"') || !filtro.includes('duration:[60 TO 600]') || !filtro.includes('avg_rating:[8 TO 10]') || !filtro.includes('num_ratings:[10 TO *]'))) { res.writeHead(400); return res.end('{}'); }
  const base = (u.searchParams.get('query') ?? '').length * 1000 + Number(u.searchParams.get('page') ?? 1) * 10;
  const port = (servidor.address() as any).port;
  const results = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
    id: base + i, name: i === 3 ? 'Heavy Thunder Strike - no Rain' : i === 6 ? 'Otra cosa' : `Rain waterfall ${base + i}`, username: 'autor', duration: 120.5, channels: 2, avg_rating: i === 4 ? 3.1 : 4.6, num_ratings: i === 5 ? 2 : 40,
    license: i === 1 ? 'http://creativecommons.org/licenses/by/4.0/' : 'http://creativecommons.org/publicdomain/zero/1.0/',
    url: `https://freesound.org/s/${base + i}/`, tags: i === 3 ? ['thunder'] : ['calm'], previews: { 'preview-hq-mp3': `http://127.0.0.1:${port}/previews/${base + i}.mp3` },
  }));
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ count: 30, next: Number(u.searchParams.get('page') ?? 1) < 3 ? 'mas' : null, results }));
});
await new Promise<void>((r) => servidor.listen(0, '127.0.0.1', () => r()));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_FREESOUND_URL: `http://127.0.0.1:${(servidor.address() as any).port}`,
});
const { crearApp } = await import('../src/api/app.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, init)); const texto = await r.text(); return { status: r.status, texto, json: (() => { try { return JSON.parse(texto); } catch { return null; } })() as any }; };
const json = (metodo: string, b: unknown) => ({ method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
async function terminar() {
  const t = Date.now();
  while (Date.now() - t < 30000) { const d = (await pedir('/api/sonidos')).json; if (!d.descarga.activa) return d; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('tiempo agotado');
}

let d = (await pedir('/api/sonidos')).json;
ok('biblioteca vacía, sin clave, 12 categorías (solo naturaleza)', d.total === 0 && d.hayClave === false && d.categorias.length === 12 && d.categorias.every((c: any) => c.tipo === 'naturaleza'));
ok('descargar sin clave → 400', (await pedir('/api/sonidos/descargar', json('POST', {}))).status === 400);
ok('clave con formato malo → 400', (await pedir('/api/sonidos/clave', json('PUT', { clave: 'hola mundo' }))).status === 400);
ok('clave rechazada por Freesound → 400', (await pedir('/api/sonidos/clave', json('PUT', { clave: 'b'.repeat(32) }))).status === 400);
ok('clave buena → 200', (await pedir('/api/sonidos/clave', json('PUT', { clave: CLAVE }))).status === 200);
const resp = await pedir('/api/sonidos');
ok('hayClave y la clave nunca sale en la respuesta', resp.json.hayClave === true && !resp.texto.includes(CLAVE));

ok('descargar 2 de lluvia y cascada → 200', (await pedir('/api/sonidos/descargar', json('POST', { porCategoria: 2, categorias: ['lluvia', 'cascada'] }))).status === 200);
ok('segunda descarga a la vez → 400', (await pedir('/api/sonidos/descargar', json('POST', { porCategoria: 2 }))).status === 400);
d = await terminar();
const cat = JSON.parse(fs.readFileSync(path.join(tmp, 'datos/sonidos/catalogo.json'), 'utf8'));
ok(`4 sonidos (${d.descarga.mensaje})`, d.total === 4 && d.descarga.hechos === 4 && d.descarga.errores.length === 0);
ok('solo CC0 (se saltó el de licencia BY)', cat.sonidos.every((s: any) => s.licencia === 'CC0 1.0' && !String(s.id).endsWith('1')));
ok('se saltó «Heavy Thunder Strike - no Rain» (exclusiones)', cat.sonidos.every((s: any) => !String(s.id).endsWith('3')));
ok('se saltó los mal valorados, con pocos votos o con otro nombre', cat.sonidos.every((s: any) => !/[456]$/.test(s.id) && s.valoracion === 4.6 && s.votos === 40));
ok('archivos en su carpeta y con autor y url', cat.sonidos.every((s: any) => fs.existsSync(path.join(tmp, 'datos/sonidos', s.archivo)) && s.autor && s.url));
ok('por categoría: lluvia 2, cascada 2', d.categorias.find((c: any) => c.id === 'lluvia').cantidad === 2 && d.categorias.find((c: any) => c.id === 'cascada').cantidad === 2);

await pedir('/api/sonidos/descargar', json('POST', { porCategoria: 2, categorias: ['lluvia'] }));
d = await terminar();
const cat2 = JSON.parse(fs.readFileSync(path.join(tmp, 'datos/sonidos/catalogo.json'), 'utf8'));
const ids = cat2.sonidos.map((s: any) => s.id);
ok('ampliar añade 2 nuevos sin repetir (pasa a la página 2)', d.categorias.find((c: any) => c.id === 'lluvia').cantidad === 4 && new Set(ids).size === ids.length);

// Archivo dejado a mano y archivo borrado
fs.mkdirSync(path.join(tmp, 'datos/sonidos/viento'), { recursive: true });
fs.copyFileSync(muestra, path.join(tmp, 'datos/sonidos/viento/mi-viento.mp3'));
fs.rmSync(path.join(tmp, 'datos/sonidos', cat2.sonidos.find((s: any) => s.categoria === 'cascada').archivo));
d = (await pedir('/api/sonidos')).json;
const cat3 = JSON.parse(fs.readFileSync(path.join(tmp, 'datos/sonidos/catalogo.json'), 'utf8'));
const manual = cat3.sonidos.find((s: any) => s.fuente === 'manual');
ok(`archivo a mano catalogado (${manual?.duracion} s, «${manual?.licencia}»)`, !!manual && manual.categoria === 'viento' && manual.duracion > 1);
ok('archivo borrado sale del catálogo', d.categorias.find((c: any) => c.id === 'cascada').cantidad === 1);
ok(`Freesound recibió ${peticiones} peticiones (búsquedas con token)`, peticiones > 0);

ok('quitar clave', (await pedir('/api/sonidos/clave', { method: 'DELETE' })).status === 200 && (await pedir('/api/sonidos')).json.hayClave === false);
servidor.close();
process.exit(fallos ? 1 : 0);
