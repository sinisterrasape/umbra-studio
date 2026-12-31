// Clonación de verdad, en Windows o en Mac: instala con el botón lo que falte, clona una voz de Microsoft y le hace decir dos frases.
// Descarga varios GB la primera vez: npx tsx test/clonar-real.test.ts <carpeta del motor> [carpeta para los audios]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [base, salida] = process.argv.slice(2, 4).map((x) => path.resolve(x));
if (!base) { console.error('Falta la carpeta del motor'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clonar-'));
Object.assign(process.env, { PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), UMBRA_CLONACION: base, PYTHONIOENCODING: 'utf-8' });
const { crearApp } = await import('../src/api/app.js');
const { soltar } = await import('../src/voces/motor.js');
const app = crearApp();
const llamar = async (ruta: string, metodo = 'GET', b?: unknown) => {
  const r = await app.fetch(new Request(`http://localhost${ruta}`, { method: metodo, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : b instanceof Uint8Array ? b as BodyInit : JSON.stringify(b) }));
  const d = await r.json() as any;
  if (!r.ok) throw new Error(`${ruta}: ${d.error}`);
  return d;
};
let fallos = 0;
const ok = (n: string, c: unknown) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const t0 = Date.now(), s = (t = t0) => ((Date.now() - t) / 1000).toFixed(1);

let e = await llamar('/api/clonacion');
console.log(`${e.equipo.nombre} · unos ${e.equipo.gb} GB · ${e.instalada ? 'ya instalada' : 'sin instalar'}`);
if (!e.instalada) {
  await llamar('/api/clonacion/instalar', 'POST', {});
  const vistos = new Set<string>(), trozos = new Set<number>();
  while ((e = await llamar('/api/clonacion')).avance) {
    const a = e.avance, k = `${a.paso}`;
    if (!vistos.has(k)) { vistos.add(k); console.log(`  ${s()} s · paso ${a.paso}: ${a.texto}`); }
    if (a.fraccion !== null) trozos.add(Math.floor(a.fraccion * 10));
    await new Promise((r) => setTimeout(r, 500));
  }
  if (e.error) { console.error(`✘ ${e.error}`); process.exit(1); }
  const gb = (d: string): number => fs.readdirSync(d, { withFileTypes: true }).reduce((n, x) => n + (x.isDirectory() ? gb(path.join(d, x.name)) : x.isFile() ? fs.statSync(path.join(d, x.name)).size : 0), 0);
  console.log(`  ${s()} s en total · ocupa ${(gb(base) / 1e9).toFixed(1)} GB · carpetas: ${fs.readdirSync(base).join(', ')}`);
  ok(`instalada, con los pasos a la vista (${vistos.size}) y la barra avanzando (${[...trozos].join(' ')})`, e.instalada && vistos.size >= 2 && trozos.size > 2);
}

// Actualizar de verdad: la ficha dice que hay una versión vieja, con otro modelo. Con «actualizar» como tercer dato.
if (process.argv[4] === 'actualizar') {
  const t = Date.now(), m = path.join(base, 'motor.json');
  fs.writeFileSync(m, JSON.stringify({ version: 0, modelo: 'viejo', completa: true }));
  ok('ofrece actualizar', (await llamar('/api/clonacion')).nueva);
  await llamar('/api/clonacion/instalar', 'POST', {});
  while ((e = await llamar('/api/clonacion')).avance) await new Promise((r) => setTimeout(r, 500));
  ok(`actualizada en ${s(t)} s sin bajar lo que ya estaba${e.error && `: ${e.error}`}`, e.instalada && !e.nueva && !e.error);
}

const LEIDO = 'Hola, esta es mi voz, tal y como suena cuando cuento una historia. Hace muchos años, un viajero cruzó el desierto con una vieja brújula, un poco de agua y ninguna prisa. Nadie sabía qué buscaba, ni siquiera él.';
const mp3 = path.join(tmp, 'leido.mp3');
execFileSync('python', ['-m', 'edge_tts', '--voice', 'es-MX-JorgeNeural', '--text', LEIDO, '--write-media', mp3]);
const g = await llamar('/api/clones/grabacion', 'POST', new Uint8Array(fs.readFileSync(mp3)));
await llamar(`/api/clones/${g.id}`, 'PUT', { nombre: 'Prueba', genero: 'hombre', permiso: true });
for (const [idioma, texto] of [['es', '¿Sabías que el pulpo tiene tres corazones? Dos bombean la sangre hacia las branquias, y el tercero la reparte por todo el cuerpo.'], ['en', 'The old lighthouse had been dark for years, until one night somebody turned it on again.']] as const) {
  const t = Date.now(), d = await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto, idioma });
  const f = Buffer.from(await (await app.fetch(new Request(`http://localhost/api/clones/${g.id}/audio/${d.archivo}`))).arrayBuffer());
  const dura = d.palabras.at(-1)[1];
  if (salida) { fs.mkdirSync(salida, { recursive: true }); fs.writeFileSync(path.join(salida, `${process.platform}-${idioma}.wav`), f); fs.copyFileSync(mp3, path.join(salida, 'original.mp3')); }
  ok(`${idioma}: ${dura.toFixed(1)} s de voz en ${s(t)} s, se entiende (${d.fiel}) y ${d.palabras.length} palabras con su tiempo`, f.length > 50_000 && dura > 3 && dura < 25 && d.palabras.length === texto.split(' ').length && d.fiel >= 0.8);
}
soltar();
console.log(fallos ? `${fallos} fallos` : 'Todo bien');
process.exit(fallos ? 1 : 0);
