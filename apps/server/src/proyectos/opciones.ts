// Lo que el usuario elige para cada vídeo: idioma y voz del narrador, formatos (vídeo largo 16:9 y Short 9:16)
// e idiomas adicionales con lo que lleva cada uno. La plataforma fabrica solo lo elegido: lo pasa a Claude en
// cada fase, salta los comandos locales que no tocan y lo deja en <trabajo>/umbra_opciones.json para los
// scripts de la skill (doblaje, empaquetado, verificación).
import { idDeVideo } from '../util.js';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.js';
import { clon, esClon } from '../voces/clones.js';

export interface Voz { id: string; nombre: string; acento: string; genero: 'hombre' | 'mujer' }
export interface Idioma {
  codigo: string; nombre: string; carpeta: string;
  /** velocidad base del narrador en este idioma (guía de localización de 100vs100) */
  velocidad: string;
  /** frase de la muestra de voz ({n} = nombre de la voz) */
  muestra: string;
  voces: Voz[];
}

const v = (id: string, acento: string, genero: Voz['genero']): Voz => ({ id, nombre: id.split('-')[2].replace(/(Multilingual)?Neural$/, ''), acento, genero });

/** Los 11 idiomas, en el orden de la entrega. La primera voz de cada uno es la del doblaje por defecto. */
export const IDIOMAS: Idioma[] = [
  { codigo: 'es', nombre: 'Español', carpeta: '02_Espanol', velocidad: '+20%',
    muestra: 'Hola, soy {n} y esta es mi voz. Así sonará la narración de tu vídeo: clara, con buen ritmo y lista para contar una gran historia.',
    voces: [v('es-MX-JorgeNeural', 'México', 'hombre'), v('es-MX-DaliaNeural', 'México', 'mujer'), v('es-ES-AlvaroNeural', 'España', 'hombre'), v('es-ES-ElviraNeural', 'España', 'mujer'), v('es-CO-GonzaloNeural', 'Colombia', 'hombre')] },
  { codigo: 'en', nombre: 'Inglés', carpeta: '01_Ingles', velocidad: '+12%',
    muestra: "Hi, I'm {n} and this is my voice. This is how your video's narration will sound: clear, well paced and ready to tell a great story.",
    voces: [v('en-US-GuyNeural', 'EE. UU.', 'hombre'), v('en-US-AndrewNeural', 'EE. UU.', 'hombre'), v('en-US-AriaNeural', 'EE. UU.', 'mujer'), v('en-GB-RyanNeural', 'Reino Unido', 'hombre'), v('en-GB-SoniaNeural', 'Reino Unido', 'mujer')] },
  { codigo: 'pt', nombre: 'Portugués', carpeta: '04_Portugues', velocidad: '+14%',
    muestra: 'Olá, eu sou {n} e esta é a minha voz. É assim que vai soar a narração do seu vídeo: clara, com bom ritmo e pronta para contar uma grande história.',
    voces: [v('pt-BR-AntonioNeural', 'Brasil', 'hombre'), v('pt-BR-FranciscaNeural', 'Brasil', 'mujer'), v('pt-PT-DuarteNeural', 'Portugal', 'hombre'), v('pt-PT-RaquelNeural', 'Portugal', 'mujer')] },
  { codigo: 'fr', nombre: 'Francés', carpeta: '08_Frances', velocidad: '+14%',
    muestra: 'Bonjour, je suis {n} et voici ma voix. Voici comment sonnera la narration de ta vidéo : claire, bien rythmée et prête à raconter une belle histoire.',
    voces: [v('fr-FR-HenriNeural', 'Francia', 'hombre'), v('fr-FR-DeniseNeural', 'Francia', 'mujer'), v('fr-FR-EloiseNeural', 'Francia', 'mujer'), v('fr-CA-AntoineNeural', 'Canadá', 'hombre'), v('fr-CA-SylvieNeural', 'Canadá', 'mujer')] },
  { codigo: 'de', nombre: 'Alemán', carpeta: '10_Aleman', velocidad: '+14%',
    muestra: 'Hallo, ich bin {n} und das ist meine Stimme. So klingt die Erzählung deines Videos: klar, mit gutem Rhythmus und bereit, eine großartige Geschichte zu erzählen.',
    voces: [v('de-DE-ChristophNeural', 'Alemania', 'hombre'), v('de-DE-ConradNeural', 'Alemania', 'hombre'), v('de-DE-KatjaNeural', 'Alemania', 'mujer'), v('de-DE-KillianNeural', 'Alemania', 'hombre'), v('de-DE-AmalaNeural', 'Alemania', 'mujer')] },
  { codigo: 'it', nombre: 'Italiano', carpeta: '11_Italiano', velocidad: '+14%',
    muestra: 'Ciao, sono {n} e questa è la mia voce. Ecco come suonerà la narrazione del tuo video: chiara, con un buon ritmo e pronta a raccontare una grande storia.',
    voces: [v('it-IT-DiegoNeural', 'Italia', 'hombre'), v('it-IT-ElsaNeural', 'Italia', 'mujer'), v('it-IT-IsabellaNeural', 'Italia', 'mujer')] },
  { codigo: 'hi', nombre: 'Hindi', carpeta: '03_Hindi', velocidad: '+20%',
    muestra: 'नमस्ते, मैं {n} हूँ और यह मेरी आवाज़ है। आपके वीडियो की कहानी ऐसी सुनाई देगी: साफ़, सही रफ़्तार में और एक शानदार कहानी सुनाने के लिए तैयार।',
    voces: [v('hi-IN-MadhurNeural', 'India', 'hombre'), v('hi-IN-SwaraNeural', 'India', 'mujer')] },
  { codigo: 'ar', nombre: 'Árabe', carpeta: '05_Arabe', velocidad: '+20%',
    muestra: 'مرحبًا، أنا {n} وهذا هو صوتي. هكذا سيبدو التعليق الصوتي لفيديوك: واضح، بإيقاع جيد، وجاهز لرواية قصة رائعة.',
    voces: [v('ar-SA-HamedNeural', 'Arabia Saudí', 'hombre'), v('ar-SA-ZariyahNeural', 'Arabia Saudí', 'mujer'), v('ar-EG-ShakirNeural', 'Egipto', 'hombre'), v('ar-EG-SalmaNeural', 'Egipto', 'mujer'), v('ar-AE-HamdanNeural', 'Emiratos', 'hombre')] },
  { codigo: 'id', nombre: 'Indonesio', carpeta: '06_Indonesio', velocidad: '+12%',
    muestra: 'Halo, saya {n} dan ini suara saya. Beginilah narasi videomu akan terdengar: jelas, dengan tempo yang pas, dan siap menceritakan kisah yang hebat.',
    voces: [v('id-ID-ArdiNeural', 'Indonesia', 'hombre'), v('id-ID-GadisNeural', 'Indonesia', 'mujer')] },
  { codigo: 'ru', nombre: 'Ruso', carpeta: '07_Ruso', velocidad: '+10%',
    muestra: 'Привет, я {n}, и это мой голос. Так будет звучать озвучка твоего видео: чётко, в хорошем темпе и готово рассказать отличную историю.',
    voces: [v('ru-RU-DmitryNeural', 'Rusia', 'hombre'), v('ru-RU-SvetlanaNeural', 'Rusia', 'mujer')] },
  { codigo: 'ja', nombre: 'Japonés', carpeta: '09_Japones', velocidad: '+12%',
    muestra: 'こんにちは、{n}です。これが私の声です。あなたの動画のナレーションはこんな感じになります。はっきりと、ちょうどいいテンポで、素晴らしい物語を伝えます。',
    voces: [v('ja-JP-KeitaNeural', 'Japón', 'hombre'), v('ja-JP-NanamiNeural', 'Japón', 'mujer')] },
];

export const idioma = (codigo: string) => IDIOMAS.find((i) => i.codigo === codigo);

/** Ficha del catálogo completo (scripts/catalogo_voces.py). Las multilingües llevan varios idiomas. */
export interface VozCatalogo extends Voz { idiomas: string[]; tono: string; ritmo: string; entonacion: string; rasgos: string[]; hz: number }
export const CATALOGO: VozCatalogo[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/server/src/voces/catalogo.json'), 'utf8'));

/** Una voz (de Microsoft o clonada) hablando un idioma; sin idioma, el primero de los suyos. Las clonadas los hablan todos. */
export function vozDe(id: string, codigo?: string): (Voz & { idioma: Idioma; clonada: boolean }) | undefined {
  const c = esClon(id) ? clon(id) : undefined;
  if (c) return c.guardado ? { id, nombre: c.nombre, acento: 'voz clonada', genero: c.genero, idioma: idioma(codigo ?? c.idioma) ?? IDIOMAS[0], clonada: true } : undefined;
  const v = CATALOGO.find((x) => x.id === id);
  const i = v && idioma(codigo ?? v.idiomas[0]);
  return v && i && v.idiomas.includes(i.codigo) ? { id, nombre: v.nombre, acento: v.acento, genero: v.genero, idioma: i, clonada: false } : undefined;
}
/** Las de Microsoft hablan despacio y se aceleran; una clonada ya lleva el ritmo de su dueño. */
const velocidadDe = (voz: string, i: Idioma) => (esClon(voz) ? '+0%' : i.velocidad);

/** Qué lleva un idioma adicional. */
export interface Extra {
  /** audio doblado del vídeo largo (16:9) */
  horizontal: boolean;
  /** audio doblado del Short (9:16) */
  vertical: boolean;
  /** subtítulos .srt de los formatos elegidos */
  subtitulos: boolean;
  /** título, descripción, capítulos, hashtags y tags */
  metadatos: boolean;
}
/** Un personaje de Casting en un vídeo. «nombre»: el que tenía al elegirlo, por si luego se borra. */
export interface PersonajeVideo { id: string; nombre: string; papel: 'auto' | 'protagonista' | 'presentador' | 'puntual'; modo: 'adaptar' | 'tal-cual' }
const PAPELES = ['auto', 'protagonista', 'presentador', 'puntual'] as const, MAX_PERSONAJES = 12;
export interface OpcionesEntrega {
  idioma: string;
  voz: string;
  horizontal: boolean;
  vertical: boolean;
  extras: Record<string, Extra>;
  /** Voz del doblaje de un idioma adicional, si no es la de siempre (se elige cuando esa no responde). */
  voces?: Record<string, string>;
  /** Opciones propias del estilo (estilo.json → «opciones»), por id. */
  estilo?: Record<string, string | number>;
  /** Los personajes de Casting que salen en el vídeo. */
  personajes?: PersonajeVideo[];
  /** Lo que el usuario escribe con sus palabras (tono, colores, qué evitar…). Vale para todos los estilos y fases. */
  recomendaciones?: string;
}
/** Longitud máxima de las recomendaciones. */
export const MAX_RECOMENDACIONES = 3000;

/**
 * Campo propio de un estilo: un enlace de YouTube (puede quedar vacío), una selección entre valores, un número (p. ej. la duración en minutos) o un reparto
 * (porcentaje 0–100 entre dos partes, p. ej. música / naturaleza, que la interfaz dibuja como una barra partida).
 */
export interface CampoOpcion {
  id: string;
  titulo: string;
  tipo: 'seleccion' | 'numero' | 'reparto' | 'enlace';
  ayuda?: string;
  por_defecto: string | number;
  /** seleccion: los valores posibles con su texto */
  valores?: { valor: string; texto: string }[];
  /** numero: límites, unidad que se muestra y valores rápidos (botones) */
  min?: number;
  max?: number;
  unidad?: string;
  sugerencias?: { valor: number; texto: string }[];
  /**
   * numero en segundos por unidad (p. ej. segundos por imagen): la interfaz y Claude ven cuántas salen en total. «de» =
   * campos con la duración de cada formato; «al_dia» = las que se pueden hacer gratis en un día.
   */
  total?: { de: { horizontal?: string; vertical?: string }; nombre: string; al_dia?: number };
  /** reparto: nombre de la parte que mide el valor y de la que se queda el resto, p. ej. ["Música", "Naturaleza"] */
  partes?: [string, string];
  /** reparto: frase que explica el valor (la primera con valor ≤ «hasta») */
  frases?: { hasta: number; texto: string }[];
}
/** Lo que el estilo aporta a las opciones de entrega. */
export interface InfoOpciones {
  formatos?: ('horizontal' | 'vertical')[];
  /** false = sin narrador (sin idioma, voz ni idiomas adicionales) */
  narrador?: boolean;
  campos?: CampoOpcion[];
  /** false = en este estilo no salen personajes. */
  personajes?: false | 'figura' | 'texto';
}

export const OPCIONES_POR_DEFECTO: OpcionesEntrega = { idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: false, extras: {} };

/** Formatos que admite un estilo (estilo.json → "entrega"). */
export interface EntregaEstilo { formatos?: ('horizontal' | 'vertical')[] }

/** Valores de los campos propios del estilo: los que faltan toman su valor por defecto. Lanza si alguno no vale. */
function valoresEstilo(dados: Record<string, unknown> | undefined, campos: CampoOpcion[]): Record<string, string | number> {
  const r: Record<string, string | number> = {};
  for (const c of campos) {
    const v = dados?.[c.id] ?? c.por_defecto;
    if (c.tipo === 'enlace') {
      r[c.id] = String(v ?? '').trim();
      if (r[c.id] && !idDeVideo(r[c.id] as string)) throw new Error(`${c.titulo}: usa el enlace de un vídeo de YouTube o déjalo vacío`);
    } else if (c.tipo === 'seleccion') {
      if (!c.valores?.some((x) => x.valor === v)) throw new Error(`${c.titulo}: «${v}» no es una opción válida`);
      r[c.id] = String(v);
    } else {
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error(`${c.titulo}: debe ser un número`);
      if (c.tipo === 'reparto' && (n < 0 || n > 100)) throw new Error(`${c.titulo}: debe estar entre 0 y 100 %`);
      if (c.min !== undefined && n < c.min) throw new Error(`${c.titulo}: mínimo ${c.min}${c.unidad ? ` ${c.unidad}` : ''}`);
      if (c.max !== undefined && n > c.max) throw new Error(`${c.titulo}: máximo ${c.max}${c.unidad ? ` ${c.unidad}` : ''}`);
      r[c.id] = n;
    }
  }
  return r;
}

/** Comprueba y limpia lo que llega de la interfaz. Lanza un error con un mensaje para el usuario. */
export function normalizarOpciones(o: Partial<OpcionesEntrega> | undefined, estilo?: InfoOpciones): OpcionesEntrega {
  const base = { ...OPCIONES_POR_DEFECTO, ...(o ?? {}) };
  const i = idioma(base.idioma);
  if (!i) throw new Error(`Idioma no disponible: ${base.idioma}`);
  if (!vozDe(base.voz, i.codigo)) throw new Error(`La voz ${base.voz} no existe o no habla ${i.nombre}`);
  const formatos = estilo?.formatos ?? ['horizontal', 'vertical'];
  const horizontal = !!base.horizontal && formatos.includes('horizontal');
  const vertical = !!base.vertical && formatos.includes('vertical');
  if (!horizontal && !vertical) throw new Error('Elige al menos un formato: vídeo largo horizontal o Short vertical');
  const extras: Record<string, Extra> = {};
  for (const [codigo, x] of Object.entries(base.extras ?? {})) {
    if (codigo === i.codigo) continue;
    if (!idioma(codigo)) throw new Error(`Idioma adicional no disponible: ${codigo}`);
    const e: Extra = { horizontal: !!x?.horizontal && horizontal, vertical: !!x?.vertical && vertical, subtitulos: !!x?.subtitulos, metadatos: !!x?.metadatos };
    if (e.horizontal || e.vertical || e.subtitulos || e.metadatos) extras[codigo] = e;
  }
  const r: OpcionesEntrega = { idioma: i.codigo, voz: base.voz, horizontal, vertical, extras: estilo?.narrador === false ? {} : extras };
  const voces = Object.entries(base.voces ?? {}).filter(([c, id]) => r.extras[c] && !esClon(id) && vozDe(id, c));
  if (voces.length) r.voces = Object.fromEntries(voces);
  // Sin la lista de campos (p. ej. al leer de la base de datos) se conservan los valores ya validados al guardar.
  const propios = estilo?.campos?.length ? valoresEstilo(base.estilo, estilo.campos) : base.estilo && Object.keys(base.estilo).length ? { ...base.estilo } : undefined;
  if (propios) r.estilo = propios;
  const gente = (Array.isArray(base.personajes) && estilo?.personajes !== false ? base.personajes : []).filter((x, n, xs) => x && typeof x.id === 'string' && /^cs_[\w-]{1,20}$/.test(x.id) && xs.findIndex((y) => y?.id === x.id) === n);
  if (gente.length > MAX_PERSONAJES) throw new Error(`Elige como mucho ${MAX_PERSONAJES} personajes`);
  if (gente.length) r.personajes = gente.map((x) => ({ id: x.id, nombre: String(x.nombre ?? '').trim().slice(0, 60), papel: PAPELES.find((p) => p === x.papel) ?? 'auto', modo: x.modo === 'tal-cual' ? 'tal-cual' : 'adaptar' }));
  const notas = typeof base.recomendaciones === 'string' ? base.recomendaciones.trim() : '';
  if (notas.length > MAX_RECOMENDACIONES) throw new Error(`Las recomendaciones son demasiado largas (máximo ${MAX_RECOMENDACIONES} caracteres)`);
  if (notas) r.recomendaciones = notas;
  return r;
}

export function leerOpciones(json: string | null | undefined): OpcionesEntrega {
  if (!json) return { ...OPCIONES_POR_DEFECTO };
  try { return normalizarOpciones(JSON.parse(json)); } catch { return { ...OPCIONES_POR_DEFECTO }; }
}

/** ¿Algún idioma adicional lleva audio doblado? */
export const hayDoblaje = (o: OpcionesEntrega) => Object.values(o.extras).some((e) => e.horizontal || e.vertical);

/**
 * Condición de un comando local o de un entregable en estilo.json: "horizontal", "vertical", "doblaje"
 * (algún idioma adicional con audio), "extras" (algún idioma adicional) u "<opción>=<valor>" (opción propia del
 * estilo); "!" delante la niega. Una lista = todas.
 */
export function cumple(si: string | string[] | undefined, o: OpcionesEntrega): boolean {
  if (!si) return true;
  return (Array.isArray(si) ? si : [si]).every((c) => {
    const no = c.startsWith('!');
    const n = no ? c.slice(1) : c;
    const igual = n.indexOf('=');
    const valor = igual > 0 ? String(o.estilo?.[n.slice(0, igual)] ?? '') === n.slice(igual + 1) : n === 'horizontal' ? o.horizontal : n === 'vertical' ? o.vertical : n === 'doblaje' ? hayDoblaje(o)
      : n === 'extras' ? Object.keys(o.extras).length > 0 : (() => { throw new Error(`Condición desconocida en estilo.json: «${c}»`); })();
    return no ? !valor : valor;
  });
}

/** Archivo que leen los scripts de la skill: todo resuelto (carpetas, voces, qué lleva cada idioma). */
export function archivoOpciones(o: OpcionesEntrega) {
  const principal = idioma(o.idioma)!;
  const orden = IDIOMAS.map((i) => i.codigo);
  const idiomas: Record<string, unknown> = {};
  for (const codigo of orden) {
    const i = idioma(codigo)!;
    if (codigo === o.idioma) {
      idiomas[codigo] = { principal: true, nombre: i.nombre, carpeta: i.carpeta, voz: o.voz, velocidad: velocidadDe(o.voz, i), horizontal: o.horizontal, vertical: o.vertical, subtitulos: true, metadatos: true };
    } else if (o.extras[codigo]) {
      idiomas[codigo] = { principal: false, nombre: i.nombre, carpeta: i.carpeta, voz: o.voces?.[codigo] ?? i.voces[0].id, velocidad: i.velocidad, ...o.extras[codigo] };
    }
  }
  return {
    nota: 'Lo escribe Umbra Studio con lo que eligió el usuario. Fabrica solo esto. No lo edites a mano.',
    idioma: o.idioma, voz: o.voz, velocidad: velocidadDe(o.voz, principal),
    formatos: { horizontal: o.horizontal, vertical: o.vertical },
    idiomas,
    estilo: o.estilo ?? {},
    ...(o.recomendaciones ? { recomendaciones: o.recomendaciones } : {}),
  };
}

export function escribirOpciones(trabajo: string, o: OpcionesEntrega) {
  if (!fs.existsSync(trabajo)) return;
  fs.writeFileSync(path.join(trabajo, 'umbra_opciones.json'), JSON.stringify(archivoOpciones(o), null, 2) + '\n', 'utf8');
}

const lista = (xs: string[]) => (xs.length ? xs.join(', ') : 'ninguno');

/** Texto de un valor de un campo propio del estilo («90 minutos», «Solo naturaleza»…). */
export function textoValor(c: CampoOpcion, v: string | number | undefined): string {
  if (c.tipo === 'enlace') return String(v || 'ninguna');
  if (c.tipo === 'seleccion') return c.valores?.find((x) => x.valor === v)?.texto ?? String(v ?? '—');
  if (c.tipo === 'reparto') {
    const n = Math.round(Number(v ?? 0));
    const [a, b] = c.partes ?? ['A', 'B'];
    const frase = c.frases?.find((f) => n <= f.hasta)?.texto;
    return `${n} % ${a.toLowerCase()} · ${100 - n} % ${b.toLowerCase()}${frase ? ` (${frase})` : ''}`;
  }
  return `${v ?? '—'}${c.unidad ? ` ${c.unidad}` : ''}`;
}

/** Cuántas unidades salen con un campo «segundos por unidad» (ver CampoOpcion.total), o null si no aplica. */
export function totalDe(c: CampoOpcion, o: OpcionesEntrega): number | null {
  if (!c.total) return null;
  const seg = (['horizontal', 'vertical'] as const).reduce((n, f) => n + (o[f] && c.total!.de[f] ? Number(o.estilo?.[c.total!.de[f]!] ?? 0) : 0), 0);
  const cada = Number(o.estilo?.[c.id]);
  return cada > 0 ? Math.max(1, Math.round(seg / cada)) : null;
}

/** Resumen en español para Claude (y para el historial del proyecto). */
export function resumenOpciones(o: OpcionesEntrega, estilo?: InfoOpciones): string {
  const i = idioma(o.idioma)!;
  const voz = vozDe(o.voz, o.idioma)!;
  const formatos = [o.horizontal && 'vídeo largo horizontal 16:9', o.vertical && 'Short vertical 9:16'].filter(Boolean) as string[];
  const propias = (estilo?.campos ?? []).map((c) => `- ${c.titulo}: ${textoValor(c, o.estilo?.[c.id])}${totalDe(c, o) ? ` → ${totalDe(c, o)} ${c.total!.nombre} en total` : ''} (umbra_opciones.json → estilo.${c.id} = ${JSON.stringify(o.estilo?.[c.id] ?? null)}).`);
  const notas = [...(o.personajes ? [`- Personajes: ${o.personajes.map((x) => x.nombre).join(', ')}.`] : []), ...(o.recomendaciones ? [`- Recomendaciones del usuario para este vídeo, con sus palabras. Síguelas en todo lo que toque a esta fase, por encima de los gustos del estilo (no cambian los formatos, idiomas ni opciones de arriba):\n${o.recomendaciones.split('\n').map((l) => `  > ${l}`).join('\n')}`] : [])];
  if (estilo?.narrador === false) {
    return [`- Formatos a fabricar: ${lista(formatos)}.`, '- Sin narrador: no hay voz, doblajes ni subtítulos.', ...propias, ...notas,
      '- Todo esto está también en umbra_opciones.json (carpeta de trabajo), que leen los scripts del estilo.'].join('\n');
  }
  const lineas = [
    `- Idioma principal: ${i.nombre} (${i.codigo}). Voz del narrador: ${o.voz} (${voz.nombre}, ${voz.acento}), velocidad base ${velocidadDe(o.voz, i)}.`,
    `- Formatos a fabricar: ${lista(formatos)}.${!o.horizontal ? ' NO hay vídeo largo: no escribas ni renderices el guion largo más allá de lo imprescindible.' : ''}${!o.vertical ? ' NO hay Short: no escribas ni renderices el Short.' : ''}`,
  ];
  const extras = Object.entries(o.extras);
  if (!extras.length) lineas.push('- Idiomas adicionales: ninguno. La entrega va solo en el idioma principal (no traduzcas ni dobles).');
  else {
    lineas.push('- Idiomas adicionales (solo estos, y solo lo indicado en cada uno):');
    for (const [c, e] of extras) {
      const lleva = [e.horizontal && 'audio doblado del vídeo largo', e.vertical && 'audio doblado del Short', e.subtitulos && 'subtítulos', e.metadatos && 'metadatos'].filter(Boolean) as string[];
      lineas.push(`  - ${idioma(c)!.nombre} (${c}): ${lista(lleva)}.`);
    }
  }
  lineas.push(...propias, ...notas);
  lineas.push('- Todo esto está también en umbra_opciones.json (carpeta de trabajo), que leen los scripts de entrega.');
  return lineas.join('\n');
}
