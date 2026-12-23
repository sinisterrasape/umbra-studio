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
  /** «equipo.cloudflareaccess.com» */
  ACCESO_EQUIPO?: string;
  /** Audiencia (AUD) de la aplicación de Access. */
  ACCESO_AUD?: string;
  /** Solo .dev.vars: identidades de prueba en localhost. */
  MODO_LOCAL?: string;
  /** Solo pruebas: capacidad del almacén en bytes. */
  TOPE_BYTES?: string;
}

export type EstadoSolicitud = 'pendiente' | 'en_espera' | 'enviada' | 'en_marcha' | 'terminada' | 'anulada' | 'error';
export interface Solicitud {
  id: string; correo: string; propia: number; estilo: string; estilo_nombre: string; titulo: string; origen: string; opciones: string;
  estado: EstadoSolicitud; detalle: string | null; documento: string | null; aviso: string | null; sin_espacio: number; creado: string; actualizado: string;
}
export interface Archivo {
  id: string; solicitud: string; ruta: string; nombre: string; tipo: string; tam: number; subida: string | null; estado: 'subiendo' | 'listo'; creado: string; caduca: string;
}
export interface Orden { id: number; solicitud: string; tipo: string; datos: string; estado: string }

/** Error con un mensaje para el usuario. */
export class Fallo extends Error {
  constructor(readonly codigo: 400 | 401 | 403 | 404 | 409 | 413 | 503 | 507, mensaje: string) { super(mensaje); }
}
export const ahora = () => new Date().toISOString();
