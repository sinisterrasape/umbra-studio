// Catálogo de voces y voces clonadas: API, permisos, caché, borrado protegido y los tres generadores de voz de los
// estilos hablando con un clon (motor simulado, ffmpeg y Python reales): npx tsx test/clones.test.ts
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { serve } from '@hono/node-server';

const dir = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(dir, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clones-'));
const PUERTO = 4391;
for (const d of ['proyectos', 'datos', 'estilos/prueba/fases', 'estilos/prueba/skill', 'estilos/prueba/plantilla']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'estilos/prueba/fases/a.md'), 'Nada');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/estilo.json'), JSON.stringify({ id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', entrada: 'idea', fases: { guion: { titulo: 'Guion', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md' } } }));
const registro = path.join(tmp, 'clonador.log');
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_PORT: String(PUERTO),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), UMBRA_CLONADOR_FALSO: path.join(dir, 'clonador-falso.mjs'), CLONADOR_LOG: registro, PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1',
});
const { crearApp } = await import('../src/api/app.js');
const { soltar } = await import('../src/voces/motor.js');
const app = crearApp();
const servidor = serve({ fetch: app.fetch, port: PUERTO, hostname: '127.0.0.1' });
const llamar = async (ruta: string, metodo = 'GET', b?: unknown, cab: Record<string, string> = {}) => {
  const r = await app.fetch(new Request(`http://localhost${ruta}`, { method: metodo, headers: { 'content-type': 'application/json', ...cab }, body: b === undefined ? undefined : b instanceof Uint8Array ? b as BodyInit : JSON.stringify(b) }));
  return { status: r.status, datos: await r.json().catch(() => null) as any };
};
let fallos = 0;
const ok = (n: string, c: unknown) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const dichos = () => fs.readFileSync(registro, 'utf8').split('\n').filter((l) => l.includes('"decir"')).length;

const voces = (await llamar('/api/voces')).datos;
const recomendadas = (await llamar('/api/idiomas')).datos.idiomas.flatMap((i: any) => i.voces.map((v: any) => v.id));
ok(`catálogo: ${voces.voces.length} voces, con todas las recomendadas`, voces.voces.length > 100 && recomendadas.every((id: string) => voces.voces.some((v: any) => v.id === id)));
ok('cada voz lleva tono, ritmo, entonación e idiomas', voces.voces.every((v: any) => v.tono && v.ritmo && v.entonacion && v.idiomas.length));

const g = (await llamar('/api/clones/grabacion', 'POST', new Uint8Array(2000))).datos;
ok('la grabación se revisa y no se guarda entera', /^clon-/.test(g.id) && !fs.existsSync(path.join(tmp, 'datos/voces/clones', g.id, 'original')));
ok('sin guardar no aparece ni habla', (await llamar('/api/voces')).datos.clones.length === 0 && (await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto: 'hola', idioma: 'es' })).status === 400);
ok('sin permiso → 400', (await llamar(`/api/clones/${g.id}`, 'PUT', { nombre: 'Yo', genero: 'mujer' })).status === 400);
ok('otra web → 403', (await llamar('/api/clones/grabacion', 'POST', new Uint8Array(9), { origin: 'https://otra.example' })).status === 403);
ok('id con ruta → 4xx', (await llamar('/api/clones/..%2F..%2Fdatos', 'DELETE')).status >= 400);
ok('guardar', (await llamar(`/api/clones/${g.id}`, 'PUT', { nombre: 'Yo', genero: 'mujer', permiso: true })).status === 200 && (await llamar('/api/voces')).datos.clones[0]?.nombre === 'Yo');

const a = (await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto: 'Hola a todos.', idioma: 'es' })).datos;
const n = dichos();
const b = (await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto: 'Hola  a todos. ', idioma: 'es' })).datos;
ok('habla, y lo repetido sale de la caché', a.palabras.length === 3 && a.ruta === b.ruta && dichos() === n);
ok('el audio se sirve; otros archivos no', (await app.fetch(new Request(`http://localhost/api/clones/${g.id}/audio/${a.archivo}`))).status === 200 && (await llamar(`/api/clones/${g.id}/audio/ficha.json`)).status === 404);
const f = await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto: 'FALLA', idioma: 'es' });
ok('un fallo del motor llega con su mensaje y no lo bloquea', f.status === 400 && /simulado/.test(f.datos.error) && (await llamar(`/api/clones/${g.id}/decir`, 'POST', { texto: 'Sigo aquí', idioma: 'es' })).status === 200);

const p = await llamar('/api/proyectos', 'POST', { estilo: 'prueba', origen: 'Una idea', titulo: 'Con mi voz', opciones: { idioma: 'es', voz: g.id, horizontal: true, vertical: false, extras: { en: { horizontal: true, vertical: false, subtitulos: true, metadatos: false } } } });
const { archivoOpciones, leerOpciones } = await import('../src/proyectos/opciones.js');
const o = archivoOpciones(leerOpciones(JSON.stringify({ idioma: 'es', voz: g.id, horizontal: true, vertical: false, extras: { en: { horizontal: true, vertical: false, subtitulos: true, metadatos: false } } }))) as any;
ok('un vídeo puede usar la voz clonada, sin acelerar; los doblajes, no', p.status === 200 && o.voz === g.id && o.velocidad === '+0%' && o.idiomas.en.voz.startsWith('en-'));
ok('voz multilingüe válida en otro idioma; una normal, no', leerOpciones(JSON.stringify({ idioma: 'es', voz: 'en-US-AndrewMultilingualNeural' })).voz.includes('Andrew') && (await llamar('/api/proyectos', 'POST', { estilo: 'prueba', origen: 'x', opciones: { idioma: 'fr', voz: 'es-MX-JorgeNeural' } })).status === 400);
const d = await llamar(`/api/clones/${g.id}`, 'DELETE');
ok('no se borra si un proyecto la usa, y dice cuál', d.status === 400 && /Con mi voz/.test(d.datos.error));

// Los generadores reales de los estilos, cada uno en su carpeta de trabajo.
const py = (cwd: string, args: string[]) => promisify(execFile)('python', args, { cwd, env: process.env, encoding: 'utf8' }).then((r) => r.stdout, (e) => { console.log(String(e.stderr || e).slice(-900)); return ''; });
const T = (x: string) => { const c = path.join(tmp, x); fs.mkdirSync(c, { recursive: true }); fs.writeFileSync(path.join(c, 'umbra_opciones.json'), JSON.stringify(o)); return c; };
const leer = (c: string, r: string) => JSON.parse(fs.readFileSync(path.join(c, r), 'utf8'));
const [cien, anima, stick] = [T('100'), T('anima'), T('stick')];
for (const [c, s] of [[cien, 'estilos/100vs100/skill/100vs100/template/scripts'], [anima, 'estilos/animatomia/skill/animatomia/template/scripts']]) { fs.cpSync(path.join(raiz, s), path.join(c, 'scripts'), { recursive: true }); fs.mkdirSync(path.join(c, 'public/audio'), { recursive: true }); }
fs.cpSync(path.join(raiz, 'estilos/_comun/stickman/plantilla/motor'), path.join(stick, 'motor'), { recursive: true });
fs.writeFileSync(path.join(cien, 'public/audio/main_language.json'), JSON.stringify({ code: 'es', voice: g.id, rate: '+0%' }));
fs.writeFileSync(path.join(cien, 'public/audio/guion.json'), JSON.stringify([{ id: 0, text: 'Uno dos tres cuatro' }]));
fs.writeFileSync(path.join(anima, 'public/audio/guion.json'), JSON.stringify([{ id: 'a', texto: 'Uno dos tres cuatro' }]));
await Promise.all([py(cien, ['scripts/gen_voice.py']), py(anima, ['scripts/gen_voz.py'])]);
ok('100 vs 100 narra con el clon', Math.abs(leer(cien, 'public/audio/voz.json')[0].duration - 2) < 0.2);
ok('Animatomía narra con el clon', Math.abs(leer(anima, 'public/audio/voz.json').a.duracion - 2) < 0.2);
const h = JSON.parse((await py(stick, ['-c', `import sys,json; sys.path.insert(0,'motor'); import nucleo; print(json.dumps([[str(w),d,p] for w,d,p in nucleo.hablar(['Uno dos tres cuatro','Cinco seis'],'${g.id}',8,[None,'energia'])]))`])) || '[]');
ok('Stickman narra con el clon, con ritmo, tono y tiempos por palabra', h.length === 2 && h[0][2].length === 4 && h[0][2][3][2] === 'cuatro' && Math.abs(h[0][2][3][0] - 1.5 / 1.08) < 0.06 && Math.abs(h[1][2][1][0] - 0.5 / 1.2) < 0.06);

soltar();
servidor.close();
console.log(fallos ? `${fallos} fallos` : 'Todo bien');
process.exit(fallos ? 1 : 0);
