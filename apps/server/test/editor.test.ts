// Editor del vídeo de prueba, con el motor de verdad y la IA simulada: npx tsx test/editor.test.ts [estilo] (por defecto, plano-tecnico; también un Stickman)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.resolve(aqui, '../../..'), estiloId = process.argv[2] ?? 'plano-tecnico';
const datosReales = process.env.PLATAFORMA_DATOS_REAL ?? path.join(raiz, 'datos'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-editor-'));
fs.mkdirSync(path.join(tmp, 'datos'));
fs.symlinkSync(path.join(datosReales, 'skills'), path.join(tmp, 'datos/skills'), 'junction');
const iaOrden = path.join(tmp, 'ia.json');
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_ESTILOS: path.join(raiz, 'estilos'), PLATAFORMA_CLAUDE_FAKE: path.join(aqui, 'claude-editor.mjs'), FAKE_EDITOR: iaOrden });
const { crearApp } = await import('../src/api/app.js'), motor = await import('../src/proyectos/motor.js'), ed = await import('../src/proyectos/edicion.js');
const app = crearApp();
let mal = 0;
const ok = (n: string, c: unknown, x?: unknown) => { if (!c) { mal++; process.exitCode = 1; } console.log(`${c ? '✔' : '✖'} ${n}`, !c && x !== undefined ? x : ''); };
const pedir = async (r: string, metodo = 'GET', cuerpo?: unknown) => { const x = await app.request(`/api/proyectos/${id}/edicion${r}`, { method: metodo, ...(cuerpo !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }) }); return { s: x.status, d: (await x.json().catch(() => ({}))) as any }; };
const hasta = async (n: string, estados: string[]) => { for (let i = 0; i < 1200; i++) { const f = motor.fases(id).find((x) => x.nombre === n)!; if (estados.includes(f.estado) && !motor.trabajando(id)) return f; await new Promise((r) => setTimeout(r, 250)); } throw new Error(`«${n}» no termina`); };
const quieto = async () => { for (let i = 0; i < 1200 && motor.trabajando(id); i++) await new Promise((r) => setTimeout(r, 100)); return ed.leer(id); };
const huella = (f: string) => createHash('sha1').update(fs.readFileSync(f)).digest('hex');

const id = motor.crearProyecto({ estilo: estiloId, titulo: 'Editor', origen: 'Una idea', opciones: { formatos: { horizontal: true, vertical: false }, estilo: { duracion: 10 } } as any }).id;
const t = path.join(motor.proyecto(id)!.carpeta, 'trabajo'), out = path.join(t, 'out/edicion/horizontal');
ok('sin prueba no se puede editar', ed.situacion(id) === 'sin_prueba' && (await pedir('', 'PUT', { rev: 0, formato: 'horizontal', montaje: {} })).s === 400);
await hasta('guion', ['esperando', 'error']); motor.aprobar(id);
const f0 = await hasta('prueba', ['esperando', 'error']);
ok('la prueba termina y se puede editar', f0.estado === 'esperando' && ed.situacion(id) === 'listo', f0.mensaje);
const e0 = (await pedir('')).d, b = e0.formatos[0].base as import('../src/proyectos/edicion.js').Base;
const piezas = () => fs.readdirSync(path.join(out, 'piezas')).map((f) => huella(path.join(out, 'piezas', f)));
const video = path.join(t, 'out/video_baja.mp4'), dura = (v: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).toString());
let rev = 0;
const guardar = async (m: unknown) => { const r = await pedir('', 'PUT', { rev, formato: 'horizontal', montaje: m }); if (r.s === 200) rev = r.d.rev; return r; };
const montar = async () => { await pedir('/montar', 'POST', { formato: 'horizontal' }); return quieto(); };

// ---------- subtítulos ----------
const antes = piezas(), v0 = huella(video), subs = b.subtitulos.map((s, i) => ({ ...s, i }));
subs[1] = { ...subs[1], texto: 'Texto del editor', tiempos: undefined };
ok('guarda el montaje y sube la revisión', (await guardar({ subtitulos: subs, estiloSub: { dy: -100, escala: 1.3, color: '#ffee00' } })).s === 200 && rev === 1);
ok('una ventana con lo viejo no pisa lo nuevo', /otra ventana/.test((await pedir('', 'PUT', { rev: 0, formato: 'horizontal', montaje: {} })).d.error));
for (const [n, m] of Object.entries({ 'un tiempo imposible': { subtitulos: [{ ...subs[0], fin: 999 }] }, 'un color raro': { estiloSub: { color: 'red;}' } }, 'una imagen de fuera': { encima: [{ id: 'a', tipo: 'imagen', archivo: '../../guion.json', inicio: 0, fin: 1, x: 1, y: 1, w: 50, h: 50 }] }, 'un sonido que no existe': { efectos: { nuevos: [{ id: 'a', t: 1, sonido: '../x', vol: 1 }] } }, 'clips repetidos': { clips: [[0, 3], [2, 5]] } })) ok(`rechaza ${n}`, (await guardar(m)).s === 400);
ok('sabe que la prueba está por poner al día', ed.leer(id).formatos[0].porAplicar);
let e = await montar();
ok('la prueba lleva el subtítulo cambiado', !e.fallo && !e.formatos[0].porAplicar && huella(video) !== v0, e.fallo);
const p1 = piezas(), cambian = antes.filter((x, i) => x !== p1[i]).length;
ok(b.separables ? 'sin volver a dibujar ninguna pieza' : 'dibujando solo las piezas de ese subtítulo', b.separables ? cambian === 0 : cambian > 0 && cambian < antes.length, cambian);
ok('la página de la capa y sus archivos se sirven; los de fuera, no', (await app.request(`/api/proyectos/${id}/edicion/capa/horizontal`)).status === 200 && (await app.request(`/api/proyectos/${id}/edicion/web/capa.js`)).status === 200 && (await app.request(`/api/proyectos/${id}/edicion/web/..%2Fconfig.json`)).status === 404);

// ---------- entrega ----------
const srt = () => execFileSync('python', ['-c', "import zipfile,sys;sys.stdout.reconfigure(encoding='utf8');z=zipfile.ZipFile(sys.argv[1]);print(z.read([n for n in z.namelist() if n.endswith('.srt')][0]).decode())", path.join(t, 'out/Entrega_Final.zip')], { encoding: 'utf8' });
motor.aprobar(id);
const f1 = await hasta('entrega', ['hecha', 'error']);
ok('la entrega sale con el subtítulo del editor', f1.estado === 'hecha' && srt().includes('Texto del editor'), f1.mensaje);
ok('aprobado: hay que volver a abrirlo para editar', ed.situacion(id) === 'cerrado' && (await guardar({})).s === 400);
const rondas = f1.rondas;
ok('se puede volver a abrir', (await pedir('/reabrir', 'POST', {})).s === 200 && ed.situacion(id) === 'listo');

motor.aprobar(id);
const f2 = await hasta('entrega', ['hecha', 'error']);
ok('al aprobar otra vez se repite la entrega sin gastar IA', f2.estado === 'hecha' && f2.rondas === rondas, f2.mensaje);

// ---------- proyecto de antes del editor ----------
await pedir('/reabrir', 'POST', {});
fs.rmSync(path.join(t, 'motor/edicion.py')); fs.rmSync(path.join(t, 'out/edicion'), { recursive: true });
ok('un proyecto con el motor viejo se detecta', ed.situacion(id) === 'viejo');
await pedir('/actualizar', 'POST', {});
const f3 = await hasta('prueba', ['esperando', 'error']);
ok('y se pone al día sin IA', f3.estado === 'esperando' && ed.situacion(id) === 'listo' && !fs.existsSync(path.join(t, 'edicion/ordenes.json')), f3.mensaje);
console.log(mal ? `\n${mal} fallos · ${tmp}` : '\nTodo bien');
if (!mal) try { fs.rmSync(path.join(tmp, 'datos/skills')); fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* la base sigue abierta */ }
process.exit(mal ? 1 : 0);
