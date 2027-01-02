export interface Entorno {
  DB: D1Database;
  VIDEOS: R2Bucket;
  ASSETS: Fetcher;
  /** Correo del dueño del PC: el único que ve y decide todo. */
  ADMIN_CORREO?: string;
  /** Clave propia con la que se identifica el PC (además del token de servicio de Cloudflare Access). */
  NODO_CLAVE?: string;
  /** Client ID del token de servicio de Access del PC. */
  NODO_ACCESO_ID?: string;
  /** Token de servicio de Access para los PC de los conocidos: solo abre la puerta; cada PC tiene además su clave. */
  CONOCIDOS_ACCESO_ID?: string;
  CONOCIDOS_ACCESO_SECRETO?: string;
  /** «equipo.cloudflareaccess.com» */
  ACCESO_EQUIPO?: string;
  /** Audiencia (AUD) de la aplicación de Access. */
  ACCESO_AUD?: string;
  /** Clave privada (JWK P-256) con la que se firman los avisos al celular. Sin ella, no hay avisos. */
  AVISOS_CLAVE?: string;
  /** Credencial de escritorio de Umbra en Google (el JSON que da Google). La recibe sola cada Umbra conectada; identifica a la aplicación, no da acceso a ningún canal. */
  YOUTUBE_APP?: string;
  /** Clave privada (JWK Ed25519) con la que se firma el permiso que abre cada Umbra (clave-permiso.mjs). Sin ella, las Umbra nuevas no se abren. */
  PERMISO_CLAVE?: string;
  /** Solo .dev.vars: identidades de prueba en localhost. */
  MODO_LOCAL?: string;
  /** Solo pruebas: capacidad del almacén en bytes. */
  TOPE_BYTES?: string;
}

export type EstadoSolicitud = 'en_espera' | 'enviada' | 'en_marcha' | 'terminada' | 'anulada' | 'error';
export interface Solicitud {
  id: string; correo: string; propia: number; estilo: string; estilo_nombre: string; titulo: string; origen: string; opciones: string;
  /** Análisis y cambios del vídeo de referencia (Tendencias). */
  plan: string | null;
  /** Se empezó en el PC de esa persona: solo la ve ella. */
  privada: number;
  estado: EstadoSolicitud; detalle: string | null; documento: string | null; aviso: string | null; sin_espacio: number; creado: string; actualizado: string;
}
export interface Archivo {
  id: string; solicitud: string; ruta: string; nombre: string; tipo: string; tam: number; subida: string | null; estado: 'subiendo' | 'listo'; creado: string; caduca: string;
}
export interface Orden { id: number; solicitud: string; tipo: string; datos: string; estado: string }

export interface Equipo { correo: string; clave: string | null; visto: string | null; catalogo: string | null; huella: string | null; creado: string; version: string | null; actualizar: string | null; proyectos: string | null; cuentas: string | null }

/** Error con un mensaje para el usuario. */
export class Fallo extends Error {
  constructor(readonly codigo: 400 | 401 | 403 | 404 | 409 | 413 | 503 | 507, mensaje: string, /** Para el PC: por qué se le cierra Umbra. */ readonly motivo?: 'bloqueado' | 'sin_equipo') { super(mensaje); }
}
export const ahora = () => new Date().toISOString();
/** Un PC llama cada 10 s: si lleva 45 sin hacerlo, está apagado. */
export const encendido = (visto: string | null | undefined) => !!visto && Date.now() - Date.parse(visto) < 45_000;
