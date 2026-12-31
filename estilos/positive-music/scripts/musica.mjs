// Música del bucle: musica.wav, instrumental de AUDIO.bloque + AUDIO.union (+ margen) segundos generada en local con
// ACE-Step 1.5 (GPU), a partir de la descripción que haiku dejó en mezcla.json → "musica": { "texto": "…" }.
// ACE-Step compone como una CANCIÓN (intro suave, cuerpo, final que se apaga): se generan GENERAR segundos y se
// recorta la ventana más estable del cuerpo (sin intro ni final), para que el bucle no suba y baje cada 3 min.
// Con la opción «Música» a 0 % (100 % naturaleza) no se genera nada. Si ya hay musica.wav con el mismo texto y
// duración, se reutiliza (p. ej. al repetir el análisis por un cambio del título).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ACE, AUDIO, ESTILO, correr, opciones, paso } from './comun.mjs';

const o = opciones();
if (o.musica <= 0) {
  fs.rmSync('musica.wav', { force: true });
  fs.rmSync('musica.json', { force: true });
  paso('Música al 0 %: 100 % naturaleza, no se genera música');
  process.exit(0);
}
const mezcla = JSON.parse(fs.readFileSync('mezcla.json', 'utf8'));
const texto = String(mezcla.musica?.texto ?? '').trim();
if (!texto) throw new Error('mezcla.json no trae "musica": { "texto": … } y la opción «Música» es mayor que 0 %: pide cambios en «Análisis de la música»');
const NECESARIO = AUDIO.bloque + AUDIO.union + 2; // lo que recorta musica.wav
const GENERAR = 270; // margen para la intro (~1 min) y el final (~15 s)
const segundos = NECESARIO;
const semilla = Number.isInteger(mezcla.musica?.semilla) ? mezcla.musica.semilla : -1;

const previa = fs.existsSync('musica.json') ? JSON.parse(fs.readFileSync('musica.json', 'utf8')) : null;
if (previa && fs.existsSync('musica.wav') && previa.texto === texto && previa.segundos === segundos && previa.generado === GENERAR && (semilla < 0 || previa.semilla === semilla)) {
  paso(`Música ya generada con la misma descripción: se reutiliza musica.wav`);
  process.exit(0);
}

const python = path.join(ACE, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
if (!fs.existsSync(python)) throw new Error(`ACE-Step no está instalado en ${ACE} (falta .venv). Instálalo o pon la música al 0 %.`);
paso(`Generando ${GENERAR} s de música con ACE-Step (GPU): «${texto.slice(0, 120)}»`);
const t0 = Date.now();
const salida = path.resolve('musica_completa.wav');
const codigo = await new Promise((resolve, reject) => {
  const p = spawn(python, [path.join(ESTILO, 'scripts', 'musica_ace.py'), '--ace', ACE, '--texto', texto, '--segundos', String(GENERAR),
    '--salida', salida, '--semilla', String(semilla)], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' } });
  let cola = '';
  const linea = (d) => {
    for (const l of String(d).split(/\r?\n/)) {
      if (/Modelo cargado|Música generada|falló|no pudo|Error|Traceback/.test(l)) console.log(l.trim());
      if (l.trim()) cola = (cola + '\n' + l).slice(-3000);
    }
  };
  p.stdout.on('data', linea);
  p.stderr.on('data', linea);
  p.on('error', reject);
  p.on('close', (c) => (c === 0 ? resolve(0) : reject(new Error(`ACE-Step terminó con código ${c}:\n${cola.slice(-1500)}`))));
});
if (codigo !== 0 || !fs.existsSync(salida)) throw new Error('ACE-Step no dejó la música');

// Ventana más estable: energía cada 2 s; se busca la ventana de NECESARIO s con menos variación y que no caiga en
// la parte suave (intro/final): penaliza los tramos más de 6 dB por debajo del cuerpo.
const pcm = await correr('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', salida, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { binario: true });
const x = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 4));
const B = 2, w = 8000 * B, nivel = [];
for (let i = 0; i + w <= x.length; i += w) { let e = 0; for (let k = i; k < i + w; k++) e += x[k] * x[k]; nivel.push(10 * Math.log10(e / w + 1e-12)); }
const largo = Math.ceil(NECESARIO / B);
if (nivel.length < largo) throw new Error(`ACE-Step dejó ${nivel.length * B} s de música: hacen falta ${NECESARIO}`);
const cuerpo = [...nivel].sort((a, b) => a - b)[Math.floor(nivel.length * 0.75)];
let mejor = { i: 0, nota: Infinity };
for (let i = 0; i + largo <= nivel.length; i++) {
  const v = nivel.slice(i, i + largo), m = v.reduce((a, b) => a + b, 0) / largo;
  const desv = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / largo);
  const bajos = v.filter((d) => d < cuerpo - 6).length;
  const nota = desv + bajos * 2;
  if (nota < mejor.nota) mejor = { i, nota, desv, bajos };
}
const desde = mejor.i * B;
await correr('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(desde), '-t', String(NECESARIO), '-i', salida, '-c:a', 'pcm_s16le', path.resolve('musica.wav')]);
fs.rmSync(salida, { force: true });
paso(`Se usa de ${desde} s a ${desde + NECESARIO} s (variación ±${mejor.desv.toFixed(1)} dB${mejor.bajos ? `, ${mejor.bajos * B} s suaves` : ''})`);
const usada = (() => { try { return Number(JSON.parse(fs.readFileSync(path.join(ACE, 'output', 'umbra', 'semilla.json'), 'utf8')).semilla); } catch { return semilla; } })();
fs.writeFileSync('musica.json', JSON.stringify({ texto, segundos, generado: GENERAR, desde, variacion_db: Math.round(mejor.desv * 10) / 10, semilla: usada, generador: 'ACE-Step 1.5 (acestep-v15-turbo)', tardo_s: Math.round((Date.now() - t0) / 1000) }, null, 2));
paso(`musica.wav lista en ${Math.round((Date.now() - t0) / 1000)} s`);
