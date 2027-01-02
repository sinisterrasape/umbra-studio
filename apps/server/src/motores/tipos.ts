// Qué es un «motor de IA» para Umbra: el programa oficial de cada proveedor, lanzado en este PC con la cuenta de su dueño.
// Añadir otro = un archivo como claude.ts y su línea en index.ts.

export interface OpcionesTurno {
  cwd: string;
  prompt: string;
  /** Nivel que pide el estilo (opus, sonnet, haiku). Solo Claude lo usa tal cual; los demás usan el modelo de su cuenta. */
  modelo: string;
  esfuerzo: string;
  /** Modelo de reserva a usar (posición en `Motor.reserva`), si el principal está saturado. */
  reserva?: number;
  /** Sesión previa de la misma fase (correcciones del usuario). */
  resume?: string;
  /** Permisos del estilo, escritos como los de Claude Code: Read, WebSearch, Bash(npm run *)… */
  herramientas?: string[];
  /** Carpetas que puede leer además de la de trabajo. */
  carpetasExtra?: string[];
  /** Carpetas de la de trabajo que no son suyas: no puede cambiarlas (solo Claude sabe impedirlo; a las demás se les deshace). */
  intocables?: string[];
  /** Fichero donde se guarda la salida completa del programa. */
  logFile?: string;
  onEvento?: (ev: EventoIA) => void;
}

/** Evento simplificado para la interfaz (chat de progreso). */
export type EventoIA =
  | { tipo: 'inicio'; sesionId: string; modelo?: string }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'herramienta'; nombre: string; detalle: string }
  | { tipo: 'aviso'; texto: string };

/** Tokens de un turno, contados igual para todas las IA. */
export interface UsoIA {
  /** Lo que la IA lee por primera vez. */
  nuevos: number;
  /** Lo que vuelve a leer en cada llamada (sale mucho más barato). */
  releidos: number;
  /** Lo que escribe, con lo que piensa. */
  salida: number;
  pensado?: number;
  /** Lo que ya llevaba cargado en su primera llamada: instrucciones, herramientas y complementos del programa. */
  arranque?: number;
  llamadas?: number;
  /** El turno se cortó antes de dar la cuenta final: hay al menos esto. */
  parcial?: boolean;
  /** Cuenta desde el principio de la conversación, no solo este turno. */
  acumulado?: boolean;
}

export interface ResultadoIA {
  ok: boolean;
  sesionId?: string;
  texto: string;
  /** Se alcanzó el límite de uso de la cuenta: la fase queda en pausa para reintentar. */
  limite: boolean;
  /** Falta iniciar sesión (o poner la clave). */
  sinSesion: boolean;
  cancelado: boolean;
  /** Acciones que se le negaron por no estar permitidas en el estilo. */
  negado?: string[];
  /** Cuántas fueron, si el programa lo dice. */
  negadas?: number;
  uso?: UsoIA;
  costeUsd?: number;
  duracionMs?: number;
  turnos?: number;
}

export interface SesionIA { instalado: boolean; sesion: boolean; metodo?: string; detalle: string }

/** Lo que un motor rellena mientras lee la salida de su programa. */
export interface Lectura {
  res: ResultadoIA;
  /** true en cuanto el programa da su resultado final, bueno o malo. */
  terminado: boolean;
  evento: (ev: EventoIA) => void;
  /** Marca el turno como fallido y distingue límite, falta de sesión u otro error. */
  fallo: (texto: string, estado?: number) => void;
}

export interface Programa { cmd: string; previos: string[] }

export interface Motor {
  id: string;
  nombre: string;
  cuenta: string;
  coste: string;
  /** Lo que conviene saber antes de elegirlo (datos, límites). */
  aviso?: string;
  /** Puede usar los conectores del usuario que pidan los estilos (permisos «mcp__…», p. ej. Blender). */
  mcp?: boolean;
  /** Usa una clave escrita en Ajustes en vez de un inicio de sesión en el navegador. */
  conClave?: { url: string };
  programa: () => Programa | null;
  argumentos: (o: Omit<OpcionesTurno, 'prompt' | 'cwd'>) => string[];
  /** Frase de la instrucción que dice cómo ejecutar las órdenes del estilo, si no es con su consola normal. */
  consola?: (ordenes: string) => string;
  /** Lo que se le pasa por la entrada estándar (por defecto, la instrucción tal cual). */
  entrada?: (prompt: string) => string;
  /** Lo que hay que hacer en la carpeta de trabajo antes de cada turno. */
  antes?: (cwd: string) => void;
  entorno?: () => Record<string, string | undefined>;
  /** Devuelve la función que interpreta cada línea JSON de la salida. */
  lector: (l: Lectura) => (m: any) => void;
  limite: RegExp;
  sinSesion: RegExp;
  /** Error que da el programa cuando la conversación anterior ya no existe. */
  sesionPerdida: RegExp;
  /** Modelos de la misma cuenta que se prueban, en orden, si el principal está saturado o agotó su cuota (cada modelo tiene la suya). */
  reserva?: string[];
  saturado?: RegExp;
  /** Límite por minuto: captura los minutos (opcional) y los segundos que pide esperar. */
  espera?: RegExp;
  estado: () => Promise<SesionIA>;
  /** Dónde guarda el programa cada conversación y qué parte de su id lleva el nombre del archivo (para borrarla con el proyecto). */
  historial?: (sesion: string) => { base: string; parte: string };
  login?: string[];
  /** Orden oficial de instalación, según el sistema. */
  instalar: { win32: string; darwin: string };
}
