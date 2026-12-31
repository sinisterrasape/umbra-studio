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
