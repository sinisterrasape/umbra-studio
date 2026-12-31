// Editor de los estilos que entregan el vídeo ya montado (100 vs 100, Animatomía, Positive Music), con el motor de verdad y un Remotion de mentira:
// npx tsx test/externo.test.ts [horizontal | vertical | bucle]   (se pueden pasar a la vez)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.resolve(aqui, '../../..'), datosReales = process.env.PLATAFORMA_DATOS_REAL ?? path.join(raiz, 'datos'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-externo-'));
const estilos = path.join(tmp, 'estilos'), parte = (x: string) => !process.argv[2] || process.argv[2] === x;
fs.mkdirSync(path.join(tmp, 'datos')); fs.mkdirSync(estilos);
fs.symlinkSync(path.join(datosReales, 'skills'), path.join(tmp, 'datos/skills'), 'junction');
fs.symlinkSync(path.join(raiz, 'estilos/_comun'), path.join(estilos, '_comun'), 'junction');
const pon = (f: string, x: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, x); };
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_ESTILOS: estilos, PLATAFORMA_CLAUDE_FAKE: path.join(tmp, 'ia.mjs'), UMBRA_SCRIPTS: path.join(raiz, 'apps/server/scripts') });
const { conProceso } = await import('../src/estilos/proceso.js');

// ---------- un estilo como 100 vs 100: su «Remotion» pinta con ffmpeg el color que diga src/index.ts ----------
const E = path.join(estilos, 'mini'), real = conProceso(JSON.parse(fs.readFileSync(path.join(raiz, 'estilos/100vs100/estilo.json'), 'utf8'))), fase = real.fases;
pon(path.join(E, 'fases/prueba.md'), 'Cambia lo que pida la persona.');
fs.mkdirSync(path.join(E, 'skill')); fs.cpSync(path.join(raiz, 'estilos/100vs100/scripts'), path.join(E, 'scripts'), { recursive: true });
pon(path.join(E, 'estilo.json'), JSON.stringify({ id: 'mini', nombre: 'Mini', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', entrada: 'idea', entrega: { formatos: ['horizontal', 'vertical'], bloquear_tras: 'prueba' }, editor: real.editor, herramientas_permitidas: ['Read', 'Edit'],
  fases: { prueba: { modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/prueba.md', local: fase.prueba.local, entregables: fase.prueba.entregables }, entrega: { pausa: false, local: fase.entrega.local, verificar: fase.entrega.verificar, entregables: fase.entrega.entregables } } }));
const P = path.join(E, 'plantilla'), ordenes = { prueba: 'node pinta.mjs VideoCompleto out/prueba_baja.mp4', 'prueba-short': 'node pinta.mjs Short out/short_baja.mp4', master: 'node pinta.mjs VideoCompleto out/video_master.mp4', short: 'node pinta.mjs Short out/short_01.mp4', entrega: 'node zip.mjs', tempos: 'node -e 0', verificar: 'node verifica.mjs' };
pon(path.join(P, 'package.json'), JSON.stringify({ name: 'mini', scripts: ordenes }));
pon(path.join(P, 'ESTADO.md'), 'x');
pon(path.join(P, 'src/index.ts'), 'export const COLOR = "blue"; // de 3 a 4 s: "blue"\n');
const lineas = [[0.5, 2], [3, 1.5], [6, 2]];
for (const s of ['', '_short']) { pon(path.join(P, `public/audio/timeline${s}.json`), JSON.stringify({ fps: 30, beats: lineas.map(([a, d]) => ({ voiceStart: a * 30, voiceFrames: d * 30 })) })); pon(path.join(P, `public/audio/guion${s}.json`), JSON.stringify(['Uno', 'Dos', 'Tres'].map((text) => ({ text })))); }
// 9 s: fondo del color de src, una caja amarilla que solo cambia entre 3 y 4 s, y un tono.
pon(path.join(P, 'pinta.mjs'), `import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [id, salida, rango] = process.argv.slice(2), [w, h] = id === 'Short' ? [1080, 1920] : [1920, 1080], [, fondo, caja] = /COLOR = "(\\w+)".*4 s: "(\\w+)"/.exec(fs.readFileSync('src/index.ts', 'utf8')), [a, z] = rango ? rango.split('-').map(Number) : [0, 269];
fs.mkdirSync('out', { recursive: true }); fs.appendFileSync('pintadas.txt', id + ' ' + salida + ' ' + (rango ?? 'todo') + '\\n');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', \`color=\${fondo}:s=\${w}x\${h}:r=30:d=9,drawbox=x=200:y=400:w=400:h=400:color=\${caja}:t=fill:enable='between(t,3,3.99)'\`, '-f', 'lavfi', '-i', 'sine=440:d=9:r=48000', '-vf', \`trim=start_frame=\${a}:end_frame=\${z + 1},setpts=PTS-STARTPTS\`, '-frames:v', String(z - a + 1), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', salida]);`);
pon(path.join(P, 'zip.mjs'), `import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const o = JSON.parse(fs.readFileSync('umbra_opciones.json')).formatos, d = 'out/ENTREGA', srt = '1\\n00:00:00,500 --> 00:00:02,500\\nUno\\n\\n2\\n00:00:03,000 --> 00:00:04,500\\nDos\\n\\n3\\n00:00:06,000 --> 00:00:08,000\\nTres\\n';
for (const x of ['01_MASTER_VIDEO', '02_IDIOMAS/EN', '03_SHORTS/audios_shorts/EN']) fs.mkdirSync(d + '/' + x, { recursive: true });
const wav = (de, a) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', de, '-vn', '-ar', '48000', '-ac', '2', '-af', 'atrim=end=9', a]);
if (o.horizontal) { fs.copyFileSync('out/video_master.mp4', d + '/01_MASTER_VIDEO/video_master.mp4'); fs.writeFileSync(d + '/01_MASTER_VIDEO/subtitulos_master.srt', srt); wav('out/video_master.mp4', d + '/02_IDIOMAS/EN/audio_en.wav'); fs.writeFileSync(d + '/02_IDIOMAS/EN/subtitulos_en.srt', srt);
  fs.writeFileSync(d + '/01_MASTER_VIDEO/guion_final.txt', 'GUION\\n\\n[00:00:00.500] Uno\\n[00:00:03.000] Dos\\n[00:00:06.000] Tres'); }
if (o.vertical) { fs.copyFileSync('out/short_01.mp4', d + '/03_SHORTS/short_01.mp4'); wav('out/short_01.mp4', d + '/03_SHORTS/audios_shorts/EN/audio_short_en.wav'); fs.writeFileSync(d + '/03_SHORTS/subtitulos_short_es.srt', srt); }
execFileSync('python', ['-c', "import shutil;shutil.make_archive('out/Entrega_Final','zip','out/ENTREGA');shutil.rmtree('out/ENTREGA')"]);`);
pon(path.join(P, 'verifica.mjs'), `import fs from 'node:fs'; const s = fs.readdirSync('out').filter((x) => x !== 'Entrega_Final.zip'); if (s.length) { console.error('en out/ sobra: ' + s); process.exit(1); }`);
// Remotion de mentira: la orden y las librerías que usa cuadros.mjs.
const bin = path.join(tmp, 'bin'); pon(path.join(bin, 'npx.cmd'), '@node "%~dp0npx.mjs" %*\r\n'); pon(path.join(bin, 'npx'), '#!/bin/sh\nnode "$(dirname "$0")/npx.mjs" "$@"\n'); fs.chmodSync(path.join(bin, 'npx'), 0o755);
pon(path.join(bin, 'npx.mjs'), `import { execFileSync } from 'node:child_process'; const [, , , id, salida, ...o] = process.argv.slice(1); execFileSync('node', ['pinta.mjs', id, salida, o.find((x) => x.startsWith('--frames=')).slice(9)], { stdio: 'inherit' });`);
const nm = path.join(P, 'node_modules/@remotion'); for (const [n, js] of [['cli', ''], ['bundler', 'exports.bundle = async () => "x";'], ['renderer', `const { execFileSync } = require('child_process'); exports.openBrowser = async () => ({ close() {} }); exports.selectComposition = async (o) => ({ id: o.id, durationInFrames: 270 });
exports.renderStill = async (o) => { execFileSync('node', ['pinta.mjs', o.composition.id, 'uno.mp4', o.frame + '-' + o.frame]); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'uno.mp4', '-frames:v', '1', o.output]); };`]]) { pon(path.join(nm, n, 'package.json'), JSON.stringify({ name: `@remotion/${n}`, version: '1.0.0', main: 'index.js' })); pon(path.join(nm, n, 'index.js'), js); }
pon(path.join(tmp, 'ia.json'), JSON.stringify({}));
pon(path.join(tmp, 'ia.mjs'), `import fs from 'node:fs'; process.stdin.on('data', () => {}).on('end', () => { const f = ${JSON.stringify(path.join(tmp, 'ia.json'))}, x = JSON.parse(fs.readFileSync(f)); if (x.src) fs.writeFileSync('src/index.ts', x.src); fs.writeFileSync(f, '{}');
console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: 's' })); console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Hecho', session_id: 's' })); });`);

process.env.PATH = `${bin}${path.delimiter}${process.env.PATH ?? process.env.Path}`;
const { crearApp } = await import('../src/api/app.js'), motor = await import('../src/proyectos/motor.js'), ed = await import('../src/proyectos/edicion.js'), app = crearApp();
let mal = 0, id = '';
const ok = (n: string, c: unknown, x?: unknown) => { if (!c) { mal++; process.exitCode = 1; } console.log(`${c ? '✔' : '✖'} ${n}`, !c && x !== undefined ? x : ''); };
const pedir = async (r: string, metodo = 'GET', cuerpo?: unknown) => { const x = await app.request(`/api/proyectos/${id}/edicion${r}`, { method: metodo, ...(cuerpo !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }) }); return { s: x.status, d: await x.json() as any }; };
const hasta = async (n: string, estados: string[]) => { for (let i = 0; i < 600; i++) { const f = motor.fases(id).find((x) => x.nombre === n)!; if (estados.includes(f.estado) && !motor.trabajando(id)) return f; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`${n} no termina: ${JSON.stringify(motor.fases(id))}`); };
const quieto = async () => { await new Promise((r) => setTimeout(r, 200)); for (let i = 0; i < 1800 && motor.trabajando(id); i++) await new Promise((r) => setTimeout(r, 100)); return ed.leer(id); };
const dura = (v: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).toString());
const color = (v: string, s: number, x: number, y: number) => [...execFileSync('ffmpeg', ['-v', 'error', '-ss', String(s), '-i', v, '-frames:v', '1', '-vf', `crop=4:4:${x}:${y},scale=1:1:out_range=pc,format=rgb24`, '-f', 'rawvideo', '-'])];
const azul = (c: number[]) => c[2] > 200 && c[0] < 60, rojo = (c: number[]) => c[0] > 200 && c[2] < 60;
const trabajo = () => path.join(motor.proyecto(id)!.carpeta, 'trabajo');
const zip = () => { const d = fs.mkdtempSync(path.join(tmp, 'zip-')); execFileSync('python', ['-c', 'import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', path.join(trabajo(), 'out/Entrega_Final.zip'), d]); return d; };

for (const F of (['horizontal', 'vertical'] as const).filter(parte)) {
  const [V, FIN, W, H] = F === 'horizontal' ? ['out/prueba_baja.mp4', 'renders/video_master.mp4', 1920, 1080] : ['out/short_baja.mp4', 'renders/short_01.mp4', 1080, 1920];
  id = motor.crearProyecto({ estilo: 'mini', titulo: 'Mini', origen: 'Una idea', opciones: { horizontal: F === 'horizontal', vertical: F === 'vertical' } }).id;
  const f0 = await hasta('prueba', ['esperando', 'error']), t = trabajo(), out = path.join(t, `out/edicion/${F}`), v = path.join(t, V), pintadas = () => fs.readFileSync(path.join(t, 'pintadas.txt'), 'utf8').trim().split('\n');
  ok(`${F}: la prueba queda lista para editar`, f0.estado === 'esperando' && ed.situacion(id) === 'listo', [f0.mensaje, ed.situacion(id)]);
  const b = (await pedir('')).d.formatos[0].base;
  ok('  piezas, sonido y frases', b.externo && b.n === 270 && b.lineas.length === 3 && b.lineas[1].inicio === 3 && !b.con_subtitulos && fs.readdirSync(path.join(out, 'piezas')).length === 9, b);
  ok('  la imagen se ve igual', azul(color(v, 1, 900, 900)) && Math.abs(dura(v) - 9) < 0.06, color(v, 1, 900, 900));
  // Cortes, texto encima, volumen y música, sin volver a pintar nada.
  const musica = (await pedir('/sonidos')).d.find((x: any) => x.tipo === 'musica').id, m = { clips: [[5, 9], [0, 3]], voz: { vol: 1, lineas: { 0: 0 } }, musica: [[0, null, musica, 1]], encima: [{ id: 'a', tipo: 'marco', forma: 'rectangulo', inicio: 0, fin: 2, x: 600, y: 600, w: 300, h: 300, color: '#ff0000', grosor: 60 }] };
  const antes = pintadas().length; let r = await pedir('', 'PUT', { rev: 0, formato: F, montaje: m }); ok('  se guarda', r.s === 200, r.d); await pedir('/montar', 'POST', { formato: F }); let e = await quieto();
  ok('  cortes en otro orden y lo de encima en su sitio', !e.fallo && Math.abs(dura(v) - 7) < 0.06 && rojo(color(v, 5, 620, 750)) && azul(color(v, 1, 620, 750)) && pintadas().length === antes, [e.fallo, dura(v), color(v, 5, 620, 750)]);
  // La IA cambia solo un trozo.
  const nota = { formato: F, desde: 3, hasta: 3.9, texto: 'La caja en rojo' };
  ok('  no se puede volver a grabar una frase', (await pedir('/decir', 'POST', { formato: F, linea: 0, texto: 'Hola' })).s === 400);
  await pedir('/notas', 'POST', nota); fs.writeFileSync(path.join(tmp, 'ia.json'), JSON.stringify({ src: 'export const COLOR = "blue"; // de 3 a 4 s: "red"\n' }));
  await pedir('/aplicar', 'POST', {}); const f1 = await hasta('prueba', ['esperando', 'error']); e = ed.leer(id);
  const nuevas = pintadas().slice(antes).filter((x) => !x.includes('uno.mp4'));
  ok('  la IA rehace solo ese segundo', f1.estado === 'esperando' && nuevas.length === 1 && nuevas[0].endsWith(' 90-119') && e.formatos[0].fuera.length === 0 && rojo(color(path.join(out, 'imagen.mp4'), 3.5, 400, 500)) && azul(color(path.join(out, 'antes.mp4'), 3.5, 400, 500)), [f1.mensaje, nuevas, e.formatos[0]?.fuera]);
  if (F === 'horizontal') {
    await pedir('/antes', 'POST', {}); e = await quieto(); ok('  deshacer devuelve el código y la imagen', !e.fallo && fs.readFileSync(path.join(t, 'src/index.ts'), 'utf8').includes('4 s: "blue"') && azul(color(path.join(out, 'imagen.mp4'), 3.5, 400, 500)), e.fallo);
    await pedir('/notas', 'POST', nota); fs.writeFileSync(path.join(tmp, 'ia.json'), JSON.stringify({ src: 'export const COLOR = "green"; // de 3 a 4 s: "red"\n' })); await pedir('/aplicar', 'POST', {}); await hasta('prueba', ['esperando', 'error']);
    ok('  avisa si la IA cambió también otros segundos', ed.leer(id).formatos[0].fuera.length === 8, ed.leer(id).formatos[0].fuera); await pedir('/antes', 'POST', {}); await quieto();
  }
  // Entrega: lo mismo que se ve en la prueba, en el vídeo final y en cada archivo del ZIP.
  motor.aprobar(id); let f2 = await hasta('entrega', ['hecha', 'error']), z = zip(); const fin = path.join(t, FIN), es = (x: string) => fs.readFileSync(path.join(z, x), 'utf8');
  ok('  la entrega lleva los cambios', f2.estado === 'hecha' && Math.abs(dura(fin) - 7) < 0.06 && rojo(color(fin, 5, 620, 750)) && color(fin, 1, W - 50, H - 50)[2] > 200, [f2.mensaje, dura(fin)]);
  const [mp4, wav, srt] = F === 'horizontal' ? ['01_MASTER_VIDEO/video_master.mp4', '02_IDIOMAS/EN/audio_en.wav', '02_IDIOMAS/EN/subtitulos_en.srt'] : ['03_SHORTS/short_01.mp4', '03_SHORTS/audios_shorts/EN/audio_short_en.wav', '03_SHORTS/subtitulos_short_es.srt'];
  ok('  el ZIP también: vídeo, doblaje y subtítulos', Math.abs(dura(path.join(z, mp4)) - 7) < 0.06 && Math.abs(dura(path.join(z, wav)) - 7) < 0.02 && /00:00:01,000 --> 00:00:03,000\s+Tres[\s\S]*00:00:04,500 --> 00:00:06,500\s+Uno/.test(es(srt)) && !es(srt).includes('Dos'), es(srt));
  if (F === 'horizontal') ok('  y los segundos del guion', /\[00:00:04\.500\] Uno\r?\n\[00:00:01\.000\] Tres/.test(es('01_MASTER_VIDEO/guion_final.txt')), es('01_MASTER_VIDEO/guion_final.txt'));
  // Volver a abrirlo: no se renderiza otra vez.
  const n = pintadas().length; await app.request(`/api/proyectos/${id}/edicion/reabrir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  ok('  se puede volver a editar después de entregar', ed.situacion(id) === 'listo' && fs.existsSync(v), ed.situacion(id));
  r = await pedir('', 'PUT', { rev: ed.leer(id).rev, formato: F, montaje: {} }); await pedir('/montar', 'POST', { formato: F }); await quieto(); motor.aprobar(id); f2 = await hasta('entrega', ['hecha', 'error']); z = zip();
  ok('  y al entregarlo de nuevo no repite el render', f2.estado === 'hecha' && pintadas().length === n && Math.abs(dura(fin) - 9) < 0.06 && Math.abs(dura(path.join(z, wav)) - 9) < 0.02 && es(srt).includes('Dos'), [f2.mensaje, pintadas().slice(n), dura(fin)]);
  if (F === 'vertical') { // proyectos de antes del editor
    motor.reabrirPrueba(id); fs.rmSync(path.join(t, 'out/edicion'), { recursive: true }); fs.rmSync(path.join(t, 'motor'), { recursive: true }); ok('  un vídeo de antes se prepara con un botón', ed.situacion(id) === 'viejo'); await pedir('/actualizar', 'POST', {}); await quieto(); ok('  y queda listo sin repetir la prueba', ed.situacion(id) === 'listo' && pintadas().length === n, ed.leer(id).fallo);
  }
}

if (parte('bucle')) {
  // Positive Music con el bucle ya hecho: sus mismos comandos, sin la fase que genera la música.
  const A = path.join(estilos, 'agua'), e0 = conProceso(JSON.parse(fs.readFileSync(path.join(raiz, 'estilos/positive-music/estilo.json'), 'utf8'))), pl = path.join(A, 'plantilla');
  fs.mkdirSync(path.join(A, 'skill'), { recursive: true }); fs.cpSync(path.join(raiz, 'estilos/positive-music/scripts'), path.join(A, 'scripts'), { recursive: true }); fs.mkdirSync(pl);
  pon(path.join(A, 'estilo.json'), JSON.stringify({ ...e0, proceso: undefined, sin: undefined, antes: undefined, id: 'agua', skill: 'skill', miniatura: undefined, preparar: undefined, entrada: 'idea', fases: { prueba: e0.fases.prueba, entrega: e0.fases.entrega } }));
  const ff = (...a: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { cwd: pl });
  ff('-f', 'lavfi', '-i', 'color=blue:s=1920x1080:r=30:d=5', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-g', '150', '-keyint_min', '150', '-sc_threshold', '0', '-x264-params', 'open-gop=0', '-frames:v', '150', 'bucle.mp4'); ff('-f', 'lavfi', '-i', 'anoisesrc=d=180:c=pink:a=0.1:r=48000', '-ac', '2', 'bucle.wav'); ff('-i', 'bucle.mp4', '-frames:v', '1', 'miniatura.jpg');
  for (const [f, x] of [['bucle_video.json', '{"frames":150,"fps":30,"segundos":5}'], ['bucle_audio.json', '{"pistas":[]}'], ['metadatos.md', 'x'], ['mezcla.json', '{}']]) pon(path.join(pl, f), x);
  id = motor.crearProyecto({ estilo: 'agua', titulo: 'Agua', origen: 'x', opciones: { horizontal: true, vertical: false, estilo: { duracion: 3, musica: 0 } } }).id;
  const f0 = await hasta('prueba', ['esperando', 'error']), t = trabajo(), v = path.join(t, 'out/prueba_1min.mp4');
  ok('bucle: la prueba queda lista para editar', f0.estado === 'esperando' && ed.situacion(id) === 'listo', [f0.mensaje, ed.leer(id)]);
  const e = ed.leer(id), b = e.formatos[0].base as any; ok('  sin cortes ni IA', b.cortes === false && b.ia === false && b.n === 1800 && b.tam[0] === 1280, b);
  ok('  no admite cambios de la IA', (await pedir('/notas', 'POST', { formato: 'horizontal', desde: 1, hasta: 2, texto: 'x' })).s === 400);
  const musica = (await pedir('/sonidos')).d.find((x: any) => x.tipo === 'musica').id, marco = (i: string, inicio: number, fin: number, x: number) => ({ id: i, tipo: 'marco', forma: 'rectangulo', inicio, fin, x, y: 200, w: 200, h: 200, color: '#ff0000', grosor: 60 });
  const r = await pedir('', 'PUT', { rev: 0, formato: 'horizontal', montaje: { voz: { vol: 0 }, musica: [[10, null, musica, 1]], encima: [marco('siempre', 0, 60, 200), marco('titulo', 2, 6, 1000)] } }); ok('  se guarda', r.s === 200, r.d);
  await pedir('/montar', 'POST', { formato: 'horizontal' }); const x = await quieto(); ok('  se ve en la prueba', !x.fallo && rojo(color(v, 4, 680, 200)) && azul(color(v, 8, 680, 200)) && rojo(color(v, 50, 145, 200)), [x.fallo, color(v, 4, 680, 200)]);
  motor.aprobar(id); const f1 = await hasta('entrega', ['hecha', 'error']), fin = path.join(t, 'out/video.mp4');
  ok('  en el vídeo entero, lo de toda la prueba se queda y el título sale solo al principio', f1.estado === 'hecha' && Math.abs(dura(fin) - 180) < 0.3 && rojo(color(fin, 4, 1020, 300)) && azul(color(fin, 100, 1020, 300)) && [4, 61, 100, 176].every((s) => rojo(color(fin, s, 220, 300))), [f1.mensaje, dura(fin)]);
  ok('  se decodifica entero sin errores', !execFileSync('ffmpeg', ['-v', 'error', '-i', fin, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).length);
}
await new Promise((r) => setTimeout(r, 300));
console.log(mal ? `${mal} fallos` : 'Todo bien'); process.exit(mal ? 1 : 0);
