// Umbra para descargar. El paquete está en R2, sin dirección pública: solo sale para quien tiene la cuenta activa, desde la web
// (instalar) o desde su PC (actualizar). Lo sube publicar.mjs antes de desplegar, con la versión de version.json en el nombre.
import type { Context } from 'hono';
import ultima from '../../../version.json';
import { Fallo, type Entorno } from './tipos';

const TIPO = { zip: 'application/zip', tgz: 'application/gzip' };
export async function servirPaquete(c: Context<{ Bindings: Entorno; Variables: any }>, ext: keyof typeof TIPO, nombre: string) {
  const o = await c.env.VIDEOS.get(`umbra/${ultima.version}.${ext}`);
  if (!o) throw new Fallo(503, 'La descarga todavía no está lista. Prueba dentro de unos minutos');
  return new Response(o.body, { headers: { 'content-type': TIPO[ext], 'content-length': String(o.size), 'content-disposition': `attachment; filename="${nombre}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
