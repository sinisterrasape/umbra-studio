// Estilos con entrada «medio» (imagen o clip), sin narrador, con opciones propias y fases solo locales.
// Simulador de claude y ffmpeg real: npx tsx test/medio.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'medio-'));
for (const d of ['estilos/bucle/skill', 'estilos/bucle/plantilla', 'estilos/bucle/fases', 'proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'estilos/bucle/plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(tmp, 'estilos/bucle/fases/preparar.md'), 'Escribe analisis.md');
// El script de «prueba» deja constancia de las opciones que leyó de umbra_opciones.json.
fs.writeFileSync(path.join(tmp, 'estilos/bucle/plantilla/leer.mjs'), `import fs from 'node:fs';
const o = JSON.parse(fs.readFileSync('umbra_opciones.json', 'utf8'));
fs.writeFileSync(process.argv[2], JSON.stringify(o.estilo));`);
// El comando local de «preparar» anota qué archivo de entrada encontró.
fs.writeFileSync(path.join(tmp, 'estilos/bucle/plantilla/bucle.mjs'), `import fs from 'node:fs';
fs.writeFileSync('usado.txt', fs.readdirSync('../entrada').filter((f) => f.startsWith('medio.')).join(','));`);
const estiloJson = {
  id: 'bucle', nombre: 'Bucle', descripcion: 'x', skill: 'skill', plantilla: 'plantilla',
  entrada: 'medio', narrador: false, entrega: { formatos: ['horizontal'] },
  opciones: [
    { id: 'duracion', titulo: 'Duración', tipo: 'numero', unidad: 'min', min: 1, max: 600, por_defecto: 90, sugerencias: [{ valor: 60, texto: '1 h' }, { valor: 90, texto: '1 h 30' }] },
    { id: 'audio', titulo: 'Audio', tipo: 'seleccion', por_defecto: 'musica_naturaleza', valores: [{ valor: 'musica_naturaleza', texto: 'Música + naturaleza' }, { valor: 'naturaleza', texto: 'Solo naturaleza' }] },
  ],
  fases: {
    preparar: { titulo: 'Preparar', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/preparar.md', documento: 'analisis.md', local: ['node bucle.mjs'] },
    prueba: { titulo: 'Prueba', recurso: 'cpu', local: ['node leer.mjs opciones_prueba.json', { comando: 'node leer.mjs solo_naturaleza.json', si: 'audio=naturaleza' }], entregables: ['opciones_prueba.json'] },
    entrega: { titulo: 'Entrega', pausa: false, local: ['ffmpeg -y -hide_banner -loop 1 -i ../entrada/medio.png -t 1 -pix_fmt yuv420p out.mp4'], verificar: 'ffprobe -v error out.mp4', entregables: ['out.mp4'] },
  },
};
fs.writeFileSync(path.join(tmp, 'estilos/bucle/estilo.json'), JSON.stringify(estiloJson));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), FAKE_PROMPTS: '1',
});
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const { validarEstilo } = await import('../src/estilos/cargador.js');
const { cumple, normalizarOpciones, resumenOpciones } = await import('../src/proyectos/opciones.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, init)); return { status: r.status, json: await r.json().catch(() => null) as any }; };
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
async function esperar(id: string, cond: (d: any) => boolean, ms = 60000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const d = (await pedir(`/api/proyectos/${id}`)).json;
    if (cond(d)) return d;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('tiempo agotado');
}
const faseDe = (d: any, n: string) => d.fases.find((f: any) => f.nombre === n);

// --- Validación de la ficha ---
const sd = path.join(tmp, 'estilos/bucle');
ok('ficha válida (fases sin modelo, opciones, entrada medio)', validarEstilo(estiloJson as any, sd).length === 0);
const malo = (cambio: any) => validarEstilo({ ...estiloJson, ...cambio } as any, sd);
ok('fase local sin comandos → error', malo({ fases: { x: { titulo: 'X' } } }).some((e) => e.includes('solo local')));
ok('fase local con instrucciones → error', malo({ fases: { x: { instrucciones: 'fases/preparar.md', local: ['a'] } } }).some((e) => e.includes('solo local')));
ok('condición con opción no declarada → error', malo({ fases: { x: { local: [{ comando: 'a', si: 'color=rojo' }] } } }).some((e) => e.includes('no declara')));
ok('por_defecto fuera de valores → error', malo({ opciones: [{ id: 'a', titulo: 'A', tipo: 'seleccion', por_defecto: 'z', valores: [{ valor: 'b', texto: 'B' }] }] }).length > 0);
ok('entrada desconocida → error', malo({ entrada: 'audio' }).length > 0);

// --- Opciones ---
const info = { formatos: ['horizontal'] as ('horizontal' | 'vertical')[], narrador: false, campos: estiloJson.opciones as any };
const o = normalizarOpciones({ estilo: { audio: 'naturaleza' } }, info);
ok('valores por defecto de los campos que faltan', o.estilo?.duracion === 90 && o.estilo?.audio === 'naturaleza');
ok('sin narrador → sin idiomas adicionales', Object.keys(normalizarOpciones({ extras: { en: { horizontal: true, vertical: false, subtitulos: true, metadatos: true } } }, info).extras).length === 0);
let lanzo = false;
try { normalizarOpciones({ estilo: { duracion: 0 } }, info); } catch { lanzo = true; }
ok('número fuera de rango → error', lanzo);
lanzo = false;
try { normalizarOpciones({ estilo: { audio: 'rock' } }, info); } catch { lanzo = true; }
ok('selección no válida → error', lanzo);
ok('condición opción=valor', cumple('audio=naturaleza', o) && !cumple('!audio=naturaleza', o) && !cumple('audio=musica_naturaleza', o));
const res = resumenOpciones(o, info);
ok('resumen sin voz y con las opciones propias', !res.includes('Voz del narrador') && res.includes('Duración: 90 min') && res.includes('Solo naturaleza'));

// --- Flujo completo por la API ---
const imagen = path.join(tmp, 'fuente.png');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360', '-frames:v', '1', imagen]);
ok('link en estilo «medio» → 400', (await post('/api/proyectos', { estilo: 'bucle', origen: 'https://youtu.be/x' })).status === 400);
ok('archivo .txt en estilo «medio» → 400', (await post('/api/proyectos', { estilo: 'bucle', origen: path.join(tmp, 'a.txt') })).status === 400);
const p = (await post('/api/proyectos', { estilo: 'bucle', origen: imagen, opciones: { estilo: { duracion: 120, audio: 'naturaleza' } } })).json;
ok(`proyecto creado ${p.id}`, !!p.id);
let d = await esperar(p.id, (d) => faseDe(d, 'preparar').estado === 'esperando');
ok(`entrada medio: «${faseDe(d, 'entrada').mensaje}»`, faseDe(d, 'entrada').estado === 'hecha' && /Imagen de 640×360/.test(faseDe(d, 'entrada').mensaje));
const entrada = path.join(tmp, 'proyectos', p.id, 'entrada');
ok('entrada: medio.png, vista.jpg y RESUMEN.md (sin fotogramas ni audio)', ['medio.png', 'vista.jpg', 'RESUMEN.md'].every((f) => fs.existsSync(path.join(entrada, f))) && !fs.existsSync(path.join(entrada, 'audio.wav')) && !fs.existsSync(path.join(entrada, 'fotogramas')));
ok('detalle: narrador false, campos y entrada medio', d.narrador === false && d.campos.length === 2 && d.entrada === 'medio');
const trabajo = path.join(tmp, 'proyectos', p.id, 'trabajo');
const prompts = () => fs.readFileSync(path.join(trabajo, 'prompts.log'), 'utf8');
ok('Claude recibe las opciones propias y no la voz', prompts().includes('Duración: 120 min') && !prompts().includes('Voz del narrador'));
ok('umbra_opciones.json → estilo', JSON.parse(fs.readFileSync(path.join(trabajo, 'umbra_opciones.json'), 'utf8')).estilo.duracion === 120);

await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar(p.id, (d) => faseDe(d, 'prueba').estado === 'esperando');
ok('fase solo local: no llamó a Claude (sin sesión ni rondas)', !faseDe(d, 'prueba').sesion_id && faseDe(d, 'prueba').rondas === 0);
ok('comando condicional audio=naturaleza ejecutado', fs.existsSync(path.join(trabajo, 'solo_naturaleza.json')));

// Cambiar opciones en una fase solo local → se repiten sus comandos (sin Claude)
fs.rmSync(path.join(trabajo, 'solo_naturaleza.json'));
const c = await pedir(`/api/proyectos/${p.id}/opciones`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...d.opciones, estilo: { duracion: 60, audio: 'musica_naturaleza' } }) });
ok('cambiar opciones en fase local → rehecha', c.status === 200 && c.json.rehecha === 'prueba');
d = await esperar(p.id, (d) => !d.trabajando && faseDe(d, 'prueba').estado === 'esperando');
ok('el script leyó las opciones nuevas y saltó el condicional', JSON.parse(fs.readFileSync(path.join(trabajo, 'opciones_prueba.json'), 'utf8')).duracion === 60 && !fs.existsSync(path.join(trabajo, 'solo_naturaleza.json')));

// Pedir cambios en una fase solo local → lo hace la última fase con Claude (misma sesión) y se repite desde ahí
const sesion = faseDe(d, 'preparar').sesion_id;
ok('pedir cambios en fase local → 200', (await post(`/api/proyectos/${p.id}/cambios`, { texto: 'Más lluvia' })).status === 200);
d = await esperar(p.id, (d) => !d.trabajando && faseDe(d, 'preparar').estado === 'esperando' && faseDe(d, 'preparar').rondas === 2);
ok('vuelve a «preparar» con --resume y «prueba» queda pendiente', faseDe(d, 'preparar').sesion_id === sesion && faseDe(d, 'prueba').estado === 'pendiente' && prompts().includes('Más lluvia'));

await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar(p.id, (d) => faseDe(d, 'prueba').estado === 'esperando');
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar(p.id, (d) => d.proyecto.estado === 'terminado' || faseDe(d, 'entrega').estado === 'error');
ok(`entrega solo local con verificar → terminado${faseDe(d, 'entrega').mensaje ? ` (${faseDe(d, 'entrega').mensaje.slice(0, 120)})` : ''}`, d.proyecto.estado === 'terminado' && faseDe(d, 'entrega').entregables[0].existe);
ok('opciones bloqueadas tras aprobar la prueba', d.opcionesEditables === false);

// Subida desde el navegador de una imagen
const p2 = (await post('/api/proyectos', { estilo: 'bucle', subida: true })).json;
const rTxt = await app.fetch(new Request(`http://localhost/api/proyectos/${p2.id}/archivo`, { method: 'PUT', body: 'hola', headers: { 'x-nombre': 'notas.txt' } }));
ok('subida .txt → 400', rTxt.status === 400);
const rImg = await app.fetch(new Request(`http://localhost/api/proyectos/${p2.id}/archivo`, { method: 'PUT', body: fs.readFileSync(imagen), headers: { 'x-nombre': 'fuente.png' } }));
ok('subida .png → 200', rImg.status === 200);
d = await esperar(p2.id, (d) => faseDe(d, 'entrada').estado !== 'pendiente' && faseDe(d, 'entrada').estado !== 'en_curso');
ok('entrada de la subida hecha', faseDe(d, 'entrada').estado === 'hecha');

// Cambiar la imagen o el clip en un proyecto ya creado
d = await esperar(p2.id, (d) => !d.trabajando && faseDe(d, 'preparar').estado === 'esperando');
ok('detalle.medio = la imagen subida', d.medio === 'entrada/medio.png');
const clip = path.join(tmp, 'clip.mp4'), clip2 = path.join(tmp, 'clip2.mp4'), largo = path.join(tmp, 'largo.mp4');
for (const [f, seg, tam] of [[clip, 2, '640x360'], [clip2, 3, '320x180'], [largo, 14, '320x180']] as const) await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', `testsrc2=size=${tam}:rate=30`, '-t', String(seg), '-pix_fmt', 'yuv420p', f]);
const cambiar = (id: string, f: string, nombre = path.basename(f)) => pedir(`/api/proyectos/${id}/medio`, { method: 'PUT', body: fs.readFileSync(f), headers: { 'x-nombre': nombre } });
const ent2 = path.join(tmp, 'proyectos', p2.id, 'entrada'), trab2 = path.join(tmp, 'proyectos', p2.id, 'trabajo');
const llamadas = () => fs.readFileSync(path.join(trab2, 'prompts.log'), 'utf8').length;
const antes = llamadas();
const malLargo = await cambiar(p2.id, largo);
ok('clip de 14 s → 400 y la imagen anterior sigue', malLargo.status === 400 && /14\.0 s/.test(malLargo.json.error) && fs.existsSync(path.join(ent2, 'medio.png')) && !fs.existsSync(path.join(ent2, '../entrada_nueva')));
ok('cambiar por un .txt → 400', (await cambiar(p2.id, clip, 'a.txt')).status === 400);
ok('imagen → clip: 200', (await cambiar(p2.id, clip)).json?.rehecha === 'preparar');
d = await esperar(p2.id, (d) => !d.trabajando && faseDe(d, 'preparar').estado === 'esperando');
ok('solo queda el clip y los comandos locales lo usan', d.medio === 'entrada/medio.mp4' && fs.readFileSync(path.join(trab2, 'usado.txt'), 'utf8') === 'medio.mp4' && !fs.existsSync(path.join(ent2, 'subida.png')));
ok('el mensaje de la entrada describe el clip', /Clip de 2\.0 s/.test(faseDe(d, 'entrada').mensaje));
ok('no se llamó a Claude', llamadas() === antes && faseDe(d, 'preparar').rondas === 1);
await post(`/api/proyectos/${p2.id}/aprobar`);
await esperar(p2.id, (d) => !d.trabajando && faseDe(d, 'prueba').estado === 'esperando');
// Con el clip anterior abierto (la web lo está reproduciendo)
const abierto = fs.openSync(path.join(ent2, 'medio.mp4'), 'r');
const rc = await cambiar(p2.id, clip2);
fs.closeSync(abierto);
ok(`clip → clip en la prueba, con el viejo abierto${rc.json?.error ? ` (${rc.json.error})` : ''}`, rc.status === 200);
d = await esperar(p2.id, (d) => !d.trabajando && faseDe(d, 'preparar').estado === 'esperando');
ok('vuelve a «preparar» y «prueba» queda pendiente', d.proyecto.fase_actual === 'preparar' && faseDe(d, 'prueba').estado === 'pendiente' && fs.readFileSync(path.join(ent2, 'RESUMEN.md'), 'utf8').includes('320×180'));
ok('tras aprobar la prueba ya no se puede cambiar', (await cambiar(p.id, clip)).status === 400);
await new Promise((r) => setTimeout(r, 1500));
console.log(fallos ? `${fallos} fallos` : 'todo bien');
process.exit(fallos ? 1 : 0);
