// Bucle de audio: bucle.wav (48 kHz, estéreo, 16 bits) de AUDIO.bloque segundos cuyo final empalma con su inicio.
// 1) cada pista de naturaleza de mezcla.json se decodifica (sin 2 s de cada extremo) y, si es corta, se repite
//    empalmándola consigo misma (fundido de 3 s). Máximo DOS: una grabación de base y un detalle suave. Cada una se
//    limpia de zumbido grave y se iguala en sonoridad ANTES de aplicar su volumen → bus de NATURALEZA;
// 2) la música de ACE-Step (musica.wav, de musica.mjs) → bus de MÚSICA;
// 3) los dos buses se igualan en sonoridad y se reparten según la opción «Música» (p. ej. 25 % → música × 0,25 y
//    naturaleza × 0,75: la música queda ~9,5 dB por debajo); 4) los últimos AUDIO.union s se funden sobre el
//    inicio (potencia constante); 5) ganancia CONSTANTE hacia el objetivo de sonoridad. Si los picos (gotas,
//    chapoteos) pasan de −1 dBFS, un limitador baja solo esos instantes, como mucho LIMITE_MAX dB; se aplica
//    sobre el bucle rodeado de sí mismo, para que la unión no cambie.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO, SONIDOS, catalogo, correr, opciones, paso } from './comun.mjs';

const { tasa, bloque, union } = AUDIO;
const CANALES = 2;
const MUSICA = new Set(['piano', 'pads', 'cuencos']); // categorías antiguas de Freesound: ya no se usan
// Volumen del detalle respecto a la base (ya igualadas): entre −20 dB y −8 dB.
const DETALLE = { min: 0.1, max: 0.4, normal: 0.3 };
const GANANCIA_MAX = 20; // dB: una grabación casi muda no se sube más, porque solo se oiría su siseo
const LIMITE_MAX = 8;
const o = opciones();
const objetivo = o.objetivo === 'dormir' ? -22 : -18;

const mezcla = JSON.parse(fs.readFileSync('mezcla.json', 'utf8'));
const cat = catalogo();
const pistas = [];
for (const p of mezcla.pistas ?? []) {
  const s = cat.find((x) => x.id === p.id);
  if (!s) { paso(`⚠ ${p.id} no está en la biblioteca: se ignora`); continue; }
  if (MUSICA.has(s.categoria)) { paso(`La música sale de ACE-Step, no de la biblioteca: se quita ${s.nombre}`); continue; }
  const ruta = path.join(SONIDOS, s.archivo);
  if (!fs.existsSync(ruta)) { paso(`⚠ falta el archivo ${s.archivo}: se ignora`); continue; }
  pistas.push({ ...s, ruta, papel: p.papel, pedido: Number(p.volumen) });
}
// Una sola grabación manda; como mucho, un detalle. Más capas de agua juntas suenan a ruido.
const base = pistas.find((p) => p.papel === 'base') ?? pistas[0];
const detalle = pistas.find((p) => p !== base && p.papel === 'detalle') ?? pistas.find((p) => p !== base);
for (const p of pistas) if (p !== base && p !== detalle) paso(`Se quita ${p.nombre}: solo va una grabación y un detalle`);
pistas.length = 0;
if (base) pistas.push({ ...base, papel: 'base', volumen: 1 });
if (detalle) pistas.push({ ...detalle, papel: 'detalle', volumen: Math.max(DETALLE.min, Math.min(DETALLE.max, detalle.pedido || DETALLE.normal)) });
const conMusica = o.musica > 0 && fs.existsSync('musica.wav');
if (o.musica > 0 && !conMusica) throw new Error('Falta musica.wav (la genera musica.mjs con ACE-Step)');
if (!pistas.length && o.musica < 100) throw new Error('mezcla.json no tiene ninguna pista válida de la biblioteca: pide cambios en «Análisis de la música» (o descarga la biblioteca en Ajustes)');

const db = (x) => Math.pow(10, x / 20);
const N = (bloque + union) * tasa; // muestras por canal que necesita la mezcla antes de cerrar el bucle
const naturaleza = new Float32Array(N * CANALES);

async function decodificar(s) {
  const recorte = s.ruta === 'musica.wav' ? [] : s.duracion >= 30 ? ['-ss', '2', '-t', String(Math.min(s.duracion - 4, bloque + union + 2))] : [];
  const buf = await correr('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...recorte, '-i', s.ruta, ...(s.corte ? ['-af', `highpass=f=${s.corte},highpass=f=${s.corte}`] : []), '-f', 'f32le', '-ac', String(CANALES), '-ar', String(tasa), '-'], { binario: true });
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
}

/** Hace que t (intercalado) empalme consigo mismo: devuelve t sin sus últimas y muestras, fundidas sobre el inicio. */
function empalmar(t, y) {
  const n = t.length / CANALES - y;
  const r = t.slice(0, n * CANALES);
  for (let i = 0; i < y; i++) {
    const a = Math.sqrt(i / y), b = Math.sqrt(1 - i / y);
    for (let c = 0; c < CANALES; c++) r[i * CANALES + c] = t[i * CANALES + c] * a + t[(n + i) * CANALES + c] * b;
  }
  return r;
}

for (const s of pistas) {
  // Fuera el zumbido grave (viento en el micrófono, tráfico lejano); en las tormentas se respeta el trueno.
  const t = await decodificar({ ...s, corte: s.categoria === 'tormenta' ? 35 : 80 });
  const propio = await medir(t, 'pista');
  const gan = Number.isFinite(propio) ? db(Math.min(GANANCIA_MAX, -23 - propio)) * s.volumen : s.volumen;
  const largo = t.length / CANALES;
  let fuente = t, periodo = largo;
  if (largo < N) {
    const y = Math.min(3 * tasa, Math.floor(largo / 4));
    fuente = empalmar(t, y);
    periodo = fuente.length / CANALES;
    paso(`${s.nombre} (${(largo / tasa).toFixed(0)} s) se repite empalmada (fundido ${(y / tasa).toFixed(1)} s)`);
  } else paso(`${s.nombre} (${s.categoria}) a volumen ${s.volumen}`);
  for (let i = 0; i < N; i++) {
    const k = (i % periodo) * CANALES;
    for (let c = 0; c < CANALES; c++) naturaleza[i * CANALES + c] += fuente[k + c] * gan;
  }
}

/** Sonoridad integrada (LUFS) de un audio intercalado; loudnorm solo mide. */
async function medir(buf, nombre) {
  const crudo = `${nombre}.f32`;
  fs.writeFileSync(crudo, Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength));
  try {
    const m = await new Promise((resolve, reject) => {
      import('node:child_process').then(({ spawn }) => {
        const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(tasa), '-ac', String(CANALES), '-i', crudo, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { windowsHide: true });
        let err = '';
        p.stderr.on('data', (d) => (err += d));
        p.on('close', () => { const x = err.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/); x ? resolve(JSON.parse(x[0])) : reject(new Error(`No se pudo medir la sonoridad:\n${err.slice(-800)}`)); });
      });
    });
    return Number(m.input_i);
  } finally { fs.rmSync(crudo, { force: true }); }
}

// Reparto música / naturaleza: cada bus se lleva a la misma sonoridad (−23 LUFS) y se pondera con su porcentaje.
const p = o.musica / 100;
const mix = new Float32Array(N * CANALES);
if (pistas.length && p < 1) {
  const l = await medir(naturaleza, 'naturaleza');
  const g = Number.isFinite(l) ? db(-23 - l) * (1 - p) : 1 - p;
  for (let i = 0; i < mix.length; i++) mix[i] += naturaleza[i] * g;
}
if (conMusica) {
  const m = await decodificar({ ruta: 'musica.wav', duracion: bloque + union + 4 });
  if (m.length / CANALES < N) throw new Error(`musica.wav dura ${(m.length / CANALES / tasa).toFixed(0)} s: necesita ${bloque + union} s`);
  const l = await medir(m.subarray(0, N * CANALES), 'musica');
  const g = Number.isFinite(l) ? db(-23 - l) * p : p;
  for (let i = 0; i < mix.length; i++) mix[i] += m[i] * g;
  paso(`Música de ACE-Step al ${o.musica} % (naturaleza al ${100 - o.musica} %)`);
} else paso('100 % naturaleza, sin música');

// Cerrar el bucle: los últimos «union» s se funden sobre el inicio.
const L = bloque * tasa, X = union * tasa;
const bucle = mix.slice(0, L * CANALES);
for (let i = 0; i < X; i++) {
  const a = Math.sqrt(i / X), b = Math.sqrt(1 - i / X);
  for (let c = 0; c < CANALES; c++) bucle[i * CANALES + c] = mix[i * CANALES + c] * a + mix[(L + i) * CANALES + c] * b;
}

// Sonoridad integrada → ganancia constante.
const lufs = await medir(bucle, 'bucle');
let pico = 0;
for (let i = 0; i < bucle.length; i++) pico = Math.max(pico, Math.abs(bucle[i]));
let ganancia = Math.pow(10, (objetivo - lufs) / 20);
const techo = db(-1);
ganancia = Math.min(ganancia, (techo / pico) * db(LIMITE_MAX));
let finalLufs = lufs + 20 * Math.log10(ganancia);
if (pico * ganancia > techo) {
  paso(`Se suavizan los picos (hasta ${(20 * Math.log10(pico * ganancia / techo)).toFixed(1)} dB) para llegar al volumen objetivo`);
  const M = 5 * tasa * CANALES; // margen: el limitador llega a la unión en el mismo estado por los dos lados
  const largo = new Float32Array(bucle.length + 2 * M);
  largo.set(bucle.subarray(bucle.length - M), 0);
  largo.set(bucle, M);
  largo.set(bucle.subarray(0, M), M + bucle.length);
  for (let i = 0; i < largo.length; i++) largo[i] *= ganancia;
  fs.writeFileSync('limite.f32', Buffer.from(largo.buffer));
  try {
    const crudo = ['-f', 'f32le', '-ar', String(tasa), '-ac', String(CANALES)];
    const buf = await correr('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...crudo, '-i', 'limite.f32', '-af', `alimiter=limit=${techo.toFixed(4)}:attack=5:release=80:level=false:latency=true`, ...crudo, '-'], { binario: true });
    const lim = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    if (lim.length !== largo.length) throw new Error(`El limitador devolvió ${lim.length} muestras en vez de ${largo.length}`);
    bucle.set(lim.subarray(M, M + bucle.length));
  } finally { fs.rmSync('limite.f32', { force: true }); }
  ganancia = 1;
  pico = 0;
  for (let i = 0; i < bucle.length; i++) pico = Math.max(pico, Math.abs(bucle[i]));
  finalLufs = await medir(bucle, 'bucle');
}

// WAV de 16 bits.
const datos = Buffer.alloc(bucle.length * 2);
for (let i = 0; i < bucle.length; i++) datos.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(bucle[i] * ganancia * 32767))), i * 2);
const cab = Buffer.alloc(44);
cab.write('RIFF', 0); cab.writeUInt32LE(36 + datos.length, 4); cab.write('WAVE', 8); cab.write('fmt ', 12);
cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(CANALES, 22); cab.writeUInt32LE(tasa, 24);
cab.writeUInt32LE(tasa * CANALES * 2, 28); cab.writeUInt16LE(CANALES * 2, 32); cab.writeUInt16LE(16, 34);
cab.write('data', 36); cab.writeUInt32LE(datos.length, 40);
fs.writeFileSync('bucle.wav', Buffer.concat([cab, datos]));
fs.writeFileSync('bucle_audio.json', JSON.stringify({
  segundos: bloque, union, objetivo_lufs: objetivo, musica_pct: o.musica,
  musica: conMusica ? JSON.parse(fs.existsSync('musica.json') ? fs.readFileSync('musica.json', 'utf8') : '{}') : null, lufs: Math.round(finalLufs * 10) / 10, pico_dbfs: Math.round(20 * Math.log10(pico * ganancia) * 10) / 10,
  pistas: pistas.map((p) => ({ id: p.id, nombre: p.nombre, categoria: p.categoria, papel: p.papel, volumen: p.volumen, autor: p.autor, url: p.url, licencia: p.licencia })),
}, null, 2));
paso(`bucle.wav listo: ${bloque} s, ${finalLufs.toFixed(1)} LUFS (objetivo ${objetivo})${finalLufs < objetivo - 0.5 ? ' — algo más bajo para no saturar' : ''}`);
