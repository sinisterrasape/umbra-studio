// Editor del vídeo de prueba, con el motor de verdad y la IA simulada: npx tsx test/editor.test.ts [estilo] [sonido | encima | ia | voz | doblaje] [vertical]
// Por defecto, plano-tecnico y todo. También vale un Stickman. Los trozos se pueden pasar a la vez.
import { execFileSync, spawnSync } from 'node:child_process';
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
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_ESTILOS: path.join(raiz, 'estilos'), PLATAFORMA_CLAUDE_FAKE: path.join(aqui, 'claude-editor.mjs'), FAKE_EDITOR: iaOrden, FAKE_PROMPTS: '1' });
const { crearApp } = await import('../src/api/app.js'), motor = await import('../src/proyectos/motor.js'), ed = await import('../src/proyectos/edicion.js');
const app = crearApp(), parte = process.argv[3], toca = (p: string) => !parte || parte === p;
const F = process.argv[4] === 'vertical' ? 'vertical' : 'horizontal', [AN, AL] = F === 'vertical' ? [1080, 1920] : [1920, 1080], VIDEO = F === 'vertical' ? 'short' : 'video';
let mal = 0;
const ok = (n: string, c: unknown, x?: unknown) => { if (!c) { mal++; process.exitCode = 1; } console.log(`${c ? '✔' : '✖'} ${n}`, !c && x !== undefined ? x : ''); };
const pedir = async (r: string, metodo = 'GET', cuerpo?: unknown) => { const x = await app.request(`/api/proyectos/${id}/edicion${r}`, { method: metodo, ...(cuerpo !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }) }); return { s: x.status, d: (await x.json().catch(() => ({}))) as any }; };
const hasta = async (n: string, estados: string[]) => { for (let i = 0; i < 1200; i++) { const f = motor.fases(id).find((x) => x.nombre === n)!; if (estados.includes(f.estado) && !motor.trabajando(id)) return f; await new Promise((r) => setTimeout(r, 250)); } throw new Error(`«${n}» no termina`); };
const quieto = async () => { for (let i = 0; i < 1200 && motor.trabajando(id); i++) await new Promise((r) => setTimeout(r, 100)); return ed.leer(id); };
const huella = (f: string) => createHash('sha1').update(fs.readFileSync(f)).digest('hex');

const id = motor.crearProyecto({ estilo: estiloId, titulo: 'Editor', origen: 'Una idea', opciones: { horizontal: F === 'horizontal', vertical: F === 'vertical', estilo: { duracion: 10, duracion_short: 10 }, ...(parte === 'doblaje' && { extras: { en: { horizontal: F === 'horizontal', vertical: F === 'vertical', subtitulos: true, metadatos: true } } }) } as any }).id;
const t = path.join(motor.proyecto(id)!.carpeta, 'trabajo'), out = path.join(t, `out/edicion/${F}`);
ok('sin prueba no se puede editar', ed.situacion(id) === 'sin_prueba' && (await pedir('', 'PUT', { rev: 0, formato: F, montaje: {} })).s === 400);
for (const n of ['analisis', 'guion']) { await hasta(n, ['esperando', 'error']); motor.aprobar(id); }
const f0 = await hasta('prueba', ['esperando', 'error']);
ok('la prueba termina y se puede editar', f0.estado === 'esperando' && ed.situacion(id) === 'listo', f0.mensaje);
const e0 = (await pedir('')).d, b = e0.formatos[0].base as import('../src/proyectos/edicion.js').Base;
const piezas = () => fs.readdirSync(path.join(out, 'piezas')).map((f) => huella(path.join(out, 'piezas', f)));
const distintas = (a: string[], z: string[]) => a.flatMap((x, i) => (x !== z[i] ? [i] : [])).join();
const video = path.join(t, `out/${VIDEO}_baja.mp4`), dura = (v: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).toString());
let rev = 0;
const guardar = async (m: unknown) => { const r = await pedir('', 'PUT', { rev, formato: F, montaje: m }); if (r.s === 200) rev = r.d.rev; return r; };
const montar = async () => { await pedir('/montar', 'POST', { formato: F }); return quieto(); };

// ---------- subtítulos ----------
const antes = piezas(), v0 = huella(video), subs = b.subtitulos.map((s, i) => ({ ...s, i }));
subs[1] = { ...subs[1], texto: 'Texto del editor', tiempos: undefined };
ok('guarda el montaje y sube la revisión', (await guardar({ subtitulos: subs, estiloSub: { dy: -100, escala: 1.3, color: '#ffee00' } })).s === 200 && rev === 1);
ok('una ventana con lo viejo no pisa lo nuevo', /otra ventana/.test((await pedir('', 'PUT', { rev: 0, formato: F, montaje: {} })).d.error));
for (const [n, m] of Object.entries({ 'un tiempo imposible': { subtitulos: [{ ...subs[0], fin: 999 }] }, 'un color raro': { estiloSub: { color: 'red;}' } }, 'una imagen de fuera': { encima: [{ id: 'a', tipo: 'imagen', archivo: '../../guion.json', inicio: 0, fin: 1, x: 1, y: 1, w: 50, h: 50 }] }, 'un sonido que no existe': { efectos: { nuevos: [{ id: 'a', t: 1, sonido: '../x', vol: 1 }] } }, 'clips repetidos': { clips: [[0, 3], [2, 5]] } })) ok(`rechaza ${n}`, (await guardar(m)).s === 400);
ok('sabe que la prueba está por poner al día', ed.leer(id).formatos[0].porAplicar && ed.porAplicar(id));
let e = await montar();
ok('la prueba lleva el subtítulo cambiado', !e.fallo && !ed.porAplicar(id) && !e.formatos[0].porAplicar && huella(video) !== v0, e.fallo);
const p1 = piezas(), cambian = antes.filter((x, i) => x !== p1[i]).length;
ok(b.separables ? 'sin volver a dibujar ninguna pieza' : 'dibujando solo las piezas de ese subtítulo', b.separables ? cambian === 0 : cambian > 0 && cambian < antes.length, cambian);
ok('la página de la capa y sus archivos se sirven; los de fuera, no', (await app.request(`/api/proyectos/${id}/edicion/capa/${F}`)).status === 200 && (await app.request(`/api/proyectos/${id}/edicion/web/capa.js`)).status === 200 && (await app.request(`/api/proyectos/${id}/edicion/web/..%2Fconfig.json`)).status === 404);

if (toca('sonido')) {
// ---------- música, efectos y voz ----------
/** Volumen medio (dB) de un trozo de la mezcla. */
const suenaA = (de: number, a: number) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(de), '-t', String(a - de), '-i', path.join(out, 'sonido.m4a'), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; return Number(/mean_volume: (-?[\d.]+)/.exec(r)?.[1] ?? -99); };
const mezclar = async (m: unknown) => { const g = await guardar(m); if (g.s !== 200) throw new Error(JSON.stringify(g.d)); await pedir('/montar', 'POST', { formato: F, soloSonido: true }); const x = await quieto(); if (x.fallo) throw new Error(x.fallo); };
const cat = ed.sonidos(id), l0 = b.lineas[0], conSubs = { subtitulos: subs, estiloSub: { dy: -100, escala: 1.3, color: '#ffee00' } }, nada = { cambios: Object.fromEntries(b.efectos.map(([q, i]) => [`${q.toFixed(3)}|${i}`, { quitar: true }])) };
ok('hay catálogo de música y efectos', cat.some((x) => x.tipo === 'musica') && cat.some((x) => x.tipo === 'efecto') && cat.every((x) => !('ruta' in x)));
await mezclar({ ...conSubs, musica: [], efectos: nada }); const conVoz = suenaA(l0.inicio, l0.fin);
await mezclar({ ...conSubs, musica: [], efectos: nada, voz: { vol: 1, lineas: { 0: 0 } } }); const muda = suenaA(l0.inicio, l0.fin), otra = suenaA(b.lineas[1].inicio, b.lineas[1].fin);
ok('silenciar una frase calla solo esa frase', muda < -60 && otra > -35, [conVoz, muda, otra]);
const wav = path.join(tmp, 'pitido.wav'); execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=900:duration=0.4', wav]);
const sube = async (f: Buffer, n: string) => { const r = await app.request(`/api/proyectos/${id}/edicion/sonidos`, { method: 'PUT', body: new Uint8Array(f), headers: { 'x-nombre': encodeURIComponent(n) } }); return { s: r.status, d: (await r.json()) as any }; };
const sub1 = await sube(fs.readFileSync(wav), 'Mi pitido.wav');
ok('subir un sonido propio; lo que no es sonido, no', sub1.s === 200 && (await sube(Buffer.from('hola'), 'x.mp3')).s === 400 && (await sube(Buffer.from('hola'), 'x.exe')).s === 400 && (await app.request(`/api/proyectos/${id}/edicion/sonido?id=${encodeURIComponent(sub1.d.id)}`)).status === 200, sub1.d);
const callada = { vol: 0, lineas: {} }, en = (q: number) => ({ ...conSubs, musica: [], voz: callada, efectos: { ...nada, nuevos: [{ id: 'p', t: q, sonido: sub1.d.id, vol: 1 }] } });
await mezclar(en(1)); const p11 = suenaA(1, 1.4), p31 = suenaA(3, 3.4); await mezclar(en(3)); const p13 = suenaA(1, 1.4), p33 = suenaA(3, 3.4);
ok('un efecto suena donde se pone y se mueve', p11 > -35 && p31 < -60 && p13 < -60 && p33 > -35, [p11, p31, p13, p33]);
await mezclar({ ...conSubs, voz: callada, efectos: nada, musica: [[2, 5, cat.find((x) => x.tipo === 'musica')!.id, 1]] });
ok('la música entra y sale donde se le dice', suenaA(0, 1.8) < -60 && suenaA(3, 4) > -50 && suenaA(5.3, 6.5) < -60, [suenaA(0, 1.8), suenaA(3, 4), suenaA(5.3, 6.5)]);
await guardar(conSubs); await montar();
}

// ---------- entrega ----------
const srt = () => execFileSync('python', ['-c', "import zipfile,sys;sys.stdout.reconfigure(encoding='utf8');z=zipfile.ZipFile(sys.argv[1]);print(z.read([n for n in z.namelist() if n.endswith('.srt')][0]).decode())", path.join(t, 'out/Entrega_Final.zip')], { encoding: 'utf8' });
if (parte === 'doblaje') {
  // Texto cambiado, frase sin subtítulo, otra más tarde y un corte.
  const l = b.lineas, linea = (s: { inicio: number }) => l.findLastIndex((x) => x.inicio <= s.inicio + 0.01);
  await guardar({ clips: [[0, b.duracion - 1.5]], subtitulos: subs.filter((s) => linea(s) !== 0).map((s) => (linea(s) === 2 ? { ...s, inicio: s.inicio + 0.3 } : s)) }); await montar();
}
motor.aprobar(id);
const f1 = await hasta('entrega', ['hecha', 'error']);
ok('la entrega sale con el subtítulo del editor', f1.estado === 'hecha' && srt().includes('Texto del editor'), f1.mensaje);
ok('aprobado: hay que volver a abrirlo para editar', ed.situacion(id) === 'cerrado' && (await guardar({})).s === 400);
const rondas = f1.rondas;
ok('se puede volver a abrir', (await pedir('/reabrir', 'POST', {})).s === 200 && ed.situacion(id) === 'listo');

if (toca('encima')) {
// ---------- encima ----------
/** Color medio de un cuadro pequeño de la prueba, en píxeles del lienzo. */
const color = (q: number, x: number, y: number) => { const [w, h] = b.tam, r = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(q), '-i', video, '-frames:v', '1', '-vf', `crop=8:8:${Math.round((x * w) / AN) - 4}:${Math.round((y * h) / AL) - 4},scale=1:1,format=rgb24`, '-f', 'rawvideo', '-']); return [...r]; };
const verde = (c: number[]) => c[1] > 120 && c[1] > c[0] + 50 && c[1] > c[2] + 50;
const png = path.join(tmp, 'verde.png'); execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x00c800:s=120x80', '-frames:v', '1', png]);
const sube = async (f: Buffer, n: string) => { const r = await app.request(`/api/proyectos/${id}/edicion/imagenes`, { method: 'PUT', body: new Uint8Array(f), headers: { 'x-nombre': encodeURIComponent(n) } }); return { s: r.status, d: (await r.json()) as any }; };
const img = await sube(fs.readFileSync(png), 'verde.png');
ok('subir una imagen; lo que no es imagen, no', img.s === 200 && (await sube(Buffer.from('hola'), 'x.png')).s === 400, img.d);
const q1 = piezas(), encima = [
  { id: 'i', tipo: 'imagen', archivo: img.d.archivo, inicio: 1, fin: 3, x: 400, y: 300, w: 240, h: 160, opacidad: 1 }, { id: 'm', tipo: 'marco', forma: 'rectangulo', inicio: 1, fin: 3, x: 700, y: 700, w: 400, h: 200, color: '#00c800', grosor: 40 },
  { id: 'f', tipo: 'flecha', inicio: 1, fin: 3, x: 500, y: 150, x2: 900, y2: 150, color: '#00c800', grosor: 40 }, { id: 't', tipo: 'texto', inicio: 1, fin: 3, x: 540, y: 950, w: 900, texto: 'IIII', tam: 200, color: '#00c800', fondo: '#00c800', negrita: true }];
await guardar({ subtitulos: subs, estiloSub: { dy: -100, escala: 1.3, color: '#ffee00' }, encima }); e = await montar();
const puntos: [string, number, number][] = [['imagen', 400, 300], ['marco', 500, 700], ['flecha', 600, 150], ['texto', 540, 950]];
ok('imagen, marco, flecha y texto salen en su sitio', !e.fallo && puntos.every(([, x, y]) => verde(color(2, x, y))), [e.fallo, puntos.map(([n, x, y]) => [n, color(2, x, y)])]);
ok('y solo mientras les toca', puntos.every(([, x, y]) => !verde(color(0.5, x, y)) && !verde(color(3.5, x, y))));
ok('sin volver a dibujar la imagen del vídeo', !distintas(q1, piezas()));

// ---------- cortar y reordenar ----------
const D = b.duracion, clips = [[4, D], [0, 2]], total = D - 2;
await guardar({ subtitulos: subs, clips, encima: [encima[0]] }); e = await montar();
ok('cortado y reordenado dura lo que debe', !e.fallo && Math.abs(dura(video) - total) < 0.12 && Math.abs(dura(path.join(out, 'sonido.m4a')) - total) < 0.12, [e.fallo, dura(video), total]);
ok('lo de encima se va con su trozo', verde(color(D - 4 + 1.5, 400, 300)) && !verde(color(1.5, 400, 300)));
ok('sin volver a dibujar nada', !distintas(q1, piezas()));
}

if (toca('ia')) {
// ---------- cambios con la IA ----------
const js = fs.existsSync(path.join(t, 'escenas.js')), escenas = path.join(t, js ? 'escenas.js' : 'escenas.py');
/** La IA simulada hace que en esos segundos se vea otro momento del vídeo. */
const cambiaIA = (...r: [number, number][]) => fs.writeFileSync(iaOrden, JSON.stringify([js ? ['export function dibujar(t) {', `export function dibujar(t) {\n  if (${r.map(([a, z]) => `(t >= ${a} && t < ${z})`).join(' || ')}) t = t < 4 ? ${b.duracion - 0.5} : 0.5;`] : ['def dibujar(im, t, formato):', `def dibujar(im, t, formato):\n    if ${r.map(([a, z]) => `${a} <= t < ${z}`).join(' or ')}: t = ${b.duracion - 0.5} if t < 4 else 0.5`]]));
const anota = (desde: number, hasta: number, texto = 'Cámbialo') => pedir('/notas', 'POST', { formato: F, desde, hasta, texto, zona: { x: 10, y: 10, w: 300, h: 200 }, imagen: `data:image/jpeg;base64,${Buffer.from('foto').toString('base64')}` });
await montar();
const original = fs.readFileSync(escenas, 'utf8'), q0 = piezas();
ok('una nota sin texto o fuera del vídeo se rechaza', (await anota(1, 2, ' ')).s === 400 && (await anota(1, 999)).s === 400);
const suelta = (await anota(0, 1, 'Para borrar')).d.id;
ok('una nota pendiente se puede quitar', (await pedir(`/notas/${suelta}`, 'DELETE')).s === 200 && !ed.leer(id).notas.length);
const n1 = (await anota(2, 3)).d.id;
cambiaIA([2, 3]);
ok('aplicar manda las notas juntas', (await pedir('/aplicar', 'POST', {})).s === 200);
let fp = await hasta('prueba', ['esperando', 'error']); e = ed.leer(id);
const pedido = (motor.fases(id), (await import('../src/eventos.js')).eventosDe(id)).filter((x: any) => x.tipo === 'usuario').map((x: any) => x.datos.texto).findLast((x: string) => x.includes('Cambio 1')) ?? '';
ok('la IA recibe segundos, zona, fotograma y la frase', /segundos 2\.00–3\.00/.test(pedido) && pedido.includes('x 10–310') && pedido.includes(`edicion/notas/${n1}.jpg`) && /Suena la línea/.test(pedido), pedido);
ok('solo se rehacen esos segundos', fp.estado === 'esperando' && distintas(q0, piezas()) === '2', [fp.mensaje, distintas(q0, piezas())]);
ok('nada más ha cambiado y hay un antes para comparar', !e.formatos[0].fuera.length && e.formatos[0].hayAntes && e.notas[0].estado === 'hecha', e.formatos[0].fuera);
await pedir(`/notas/${n1}/volver`, 'POST', {}); e = await quieto();
ok('volver al anterior deja código e imagen idénticos', !e.fallo && fs.readFileSync(escenas, 'utf8') === original && !distintas(q0, piezas()) && !e.notas.length, e.fallo);

const n2 = (await anota(2, 3)).d.id, n3 = (await anota(5, 5.5)).d.id;
cambiaIA([2, 3], [5, 6], [7, 8]);
await pedir('/aplicar', 'POST', {}); fp = await hasta('prueba', ['esperando', 'error']); e = ed.leer(id);
ok('avisa de lo que la IA cambió sin pedirlo', fp.estado === 'esperando' && e.formatos[0].fuera.join() === '7' && distintas(q0, piezas()) === '2,5', [fp.mensaje, e.formatos[0].fuera]);
await pedir('/fuera', 'POST', {}); e = await quieto();
ok('aceptarlo lo rehace', !e.fallo && !e.formatos[0].fuera.length && distintas(q0, piezas()) === '2,5,7', e.fallo);
await pedir(`/notas/${n2}/aceptar`, 'POST', {});
ok('volver atrás uno de varios lo deja pedido para la próxima tanda', (await pedir(`/notas/${n3}/volver`, 'POST', {})).d.pendiente === true && ed.leer(id).notas[0].deshace === n3);
await pedir('/antes', 'POST', {}); e = await quieto();
ok('deshacer la tanda entera', !e.fallo && fs.readFileSync(escenas, 'utf8') === original && !distintas(q0, piezas()), e.fallo);

for (const n of ed.leer(id).notas) await pedir(`/notas/${n.id}`, 'DELETE');
await anota(1, 2); fs.writeFileSync(iaOrden, JSON.stringify([[js ? 'export function dibujar(t) {' : 'def dibujar(im, t, formato):', js ? 'export function dibujar(t) { noExiste();' : 'def dibujar(im, t, formato):\n    noExiste()']]));
await pedir('/aplicar', 'POST', {}); fp = await hasta('prueba', ['esperando', 'error']);
ok('si lo que hace la IA falla, la prueba anterior sigue entera', fp.estado === 'error' && !distintas(q0, piezas()), fp.mensaje);
await pedir('/antes', 'POST', {}); e = await quieto();
ok('se puede dejar como estaba y la nota no se pierde', !e.fallo && motor.fases(id).find((x) => x.nombre === 'prueba')!.estado === 'esperando' && e.notas[0]?.estado === 'pendiente' && fs.readFileSync(escenas, 'utf8') === original, e.fallo);
fs.rmSync(iaOrden);
}

if (toca('voz')) {
// ---------- cambiar lo que dice la voz ----------
const largo = 'Esta es otra frase, bastante más larga que la de antes, para que todo lo demás se mueva', sig0 = b.lineas.at(-1)!.inicio;
// Las partes anteriores guardan su propio montaje: aquí se vuelve al del principio.
await guardar({ subtitulos: subs, estiloSub: { dy: -100, escala: 1.3, color: '#ffee00' } });
ok('una frase vacía se rechaza', (await pedir('/decir', 'POST', { formato: F, linea: 0, texto: ' ' })).s === 400);
await pedir('/decir', 'POST', { formato: F, linea: 0, texto: largo }); e = await quieto();
const nb = e.formatos[0].base;
ok('decir otra cosa graba la voz y mueve el resto', !e.fallo && nb.lineas[0].texto === largo && nb.lineas.at(-1)!.inicio > sig0 && nb.huella !== b.huella, e.fallo);
ok('y conserva los otros cambios', JSON.stringify(e.formatos[0].montaje).includes('Texto del editor') && e.formatos[0].montaje.estiloSub?.escala === 1.3, e.formatos[0].montaje);
}

// ---------- doblajes ----------
const ingles = () => execFileSync('python', ['-c', "import zipfile,sys;sys.stdout.reconfigure(encoding='utf8');z=zipfile.ZipFile(sys.argv[1]);print(z.read([n for n in z.namelist() if n.endswith('.srt')][1]).decode())", path.join(t, 'out/Entrega_Final.zip')], { encoding: 'utf8' });
const tr = () => JSON.parse(fs.readFileSync(path.join(t, 'traducciones/en.json'), 'utf8'));
if (parte === 'doblaje') {
  const s1 = ingles(), oro = path.join(t, `out/doblajes/en_${VIDEO}.m4a`), antes1 = tr();
  ok('el doblaje dura lo que el vídeo cortado', Math.abs(dura(oro) - (b.duracion - 1.5)) < 0.12, dura(oro));
  ok('el .srt en inglés lleva el texto cambiado, sin la frase quitada', s1.includes('EN ') && s1.includes('Texto del editor') && !s1.includes(antes1[F][0]) && s1.includes(antes1[F][2]), s1);
  await pedir('/decir', 'POST', { formato: F, linea: 0, texto: 'Ahora digo otra cosa.' }); await quieto();
  const a1 = huella(oro); motor.aprobar(id); const fd = await hasta('entrega', ['hecha', 'error']), d2 = tr();
  ok('al cambiar una frase se traduce solo esa', fd.estado === 'hecha' && fd.rondas === rondas + 1 && d2[F][0] === 'New words.' && JSON.stringify(d2[F].slice(1)) === JSON.stringify(antes1[F].slice(1)) && huella(oro) !== a1, [fd.mensaje, fd.rondas, d2[F]]);
  const env = fs.readFileSync(path.join(t, 'prompts.log'), 'utf8').split('\n=====\n').at(-2)!;
  ok('y a la IA se le pide solo eso', env.includes('Ahora digo otra cosa.') && (env.match(/^- en\.json/gm) ?? []).length === 1, env.slice(-900));
  await pedir('/reabrir', 'POST', {});
}
const rondas2 = motor.fases(id).find((x) => x.nombre === 'entrega')!.rondas;
motor.aprobar(id);
const f2 = await hasta('entrega', ['hecha', 'error']);
if (toca('encima') && parte) ok('la entrega y su .srt van cortados', Math.abs(dura(path.join(t, `out/${VIDEO}.mp4`)) - (b.duracion - 2)) < 0.12 && Number(/--> 00:00:(\d+)/.exec(srt().split('\n\n').filter((x) => x.includes('-->')).at(-1)!)![1]) <= b.duracion - 1.9, srt());
ok('al aprobar otra vez se repite la entrega sin gastar IA', f2.estado === 'hecha' && f2.rondas === rondas2, f2.mensaje);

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
