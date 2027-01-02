// La conexión de este PC con la web de Umbra: dónde está guardada y con qué se presenta. Sin datos/nube.json no hay ninguna.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';

export interface ConfigNube { url: string; clave: string; accesoId?: string; accesoSecreto?: string }
export const ARCHIVO = path.join(DATOS_DIR, 'nube.json');

function validar(c: ConfigNube): ConfigNube {
  const u = new URL(c.url);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('La dirección de la web debe empezar por https://');
  if (typeof c.clave !== 'string' || !c.clave) throw new Error('Falta la clave');
  return { url: u.origin, clave: c.clave, accesoId: c.accesoId, accesoSecreto: c.accesoSecreto };
}
export function leerConfig(): ConfigNube | null {
  return fs.existsSync(ARCHIVO) ? validar(JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) as ConfigNube) : null;
}
/** El código que da la web en «Mi PC». */
export function leerCodigo(codigo: string): ConfigNube {
  const m = codigo.trim().match(/^UMBRA-([\w+/=-]+)$/);
  try { if (m) return validar(JSON.parse(Buffer.from(m[1], 'base64').toString('utf8')) as ConfigNube); } catch { /* código roto */ }
  throw new Error('El código no es válido. Cópialo entero desde la página «Mi PC» de la web.');
}
/** Con lo que la web reconoce a este PC. */
export const cabeceras = (c: ConfigNube): Record<string, string> => ({
  authorization: `Bearer ${c.clave}`, 'user-agent': 'UmbraStudio/1',
  ...(c.accesoId && c.accesoSecreto ? { 'cf-access-client-id': c.accesoId, 'cf-access-client-secret': c.accesoSecreto } : {}),
});
