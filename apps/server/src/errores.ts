// Qué significa cada error y qué se puede hacer con él. Sin dependencias: lo usan el servidor (para los vídeos) y las
// pantallas (para todo lo demás). Añadir un error conocido es añadir una fila a CLASES; el orden importa: gana la primera.

/** Lo que se le puede ofrecer a la persona. Las de «enlace» abren una pantalla de Umbra. */
export type Que = 'voz' | 'reintentar' | 'repetir' | 'ia' | 'ajustes' | 'dora' | 'publisher' | 'voces';
export interface Diagnostico {
  clase: string; titulo: string; explica: string;
  /** De mejor a peor. */
  soluciones: Que[];
  /** Lo que Umbra puede repetir o reparar sola, sin gastar nada. */
  sola?: 'repetir' | 'librerias';
  /** Nadie lo ha reconocido: la explicación es genérica. */
  desconocido?: boolean;
}
interface Clase extends Diagnostico { es: RegExp }

const CLASES: Clase[] = [
  { clase: 'cerrada', es: /La plataforma no responde: está cerrada|No hay conexión con la web|^(Failed to fetch|NetworkError when)/i, titulo: 'Umbra está cerrada', soluciones: ['reintentar'],
    explica: 'Esta ventana no consigue hablar con Umbra. Ábrela otra vez en el ordenador (los proyectos no se pierden) y vuelve a intentarlo.' },
  { clase: 'programa', es: /No module named|ModuleNotFoundError|is not recognized as an internal|no se reconoce como un comando|command not found|spawn \S+ ENOENT|Falta edge-tts|No se pudo abrir yt-dlp/i, titulo: 'Falta un programa en este ordenador', soluciones: ['ajustes', 'reintentar', 'ia'],
    explica: 'Umbra ha llamado a un programa que no está instalado o que se ha estropeado. En Ajustes, el apartado «Herramientas» dice cuál es y cómo ponerlo.' },
  { clase: 'clon', es: /voz clonada:/i, titulo: 'Tu voz clonada no ha funcionado', soluciones: ['reintentar', 'voz', 'voces'],
    explica: 'El programa que imita tu voz se ha parado. Puedes repetirlo, seguir con otra voz o mirar la tuya en «Voces».' },
  { clase: 'voz', es: /VOZ_NO_RESPONDE|edge[-_]tts|ConnectionClosedBeforeAudio|No ?Audio ?(was )?Received|No se pudo generar la (voz|muestra)/i, titulo: 'La voz no responde', soluciones: ['voz', 'reintentar', 'ia'], sola: 'repetir',
    explica: 'El servicio gratuito de voces de Microsoft no está devolviendo audio con esta voz. No es un problema de tu ordenador ni de tu vídeo. Suele durar un rato, y las demás voces casi siempre siguen funcionando.' },
  { clase: 'disco', es: /ENOSPC|No space left|Errno 28\b|not enough (disk )?space|espacio (suficiente )?en (el )?disco/i, titulo: 'No queda sitio en el disco', soluciones: ['dora', 'reintentar'],
    explica: 'Un vídeo necesita más de 1 GB libre mientras se hace. En «Limpieza» puedes ver qué ocupa y quitarlo sin riesgo.' },
  { clase: 'memoria', es: /out of memory|\bENOMEM\b|MemoryError|Cannot allocate memory|heap limit/i, titulo: 'El ordenador se ha quedado sin memoria', soluciones: ['reintentar', 'ia'],
    explica: 'Había demasiadas cosas abiertas a la vez. Cierra los programas y las pestañas que no uses y vuelve a intentarlo.' },
  { clase: 'robot', es: /not a bot|cookies-from-browser|how-do-i-pass-cookies|no eres un robot/i, titulo: 'YouTube no deja bajar este vídeo ahora', soluciones: ['reintentar'],
    explica: 'YouTube está pidiendo una comprobación. No significa que el vídeo sea privado ni que Umbra esté mal. Puedes esperar un rato o, si estás empezando un vídeo, subir tú el archivo o pegar su transcripción.' },
  { clase: 'ocupado', es: /\bEBUSY\b|\bEPERM\b|being used by another process|está siendo utilizado por otro proceso|WinError (5|32)\b/i, titulo: 'Otro programa está usando un archivo', soluciones: ['reintentar', 'repetir', 'ia'], sola: 'repetir',
    explica: 'Suele ser un reproductor de vídeo, el antivirus o una copia en la nube. Cierra el vídeo si lo tienes abierto y vuelve a intentarlo.' },
  { clase: 'permiso', es: /Hay que volver a conectar «/i, titulo: 'Hay que volver a conectar el canal', soluciones: ['publisher', 'reintentar'],
    explica: 'YouTube ha dejado de aceptar el permiso de Umbra. En Publisher, conecta el canal otra vez y repite.' },
  { clase: 'ia', es: /Hace falta una IA conectada|la tuya no ha contestado|no está conectad[oa]\. Conéctal|ninguna IA (conectada|disponible)|authentication_error|invalid api key/i, titulo: 'Tu IA no ha contestado', soluciones: ['reintentar', 'ajustes'],
    explica: 'Puede que haya gastado su uso de hoy o que se haya cerrado su sesión. Vuelve a intentarlo o conecta otra en Ajustes: Umbra usa la siguiente cuando una se agota.' },
  { clase: 'limite', es: /límite de uso|límite diario|usage limit|rate.?limit|quota|\b429\b|overloaded/i, titulo: 'Se ha llegado al límite de uso', soluciones: ['reintentar', 'ajustes'],
    explica: 'El servicio no admite más por ahora. Nada se pierde: vuelve a intentarlo más tarde o conecta otra IA en Ajustes.' },
  { clase: 'librerias', es: /npm (ERR!|error) (code E(?!LIFECYCLE)|network|notarget)|ERR_MODULE_NOT_FOUND|Cannot find (module|package) '(?![./]|[a-z]:)|al reinstalar las librerías/i, titulo: 'Faltan piezas del proyecto', soluciones: ['reintentar', 'repetir', 'ia'], sola: 'librerias',
    explica: 'Las librerías que usa este vídeo están incompletas. Casi siempre se arregla instalándolas otra vez, y para eso hace falta internet.' },
  { clase: 'red', es: /\bENOTFOUND\b|ETIMEDOUT|ECONNRE(SET|FUSED)|EAI_AGAIN|getaddrinfo|name resolution|Could not resolve host|Connection (reset|refused|aborted)|timed out|fetch failed|Remote end closed|HTTP Error 5\d\d/i, titulo: 'Se ha cortado la conexión', soluciones: ['reintentar', 'ia'], sola: 'repetir',
    explica: 'Umbra no ha podido hablar con un servicio de internet. Comprueba tu conexión y vuelve a intentarlo.' },
  { clase: 'contenido', es: /(^|\n)ERROR: .*(guion|línea|traducci|falta «|escena|tono)/i, titulo: 'Algo de lo escrito no encaja', soluciones: ['ia', 'reintentar'],
    explica: 'El guion, las escenas o una traducción tienen algo que no cuadra. Repetir no lo cambia: tiene que corregirlo la IA. El detalle dice qué es.' },
  { clase: 'pieza', es: /FileNotFoundError|No such file or directory|ENOENT|Faltan entregables|Error opening input|Invalid data found|moov atom not found/i, titulo: 'Falta una pieza del vídeo', soluciones: ['repetir', 'ia', 'reintentar'],
    explica: 'Un paso ha buscado un archivo que no está o que quedó a medias. Repetir esta parte desde el principio suele volver a crearlo.' },
  { clase: 'sin_escribir', es: /terminó sin dejar escrito|no ha traducido los subtítulos|se paró sin terminar/i, titulo: 'La IA se ha parado a medias', soluciones: ['reintentar', 'ia', 'ajustes'],
    explica: 'No ha dejado escrito todo lo que hacía falta. Al reintentar sigue donde lo dejó, y eso gasta uso de tu cuenta.' },
  { clase: 'codigo', es: /Traceback \(most recent call last\)|(Syntax|Type|Reference|Key|Value|Index|Attribute|Name|ZeroDivision)Error\b|error TS\d+/, titulo: 'Hay un fallo en cómo se ha montado el vídeo', soluciones: ['ia', 'repetir', 'reintentar'],
    explica: 'Uno de los programas que montan este vídeo tiene un error. Lo más probable es que haya que corregirlo: la IA recibe el error y lo arregla.' },
];

/** Reconoce un error. Null si es un mensaje que Umbra no conoce. */
export function reconocer(texto: string): Diagnostico | null {
  const c = CLASES.find((x) => x.es.test(texto));
  if (!c) return null;
  const { es: _, ...d } = c;
  return d;
}
/** Como «reconocer», pero siempre con algo que ofrecer. */
export const diagnosticar = (texto: string): Diagnostico => reconocer(texto)
  ?? { clase: 'otro', titulo: 'Algo no ha salido bien', explica: 'Umbra no había visto antes este error. Prueba las soluciones por orden.', soluciones: ['reintentar', 'repetir', 'ia'], desconocido: true };

/** ¿Es un volcado de un programa (y no una frase escrita para personas)? */
export const esTecnico = (texto: string) => /Traceback|\bat .+:\d+:\d+|File ".+", line \d+|[A-Z]\w+(Error|Exception)\b|\berrno\b|^\s*\^+/im.test(texto) || texto.length > 400;

/** Dos fallos con la misma huella son el mismo problema: lo que ya se probó en uno vale para el otro. */
export function huellaDe(texto: string, etapa: string | null): string {
  const d = diagnosticar(texto);
  if (!d.desconocido && d.clase !== 'codigo') return `${d.clase}|${etapa ?? ''}`;
  const ultima = texto.split(/\n\nPulsa «/)[0].split('\n').map((l) => l.trim()).filter((l) => l && !/^[\^~\s]+$|^npm (ERR!|error)/.test(l)).at(-1) ?? '';
  return `${d.clase}|${etapa ?? ''}|${ultima.replace(/(["'«]).*?(["'»])/g, '…').replace(/\d+/g, '#').slice(0, 120)}`;
}
