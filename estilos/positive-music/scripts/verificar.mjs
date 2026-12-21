// Comprueba la entrega: 1920×1080 H.264 + AAC, y vídeo y audio con la duración del montaje (±1 s).
import fs from 'node:fs';
import { correr, paso } from './comun.mjs';

const { segundos } = JSON.parse(fs.readFileSync('montaje.json', 'utf8'));
const p = JSON.parse(await correr('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', 'out/video.mp4']));
const v = p.streams.find((s) => s.codec_type === 'video');
const a = p.streams.find((s) => s.codec_type === 'audio');
const fallos = [];
if (!v || v.codec_name !== 'h264' || v.width !== 1920 || v.height !== 1080) fallos.push(`vídeo: ${v?.codec_name} ${v?.width}×${v?.height} (se esperaba h264 1920×1080)`);
if (!a || a.codec_name !== 'aac') fallos.push(`audio: ${a?.codec_name ?? 'ninguno'} (se esperaba aac)`);
const dur = Number(p.format.duration);
if (Math.abs(dur - segundos) > 1) fallos.push(`duración ${dur.toFixed(1)} s (se esperaban ${segundos.toFixed(1)} s)`);
for (const s of [v, a]) if (s?.duration && Math.abs(Number(s.duration) - segundos) > 1) fallos.push(`${s.codec_type}: ${Number(s.duration).toFixed(1)} s`);
for (const f of ['out/miniatura.jpg', 'out/metadatos.txt']) if (!fs.existsSync(f)) fallos.push(`falta ${f}`);
if (fallos.length) { console.error(`✖ Entrega con problemas:\n- ${fallos.join('\n- ')}`); process.exit(1); }
paso(`✔ Entrega correcta: ${(dur / 60).toFixed(1)} min, 1920×1080 h264 + aac`);
