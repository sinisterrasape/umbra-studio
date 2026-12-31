import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encolar } from '../jobs/cola.js';
import { ejecutar } from '../util.js';

const SCRIPT_WHISPER = fileURLToPath(new URL('../../scripts/transcribir.py', import.meta.url));

export interface OpcionesEntrada {
  /** Link (http/https) o ruta de un archivo de vídeo local. */
  origen: string;
  carpeta: string; // <proyecto>/entrada
  proyectoId?: string;
  carpetaLogs?: string;
  aviso?: (texto: string) => void;
}

export interface DatosEntrada {
  video: string;
  duracion: number;
  ancho: number;
  alto: number;
  fps: number;
  titulo?: string;
  transcripcion: 'subtitulos' | 'whisper' | 'ninguna';
}

/** YouTube necesita un motor de JavaScript para dar todos los formatos: se usa el mismo Node de la plataforma. */
const falso = process.env.PLATAFORMA_YTDLP_FAKE;
export const YTDLP = [...(falso ? [process.execPath, falso] : ['yt-dlp']), '--no-playlist', '--no-progress', '--js-runtimes', `node:${process.execPath}`];

/** YouTube pide comprobar que no eres un robot, o una pausa. No se salta ni se insiste: se usa otro camino. */
export class Verificacion extends Error {
  constructor() { super('YouTube no deja bajar este vídeo ahora: pide comprobar que no eres un robot. No significa que el vídeo sea privado ni que Umbra esté mal.'); }
}
export const pideVerificacion = (log: string) => /not a bot|HTTP Error 429|too many requests/i.test(log);

export const esLink = (s: string) => /^https?:\/\//i.test(s.trim());

export function plataformaDe(link: string): string {
  const h = (() => { try { return new URL(link).hostname.toLowerCase(); } catch { return ''; } })();
  if (/youtube\.com|youtu\.be/.test(h)) return 'YouTube';
  if (/instagram\.com/.test(h)) return 'Instagram';
  if (/facebook\.com|fb\.watch/.test(h)) return 'Facebook';
  if (/tiktok\.com/.test(h)) return 'TikTok';
  return h || 'desconocida';
}

const paso = (o: OpcionesEntrada, nombre: string, comando: string[], recurso: 'cpu' | 'gpu' = 'cpu') =>
  encolar({ nombre, comando, cwd: o.carpeta, recurso, proyectoId: o.proyectoId, fase: 'entrada', carpetaLogs: o.carpetaLogs });

/** Fase 1 común a todos los estilos: descargar o copiar, ffprobe, audio, fotogramas y transcripción. Todo local. */
export async function prepararEntrada(o: OpcionesEntrada): Promise<DatosEntrada> {
  const aviso = o.aviso ?? (() => {});
  fs.mkdirSync(path.join(o.carpeta, 'fotogramas'), { recursive: true });
  let video: string;
  let titulo: string | undefined;
  let descripcion = '';
  let autor = '';

  if (esLink(o.origen)) {
    const esYouTube = plataformaDe(o.origen) === 'YouTube';
    aviso(`Leyendo la ficha del vídeo en ${plataformaDe(o.origen)}…`);
    const ficha = await paso(o, 'ficha', [...YTDLP, '--skip-download', '--write-info-json', '-o', 'original.%(ext)s', o.origen]);
    if (!ficha.ok && esYouTube && pideVerificacion(ficha.resumen)) throw new Verificacion();
    if (!ficha.ok) throw new Error(`No se pudo leer el vídeo:\n${ficha.resumen}${pistaDescarga(o.origen, ficha.resumen)}`);
    let info: any = {};
    try {
      info = JSON.parse(fs.readFileSync(path.join(o.carpeta, 'original.info.json'), 'utf8'));
      titulo = info.title;
      descripcion = info.description ?? '';
      autor = info.uploader ?? info.channel ?? '';
    } catch { /* sin info.json */ }
    // El vídeo de referencia solo se mira (fotogramas a 480 px) y se escucha: basta una copia ligera. La ficha ya
    // leída se reutiliza para bajar a la vez el vídeo y los subtítulos sin volver a preguntar a la página.
    const conFicha = ['--load-info-json', 'original.info.json'];
    const bajar = (nombre: string, origen: string[]) => paso(o, nombre, [...YTDLP, '-S', 'lang,res:360,+size,+br', '-N', '4',
      '--merge-output-format', 'mp4', '-o', 'original.%(ext)s', ...origen]);
    aviso('Descargando el texto y una copia ligera del vídeo…');
    const [r] = await Promise.all([
      // A veces la dirección de la ficha caduca o la página la rechaza (HTTP 403): segundo intento desde el link.
      bajar('descarga', conFicha).then((x) => (x.ok || (esYouTube && pideVerificacion(x.resumen)) ? x : bajar('descarga-2', [o.origen]))),
      // Subtítulos: UN solo idioma por petición, el original (`<idioma>-orig`); pedir varios da HTTP 429.
      // Si fallan, la descarga sigue siendo válida.
      (async () => {
        for (const idioma of idiomasSubtitulos(info)) {
          await paso(o, `subtitulos-${idioma}`, [...YTDLP, '--skip-download', '--write-subs', '--write-auto-subs',
            '--sub-langs', idioma, '--sub-format', 'vtt', '-o', 'subs.%(ext)s', ...conFicha]);
          if (fs.readdirSync(o.carpeta).some((f) => f.endsWith('.vtt'))) break;
        }
      })(),
    ]);
    if (!r.ok && esYouTube && pideVerificacion(r.resumen)) throw new Verificacion();
    if (!r.ok) throw new Error(`No se pudo descargar el vídeo:\n${r.resumen}${pistaDescarga(o.origen, r.resumen)}`);
    video = buscar(o.carpeta, /^original\.(mp4|mkv|webm|mov)$/) ?? '';
    if (!video) throw new Error('yt-dlp terminó pero no aparece el vídeo descargado');
  } else {
    const ruta = o.origen.trim().replace(/^"|"$/g, '');
    if (!fs.existsSync(ruta)) throw new Error(`No existe el archivo: ${ruta}`);
    video = `original${path.extname(ruta).toLowerCase() || '.mp4'}`;
    if (path.resolve(ruta) !== path.resolve(o.carpeta, video)) {
      aviso('Copiando el archivo local…');
      await fs.promises.copyFile(ruta, path.join(o.carpeta, video));
    }
    titulo = path.basename(ruta, path.extname(ruta));
  }

  aviso('Leyendo datos del vídeo (ffprobe)…');
  const pr = await ejecutar('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', video], { cwd: o.carpeta });
  if (pr.codigo !== 0) throw new Error(`ffprobe no reconoce el vídeo:\n${pr.error.slice(-1500)}`);
  fs.writeFileSync(path.join(o.carpeta, 'ffprobe.json'), pr.salida);
  const probe = JSON.parse(pr.salida);
  const v = probe.streams.find((s: any) => s.codec_type === 'video');
  const tieneAudio = probe.streams.some((s: any) => s.codec_type === 'audio');
  if (!v) throw new Error('El archivo no tiene pista de vídeo');
  const duracion = Number(probe.format.duration ?? v.duration ?? 0);
  const [n, d] = String(v.avg_frame_rate ?? '0/1').split('/').map(Number);
  const datos: DatosEntrada = { video, duracion, ancho: v.width, alto: v.height, fps: d ? Math.round((n / d) * 100) / 100 : 0, titulo, transcripcion: 'ninguna' };

  aviso('Extrayendo audio y fotogramas…');
  // Todo el vídeo: 24 imágenes, o hasta 96 si es largo. Y aparte el primer minuto, que marca el estilo: 60, una por segundo.
  const veces = Math.min(4, Math.max(1, Math.ceil(duracion / 120))), total = 24 * veces, hojas = 'scale=320:-2,tile=6x';
  const primero = Math.min(60, Math.max(duracion, 1));
  fs.mkdirSync(path.join(o.carpeta, 'inicio'), { recursive: true });
  const [audio, fotos, inicio] = await Promise.all([
    tieneAudio ? paso(o, 'audio', ['ffmpeg', '-y', '-hide_banner', '-i', video, '-vn', '-ac', '1', '-ar', '16000', 'audio.wav']) : Promise.resolve(null),
    paso(o, 'fotogramas', ['ffmpeg', '-y', '-hide_banner', '-i', video, '-vf', `fps=${(total / Math.max(duracion, 1)).toFixed(5)},scale=480:-2`,
      '-frames:v', String(total), '-q:v', '4', 'fotogramas/%03d.jpg']),
    paso(o, 'inicio', ['ffmpeg', '-y', '-hide_banner', '-t', '60', '-i', video, '-vf', `fps=${Math.min(8, 60 / primero).toFixed(5)},scale=480:-2`, '-frames:v', '60', '-q:v', '4', 'inicio/%03d.jpg']),
  ]);
  if (audio && !audio.ok) aviso('No se pudo extraer el audio (sigo sin él).');
  if (!fotos.ok) throw new Error(`No se pudieron extraer los fotogramas:\n${fotos.resumen}`);
  const hoja = (nombre: string, de: string, vf: string, cuantas: number, a: string) => paso(o, nombre, ['ffmpeg', '-y', '-hide_banner', '-i', `${de}/%03d.jpg`, '-vf', vf, '-frames:v', String(cuantas), a]);
  await Promise.all([
    hoja('hoja', 'fotogramas', `select='not(mod(n,${veces}))',${hojas}4:padding=4`, 1, 'hoja_fotogramas.jpg'),
    ...(veces > 1 ? [hoja('hojas', 'fotogramas', `${hojas}4:padding=4`, veces, 'hoja_detalle_%d.jpg')] : []),
    ...(inicio.ok ? [hoja('hoja-inicio', 'inicio', `${hojas}5:padding=4`, 2, 'hoja_inicio_%d.jpg')] : []),
  ]);

  // Transcripción: subtítulos del vídeo si los hay; si no, Whisper (si está instalado).
  const vtt = preferirSub(o.carpeta);
  if (vtt) {
    fs.writeFileSync(path.join(o.carpeta, 'transcripcion.txt'), `# Transcripción (subtítulos: ${vtt})\n\n${vttATexto(fs.readFileSync(path.join(o.carpeta, vtt), 'utf8'))}`);
    datos.transcripcion = 'subtitulos';
  } else if (tieneAudio && audio?.ok) {
    const w = await ejecutar('python', ['-c', 'import faster_whisper'], { timeoutMs: 30000 });
    if (w.codigo === 0) {
      aviso('Transcribiendo con Whisper…');
      const t = await paso(o, 'whisper', ['python', SCRIPT_WHISPER, 'audio.wav', 'transcripcion.txt'], 'gpu');
      if (t.ok) datos.transcripcion = 'whisper';
      else aviso('No se pudo transcribir la voz (sigo con el audio y los fotogramas).');
    }
  }
  if (datos.transcripcion === 'ninguna') {
    fs.writeFileSync(path.join(o.carpeta, 'transcripcion.txt'), tieneAudio
      ? '(Sin transcripción: el vídeo no trae subtítulos y Whisper no está instalado o ha fallado. Usa el audio y los fotogramas.)\n'
      : '(El vídeo no tiene audio.)\n');
  }

  fs.writeFileSync(path.join(o.carpeta, 'RESUMEN.md'), resumen(o.origen, datos, autor, descripcion, tieneAudio, fs.readdirSync(o.carpeta).sort()));
  fs.writeFileSync(path.join(o.carpeta, 'entrada.json'), JSON.stringify(datos, null, 2));
  return datos;
}

/** Consejo para los fallos de descarga más habituales. */
export function pistaDescarga(link: string, log: string): string {
  if (/impersonat|IP address is blocked/i.test(log) && plataformaDe(link) === 'TikTok')
    return '\n\nTikTok exige suplantación de navegador: instala `python -m pip install curl_cffi` y reintenta.';
  if (/no such option.*js-runtimes/i.test(log)) return '\n\nyt-dlp está anticuado: actualízalo con `python -m pip install -U "yt-dlp[default]"` y reintenta.';
  if (/cookies|login|logged-in|empty media/i.test(log))
    return '\n\nEl vídeo parece privado o requiere iniciar sesión: descárgalo tú y súbelo como archivo.';
  return '';
}

function buscar(dir: string, re: RegExp) {
  return fs.readdirSync(dir).find((f) => re.test(f));
}

/**
 * Idiomas a pedir, de uno en uno y en orden: primero los automáticos del idioma original (`<idioma>-orig`),
 * después los subtítulos manuales de ese idioma. Se deducen de original.info.json.
 */
export function idiomasSubtitulos(info: any): string[] {
  const auto = Object.keys(info?.automatic_captions ?? {});
  const manual = Object.keys(info?.subtitles ?? {}).filter((k) => k !== 'live_chat');
  const base = String(info?.language ?? '').split('-')[0];
  const lista = [
    ...auto.filter((k) => k.endsWith('-orig')),
    ...(base ? [`${base}-orig`] : []),
    ...(base ? manual.filter((k) => k.split('-')[0] === base) : []),
    ...manual.slice(0, 1),
  ];
  return [...new Set(lista)].slice(0, 3);
}

function preferirSub(dir: string) {
  const subs = fs.readdirSync(dir).filter((f) => f.endsWith('.vtt'));
  return subs.find((s) => s.includes('-orig.')) ?? subs[0];
}

/** Convierte WebVTT (incluidos los subtítulos automáticos de YouTube, que repiten líneas) en texto con marcas de tiempo. */
export function vttATexto(vtt: string): string {
  const salida: string[] = [];
  let ultimo = '';
  for (const bloque of vtt.replace(/\r/g, '').split(/\n\n+/)) {
    const lineas = bloque.split('\n');
    const i = lineas.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const inicio = lineas[i].split('-->')[0].trim().replace(/\.\d+$/, '').replace(/^00:/, '');
    for (const l of lineas.slice(i + 1)) {
      const t = l.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
      if (!t || t === ultimo) continue;
      ultimo = t;
      salida.push(`[${inicio}] ${t}`);
    }
  }
  return salida.join('\n') + '\n';
}

function resumen(origen: string, d: DatosEntrada, autor: string, descripcion: string, audio: boolean, archivos: string[]) {
  const hojas = (de: string, que: string) => { const n = archivos.filter((f) => f.startsWith(de)); return n.length ? `- ${n.map((f) => `\`${f}\``).join(', ')}: ${que}\n` : ''; };
  const min = Math.floor(d.duracion / 60), seg = Math.round(d.duracion % 60);
  return `# Material de entrada

- Origen: ${origen}${esLink(origen) ? ` (${plataformaDe(origen)})` : ' (archivo local)'}
- Título: ${d.titulo ?? '—'}${autor ? `\n- Autor: ${autor}` : ''}
- Duración: ${min}:${String(seg).padStart(2, '0')} · ${d.ancho}×${d.alto} · ${d.fps} fps · ${d.alto > d.ancho ? 'vertical' : 'horizontal'}
- Audio: ${audio ? 'sí (audio.wav, mono 16 kHz)' : 'no'}
- Transcripción: ${d.transcripcion} → transcripcion.txt

## Archivos
- \`${d.video}\`: ${esLink(origen) ? 'copia ligera del vídeo (unos 360p): sirve para ver qué pasa, no para juzgar su nitidez' : 'vídeo original'}
- \`hoja_fotogramas.jpg\`: 24 fotogramas repartidos por todo el vídeo en una sola imagen (6×4, en orden)
${hojas('hoja_inicio_', 'el primer minuto con detalle, unas 60 imágenes en orden')}${hojas('hoja_detalle_', 'todo el vídeo con más imágenes, en orden')}- \`fotogramas/\` (todo el vídeo) e \`inicio/\` (primer minuto): las mismas imágenes sueltas (480 px)
- \`transcripcion.txt\`, \`ffprobe.json\`${esLink(origen) ? ', `original.info.json`' : ''}
${descripcion ? `\n## Descripción original\n${descripcion.slice(0, 1500)}\n` : ''}`;
}

/** Longitud máxima de la idea o del guion escrito (entrada «idea»). */
export const MAX_IDEA = 20000;
/** Entrada «idea»: solo guarda el texto del usuario (tema, notas o guion). */
export function prepararIdea(texto: string, carpeta: string): { palabras: number } {
  const palabras = texto.trim().split(/\s+/).filter(Boolean).length;
  if (!palabras) throw new Error('Escribe la idea o pega el guion');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'idea.md'), `${texto.trim()}\n`, 'utf8');
  fs.writeFileSync(path.join(carpeta, 'RESUMEN.md'), `# Material de entrada

- \`idea.md\`: lo que escribió el usuario (${palabras} palabras). Puede ser un tema, unas notas o un guion completo.
- No hay vídeo de referencia.
`, 'utf8');
  return { palabras };
}

/** Extensiones que admite la entrada «medio» (estilo.json → "entrada": "medio"). */
export const EXT_IMAGEN = /^\.(jpe?g|png|webp)$/i;
export const EXT_CLIP = /^\.(mp4|mov|webm|mkv|m4v)$/i;
/** Duración máxima de un clip en la entrada «medio» (segundos). */
export const MAX_CLIP = 10;

export interface DatosMedio { archivo: string; tipo: 'imagen' | 'clip'; ancho: number; alto: number; duracion: number; fps: number }

/**
 * Entrada «medio»: el estilo usa tal cual una imagen o un clip corto (p. ej. el bucle de un vídeo de horas).
 * Solo se copia, se mide con ffprobe y se deja una vista de 480 px (vista.jpg) para que Claude la mire barata.
 */
export async function prepararMedio(o: OpcionesEntrada): Promise<DatosMedio> {
  const aviso = o.aviso ?? (() => {});
  const ruta = o.origen.trim().replace(/^"|"$/g, '');
  if (esLink(ruta)) throw new Error('Este estilo no usa links: sube una imagen o un clip corto');
  if (!fs.existsSync(ruta)) throw new Error(`No existe el archivo: ${ruta}`);
  const ext = path.extname(ruta).toLowerCase();
  const tipo = EXT_IMAGEN.test(ext) ? 'imagen' : EXT_CLIP.test(ext) ? 'clip' : null;
  if (!tipo) throw new Error(`Formato no admitido (${ext || 'sin extensión'}): usa una imagen JPG, PNG o WebP, o un clip MP4, MOV o WebM`);
  fs.mkdirSync(o.carpeta, { recursive: true });
  const archivo = `medio${ext === '.jpeg' ? '.jpg' : ext}`;
  if (path.resolve(ruta) !== path.resolve(o.carpeta, archivo)) {
    aviso(`Copiando ${tipo === 'imagen' ? 'la imagen' : 'el clip'}…`);
    await fs.promises.copyFile(ruta, path.join(o.carpeta, archivo));
  }
  aviso('Leyendo datos (ffprobe)…');
  const pr = await ejecutar('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', archivo], { cwd: o.carpeta });
  if (pr.codigo !== 0) throw new Error(`ffprobe no reconoce el archivo:\n${pr.error.slice(-1500)}`);
  fs.writeFileSync(path.join(o.carpeta, 'ffprobe.json'), pr.salida);
  const probe = JSON.parse(pr.salida);
  const v = probe.streams.find((s: any) => s.codec_type === 'video');
  if (!v) throw new Error('El archivo no tiene imagen');
  const [num, den] = String(v.avg_frame_rate ?? '0/1').split('/').map(Number);
  const d: DatosMedio = {
    archivo, tipo, ancho: v.width, alto: v.height,
    duracion: tipo === 'imagen' ? 0 : Number(probe.format?.duration ?? v.duration ?? 0),
    fps: tipo === 'imagen' || !den ? 0 : Math.round((num / den) * 100) / 100,
  };
  if (tipo === 'clip' && d.duracion > MAX_CLIP + 0.5) throw new Error(`El clip dura ${d.duracion.toFixed(1)} s: el máximo es ${MAX_CLIP} s (es el bucle que se repite)`);
  const vista = await paso(o, 'vista', ['ffmpeg', '-y', '-hide_banner', '-i', archivo, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', 'vista.jpg']);
  if (!vista.ok) throw new Error(`No se pudo crear la vista:\n${vista.resumen}`);
  fs.writeFileSync(path.join(o.carpeta, 'RESUMEN.md'), `# Material de entrada

- ${tipo === 'imagen' ? 'Imagen' : 'Clip'}: \`${archivo}\` · ${d.ancho}×${d.alto}${tipo === 'clip' ? ` · ${d.duracion.toFixed(2)} s · ${d.fps} fps` : ''} · ${d.alto > d.ancho ? 'vertical' : 'horizontal'}
- \`vista.jpg\`: ${tipo === 'imagen' ? 'la imagen' : 'el primer fotograma'} a 480 px (mírala a ella, no al original)
- \`ffprobe.json\`
`, 'utf8');
  return d;
}
