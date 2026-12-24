import { useCallback, useEffect, useState } from 'react';

export type EstadoFase = 'pendiente' | 'en_curso' | 'esperando' | 'hecha' | 'error' | 'limite' | 'sin_sesion' | 'interrumpida';
export interface Detalle { fase: string; estado: EstadoFase; mensaje: string | null; trabajando: boolean; videos: boolean;
  /** Lo que está guardado en el ordenador y se puede traer. Las versiones antiguas de Umbra no lo mandan. */
  enPc?: { ruta: string; tam: number; pedido: boolean }[];
  fases: { nombre: string; titulo: string; estado: EstadoFase }[] }
export type EstadoVideo = 'en_espera' | 'enviada' | 'en_marcha' | 'terminada' | 'anulada' | 'error';
export interface Video {
  id: string; correo: string; estilo: string; estilo_nombre: string; titulo: string; estado: EstadoVideo;
  detalle: Detalle | null; aviso: string | null; sin_espacio: boolean; mia: boolean; creado: string;
  /** Nombre de quien lo pidió (solo en la lista). */
  persona?: string | null;
  /** ¿Está encendido el PC que hace este vídeo? (solo en la lista) */
  pc?: boolean;
}
export interface Archivo { id: string; solicitud: string; ruta: string; nombre: string; tipo: string; tam: number; estado: 'subiendo' | 'listo'; creado: string; caduca: string }
export interface Espacio { total: number; usado: number; libre: number; lleno: boolean; dias: number }
export const LINEA_MAC = 'curl -fsSL https://raw.githubusercontent.com/sinisterrasape/umbra-studio/master/scripts/instalar_mac.sh | bash';
/** Versión de la Umbra de un PC. «manual»: es anterior al botón de actualizar. */
export interface Umbra { version: string | null; ultima: string; novedades: string[]; estado: 'al_dia' | 'vieja' | 'pedida' | 'en_marcha' | 'error' | 'manual'; mensaje: string | null; encendido: boolean }
export interface Estado {
  usuario: { correo: string; admin: boolean }; pc: { conectado: boolean; encendido: boolean; visto: string | null; umbra: Umbra | null };
  /** Los PC de los demás; solo los ve el dueño. */
  equipos: { correo: string; nombre: string | null; encendido: boolean; visto: string | null; umbra: Umbra | null }[];
  espacio: Espacio; solicitudes: Video[]; archivos: Archivo[]; ordenes: string[];
}
export interface Cuenta {
  correo: string; admin: boolean; estado: 'nuevo' | 'pendiente' | 'activo' | 'bloqueado'; nombre: string | null;
  /** Lo demás solo llega con la cuenta activa. */
  color?: string; pedidos?: number; terminados?: number; estilo?: string | null; desde?: string; visto?: string | null;
  /** Solicitudes de acceso sin contestar (solo el dueño). */
  espera?: number;
}
export interface Persona {
  correo: string; nombre: string | null; color: string; mensaje: string | null; estado: 'pendiente' | 'activo' | 'bloqueado';
  pedidos: number; terminados: number; creado: string; decidido: string | null; visto: string | null; pc: string | null; umbra: Umbra | null;
}
export interface Opciones { idioma: string; voz: string; horizontal: boolean; vertical: boolean; extras: Record<string, never>; estilo?: Record<string, string | number>; recomendaciones?: string }
export interface VideoCompleto extends Video { origen: string; propia: boolean; orden: string | null; documento: { fase: string; titulo: string; texto: string } | null; archivos: Archivo[] }
export interface Campo {
  id: string; titulo: string; tipo: 'seleccion' | 'numero' | 'reparto'; ayuda?: string; por_defecto: string | number;
  valores?: { valor: string; texto: string }[]; min?: number; max?: number; unidad?: string; partes?: [string, string];
}
export interface Estilo { id: string; nombre: string; descripcion: string; grupo?: string; entrada: 'video' | 'idea'; formatos: ('horizontal' | 'vertical')[]; narrador: boolean; campos: Campo[] }
export interface Catalogo { estilos: Estilo[]; grupos: { id: string; nombre: string }[]; idiomas: { codigo: string; nombre: string; voces: { id: string; nombre: string; acento: string }[] }[] }

/** Con la sesión caducada: la app instalada no tiene botón de recargar. */
export const CADUCADA = 'Tu sesión ha caducado. Pulsa «Volver a entrar».';

export async function api<T>(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  let r: Response;
  // «manual»: con la sesión caducada, Cloudflare redirige a su página de entrada; hay que recargar para verla.
  try { r = await fetch(`/api${ruta}`, { method: metodo, redirect: 'manual', headers: cuerpo ? { 'content-type': 'application/json' } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined }); }
  catch { throw new Error('No hay conexión con la web'); }
  if (r.type === 'opaqueredirect') throw new Error(CADUCADA);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error ?? `Error ${r.status}`);
  return d as T;
}

/** Pide un dato y lo refresca cada pocos segundos mientras la pestaña está a la vista. */
export function useSondeo<T>(ruta: string, cada = 10_000) {
  const [dato, setDato] = useState<T | null>(null);
  const [error, setError] = useState('');
  const pedir = useCallback(() => api<T>(ruta).then((d) => { setDato(d); setError(''); }, (e: Error) => setError(e.message)), [ruta]);
  useEffect(() => {
    void pedir();
    const visible = () => { if (!document.hidden) void pedir(); };
    const t = setInterval(visible, cada);
    document.addEventListener('visibilitychange', visible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', visible); };
  }, [pedir, cada]);
  return { dato, error, pedir };
}

export const tamano = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
export function quedan(caduca: string) {
  const h = Math.max(0, Math.ceil((Date.parse(caduca) - Date.now()) / 36e5));
  return h > 36 ? `se borra en ${Math.round(h / 24)} días` : h > 1 ? `se borra en ${h} horas` : 'se borra enseguida';
}
