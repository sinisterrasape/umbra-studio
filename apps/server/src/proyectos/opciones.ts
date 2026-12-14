// Lo que el usuario elige para cada vídeo: idioma y voz del narrador, formatos (vídeo largo 16:9 y Short 9:16)
// e idiomas adicionales con lo que lleva cada uno. La plataforma fabrica solo lo elegido: lo pasa a Claude en
// cada fase, salta los comandos locales que no tocan y lo deja en <trabajo>/umbra_opciones.json para los
// scripts de la skill (doblaje, empaquetado, verificación).
import fs from 'node:fs';
import path from 'node:path';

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
export const vozDe = (id: string) => IDIOMAS.flatMap((i) => i.voces.map((v) => ({ ...v, idioma: i }))).find((v) => v.id === id);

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
export interface OpcionesEntrega {
  idioma: string;
  voz: string;
  horizontal: boolean;
  vertical: boolean;
  extras: Record<string, Extra>;
}

export const OPCIONES_POR_DEFECTO: OpcionesEntrega = { idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: false, extras: {} };

/** Formatos que admite un estilo (estilo.json → "entrega"). */
export interface EntregaEstilo { formatos?: ('horizontal' | 'vertical')[] }

/** Comprueba y limpia lo que llega de la interfaz. Lanza un error con un mensaje para el usuario. */
export function normalizarOpciones(o: Partial<OpcionesEntrega> | undefined, estilo?: EntregaEstilo): OpcionesEntrega {
  const base = { ...OPCIONES_POR_DEFECTO, ...(o ?? {}) };
  const i = idioma(base.idioma);
  if (!i) throw new Error(`Idioma no disponible: ${base.idioma}`);
  if (!i.voces.some((x) => x.id === base.voz)) throw new Error(`La voz ${base.voz} no es del idioma ${i.nombre}`);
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
  return { idioma: i.codigo, voz: base.voz, horizontal, vertical, extras };
}

export function leerOpciones(json: string | null | undefined): OpcionesEntrega {
  if (!json) return { ...OPCIONES_POR_DEFECTO };
  try { return normalizarOpciones(JSON.parse(json)); } catch { return { ...OPCIONES_POR_DEFECTO }; }
}

/** ¿Algún idioma adicional lleva audio doblado? */
export const hayDoblaje = (o: OpcionesEntrega) => Object.values(o.extras).some((e) => e.horizontal || e.vertical);

/**
 * Condición de un comando local o de un entregable en estilo.json: "horizontal", "vertical", "doblaje"
 * (algún idioma adicional con audio), "extras" (algún idioma adicional); "!" delante la niega. Una lista = todas.
 */
export function cumple(si: string | string[] | undefined, o: OpcionesEntrega): boolean {
  if (!si) return true;
  return (Array.isArray(si) ? si : [si]).every((c) => {
    const no = c.startsWith('!');
    const n = no ? c.slice(1) : c;
    const valor = n === 'horizontal' ? o.horizontal : n === 'vertical' ? o.vertical : n === 'doblaje' ? hayDoblaje(o)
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
      idiomas[codigo] = { principal: true, nombre: i.nombre, carpeta: i.carpeta, voz: o.voz, velocidad: i.velocidad, horizontal: o.horizontal, vertical: o.vertical, subtitulos: true, metadatos: true };
    } else if (o.extras[codigo]) {
      idiomas[codigo] = { principal: false, nombre: i.nombre, carpeta: i.carpeta, voz: i.voces[0].id, velocidad: i.velocidad, ...o.extras[codigo] };
    }
  }
  return {
    nota: 'Lo escribe Umbra Studio con lo que eligió el usuario. Fabrica solo esto. No lo edites a mano.',
    idioma: o.idioma, voz: o.voz, velocidad: principal.velocidad,
    formatos: { horizontal: o.horizontal, vertical: o.vertical },
    idiomas,
  };
}

export function escribirOpciones(trabajo: string, o: OpcionesEntrega) {
  if (!fs.existsSync(trabajo)) return;
  fs.writeFileSync(path.join(trabajo, 'umbra_opciones.json'), JSON.stringify(archivoOpciones(o), null, 2) + '\n', 'utf8');
}

const lista = (xs: string[]) => (xs.length ? xs.join(', ') : 'ninguno');

/** Resumen en español para Claude (y para el historial del proyecto). */
export function resumenOpciones(o: OpcionesEntrega): string {
  const i = idioma(o.idioma)!;
  const voz = vozDe(o.voz)!;
  const formatos = [o.horizontal && 'vídeo largo horizontal 16:9', o.vertical && 'Short vertical 9:16'].filter(Boolean) as string[];
  const lineas = [
    `- Idioma principal: ${i.nombre} (${i.codigo}). Voz del narrador: ${o.voz} (${voz.nombre}, ${voz.acento}), velocidad base ${i.velocidad}.`,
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
  lineas.push('- Todo esto está también en umbra_opciones.json (carpeta de trabajo), que leen los scripts de entrega.');
  return lineas.join('\n');
}
