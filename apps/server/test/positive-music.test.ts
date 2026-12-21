// Scripts del estilo Positive Music con ffmpeg real y sonidos sintéticos (sin Claude): npx tsx test/positive-music.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dir = path.dirname(fileURLToPath(import.meta.url));
const ESTILO = path.resolve(dir, '../../../estilos/positive-music');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-'));
const sonidos = path.join(tmp, 'sonidos');
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const ff = (...a: string[]) => { const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...a]); if (r.status) throw new Error(String(r.stderr)); };
const probe = (f: string, ...a: string[]) => spawnSync('ffprobe', ['-v', 'error', ...a, f], { encoding: 'utf8' }).stdout.trim();
const env = { ...process.env, PLATAFORMA_SONIDOS: sonidos };
function script(trabajo: string, nombre: string) {
  const t = Date.now();
  const r = spawnSync('node', [path.join(ESTILO, 'scripts', `${nombre}.mjs`)], { cwd: trabajo, env, encoding: 'utf8' });
  const s = ((Date.now() - t) / 1000).toFixed(1);
  if (r.status !== 0) { console.log(r.stdout, r.stderr); ok(`${nombre} (${s} s)`, false); return ''; }
  console.log(`  ${nombre} (${s} s): ${r.stdout.trim().split('\n').at(-1)}`);
  return r.stdout;
}
/** Salto máximo entre muestras alrededor de «t» comparado con el salto medio del resto. */
function saltoEn(wav: string, t: number) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', wav, '-f', 'f32le', '-ac', '1', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.byteLength / 4));
  let medio = 0;
  for (let i = 1; i < x.length; i++) medio += Math.abs(x[i] - x[i - 1]);
  medio /= x.length - 1;
  const c = Math.round(t * 48000);
  // en el propio bucle.wav la unión es el paso del final al inicio
  const salto = t === 0 ? Math.abs(x[0] - x[x.length - 1]) : Math.max(...Array.from({ length: 20 }, (_, k) => Math.abs(x[c - 10 + k + 1] - x[c - 10 + k])));
  return { salto, medio, ratio: salto / medio };
}

// --- Biblioteca sintética ---
for (const c of ['lluvia', 'piano', 'pajaros']) fs.mkdirSync(path.join(sonidos, c), { recursive: true });
ff('-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.3:d=200', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', path.join(sonidos, 'lluvia/1-lluvia.mp3'));
ff('-f', 'lavfi', '-i', 'sine=frequency=220:d=70', '-f', 'lavfi', '-i', 'sine=frequency=330:d=70', '-filter_complex', 'amix=inputs=2,volume=0.5', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', path.join(sonidos, 'piano/2-piano.mp3'));
ff('-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.05:d=40', '-af', 'highpass=f=3000', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', path.join(sonidos, 'pajaros/3-pajaros.mp3'));
const sonido = (id: string, categoria: string, archivo: string, duracion: number) => ({ id, categoria, archivo, nombre: `Prueba ${categoria}`, autor: 'tester', licencia: 'CC0 1.0', url: `https://freesound.org/s/${id}/`, duracion, etiquetas: ['test'], fuente: 'freesound' });
fs.writeFileSync(path.join(sonidos, 'catalogo.json'), JSON.stringify({ sonidos: [
  sonido('freesound-1', 'lluvia', 'lluvia/1-lluvia.mp3', 200), sonido('freesound-2', 'piano', 'piano/2-piano.mp3', 70), sonido('freesound-3', 'pajaros', 'pajaros/3-pajaros.mp3', 40),
] }));

function proyecto(nombre: string, estilo: Record<string, unknown>, medio: (entrada: string) => void) {
  const raiz = path.join(tmp, nombre), trabajo = path.join(raiz, 'trabajo'), entrada = path.join(raiz, 'entrada');
  fs.mkdirSync(trabajo, { recursive: true }); fs.mkdirSync(entrada, { recursive: true });
  medio(entrada);
  fs.writeFileSync(path.join(trabajo, 'umbra_opciones.json'), JSON.stringify({ estilo: { duracion: 4, audio: 'musica_naturaleza', objetivo: 'dormir', idioma: 'en', clip: 'listo', ...estilo } }));
  fs.writeFileSync(path.join(trabajo, 'mezcla.json'), JSON.stringify({ pistas: [
    { id: 'freesound-1', volumen: 0.9, papel: 'base' }, { id: 'freesound-2', volumen: 0.5, papel: 'musica' }, { id: 'freesound-3', volumen: 0.3, papel: 'detalle' }, { id: 'freesound-999', volumen: 1 },
  ] }));
  fs.writeFileSync(path.join(trabajo, 'metadatos.md'), '# Relaxing Rain & Piano for Deep Sleep · 4 Minutes\n\n## Descripción\nTest.\n\n## Etiquetas\nrain, piano\n');
  return trabajo;
}

// --- Validación de la ficha con el cargador de la plataforma ---
process.env.PLATAFORMA_ESTILOS = path.resolve(ESTILO, '..');
process.env.PLATAFORMA_PROYECTOS = path.join(tmp, 'proyectos');
process.env.PLATAFORMA_DATOS = path.join(tmp, 'datos');
const { estilo } = await import('../src/estilos/cargador.js');
const e = estilo('positive-music');
ok(`estilo.json válido${e?.errores.length ? `: ${e.errores.join('; ')}` : ''}`, !!e && e.errores.length === 0);

// --- Imagen: todo el flujo local ---
const t1 = proyecto('imagen', {}, (entrada) => ff('-f', 'lavfi', '-i', 'testsrc2=size=1600x1200', '-frames:v', '1', path.join(entrada, 'medio.png')));
script(t1, 'sonidos');
const disp = fs.readFileSync(path.join(t1, 'sonidos_disponibles.md'), 'utf8');
ok('sonidos_disponibles.md con ids y la música marcada', disp.includes('freesound-1') && disp.includes('Piano (música) — tipo música'));
script(t1, 'bucle_video');
ok(`bucle.mp4: 150 fotogramas, 1920×1080`, probe(path.join(t1, 'bucle.mp4'), '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'csv=p=0') === '1920,1080,150');
const claves = probe(path.join(t1, 'bucle.mp4'), '-skip_frame', 'nokey', '-select_streams', 'v', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0');
ok(`un solo fotograma clave por bucle (${claves})`, claves === '1');
ok('miniatura.jpg 1280×720', probe(path.join(t1, 'miniatura.jpg'), '-show_entries', 'stream=width,height', '-of', 'csv=p=0') === '1280,720');
const salida = script(t1, 'bucle_audio');
ok('ignora el id inexistente', salida.includes('freesound-999 no está'));
const info = JSON.parse(fs.readFileSync(path.join(t1, 'bucle_audio.json'), 'utf8'));
ok(`bucle.wav de 180 s (${probe(path.join(t1, 'bucle.wav'), '-show_entries', 'format=duration', '-of', 'csv=p=0')})`, Math.abs(Number(probe(path.join(t1, 'bucle.wav'), '-show_entries', 'format=duration', '-of', 'csv=p=0')) - 180) < 0.01);
ok(`sonoridad para dormir ≈ −22 LUFS o menos (${info.lufs}, pico ${info.pico_dbfs} dBFS)`, info.lufs <= -21.5 && info.pico_dbfs <= -0.9);
ok('la pista corta se repite empalmada', salida.includes('se repite empalmada'));
const u = saltoEn(path.join(t1, 'bucle.wav'), 0);
ok(`unión del bucle de audio sin salto (salto ${u.salto.toFixed(4)} vs medio ${u.medio.toFixed(4)}, ×${u.ratio.toFixed(1)})`, u.ratio < 8);
script(t1, 'prueba');
ok(`prueba_1min.mp4 de 60 s`, Math.abs(Number(probe(path.join(t1, 'out/prueba_1min.mp4'), '-show_entries', 'format=duration', '-of', 'csv=p=0')) - 60) < 0.2);
script(t1, 'montar');
const v = path.join(t1, 'out/video.mp4');
ok(`video.mp4 de 4 min (${probe(v, '-show_entries', 'format=duration', '-of', 'csv=p=0')} s)`, Math.abs(Number(probe(v, '-show_entries', 'format=duration', '-of', 'csv=p=0')) - 240) < 1);
const s180 = saltoEn(v, 180);
ok(`en el vídeo final, la vuelta del audio (3:00) no salta (×${s180.ratio.toFixed(1)} el salto medio)`, s180.ratio < 8);
const meta = fs.readFileSync(path.join(t1, 'out/metadatos.txt'), 'utf8');
ok('metadatos.txt con título y créditos de Freesound', meta.startsWith('# Relaxing Rain') && meta.includes('## Créditos (Freesound)') && meta.includes('de tester (CC0 1.0)'));
ok('verificar: entrega correcta', script(t1, 'verificar').includes('Entrega correcta'));

// --- Solo naturaleza: se quita la música ---
const t2 = proyecto('natural', { audio: 'naturaleza', objetivo: 'estudiar', duracion: 1 }, (entrada) => ff('-f', 'lavfi', '-i', 'testsrc2=size=1280x720', '-frames:v', '1', path.join(entrada, 'medio.jpg')));
script(t2, 'bucle_audio');
const i2 = JSON.parse(fs.readFileSync(path.join(t2, 'bucle_audio.json'), 'utf8'));
ok(`solo naturaleza: sin piano (${i2.pistas.map((p: any) => p.categoria).join(', ')}) y objetivo −18 (${i2.lufs})`, !i2.pistas.some((p: any) => p.categoria === 'piano') && i2.objetivo_lufs === -18);

// --- Clips: tal cual y fundido ---
const clip = (entrada: string) => ff('-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25', '-t', '4', '-pix_fmt', 'yuv420p', path.join(entrada, 'medio.mp4'));
const t3 = proyecto('clip-listo', { clip: 'listo' }, clip);
script(t3, 'bucle_video');
ok('clip «listo»: 4 s → 120 fotogramas a 30 fps', JSON.parse(fs.readFileSync(path.join(t3, 'bucle_video.json'), 'utf8')).frames === 120);
const t4 = proyecto('clip-fundir', { clip: 'fundir' }, clip);
script(t4, 'bucle_video');
const f4 = probe(path.join(t4, 'bucle.mp4'), '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0');
ok(`clip «fundir»: 4 s → bucle de 3 s (${f4} fotogramas)`, f4 === '90');

console.log(`\nCarpeta de la prueba: ${tmp}`);
process.exit(fallos ? 1 : 0);
