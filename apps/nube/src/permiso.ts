// El permiso con el que se abre Umbra. La web lo firma en cada vuelta del PC, solo para cuentas activas; Umbra comprueba la
// firma (apps/server/src/acceso.ts) y se cierra sin él. Dura unos días para poder trabajar sin internet.
import { ahora, type Entorno } from './tipos';

const DIA = 864e5;
/** Días sin internet. El dueño tiene más margen: un fallo de la web no puede dejarlo sin su propia Umbra. */
const DIAS = 3, DIAS_DUENO = 30;
const b64 = (x: Uint8Array) => btoa(String.fromCharCode(...x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** «equipo» es la huella de la clave de ese PC: el permiso copiado a otro no vale. */
export async function firmarPermiso(env: Entorno, correo: string, equipo: string): Promise<string | undefined> {
  if (!env.PERMISO_CLAVE) return undefined;
  const dueno = correo === env.ADMIN_CORREO?.trim().toLowerCase(), t = Date.now();
  const datos = new TextEncoder().encode(JSON.stringify({ correo, equipo, dado: t, hasta: t + (dueno ? DIAS_DUENO : DIAS) * DIA }));
  const clave = await crypto.subtle.importKey('jwk', JSON.parse(env.PERMISO_CLAVE) as JsonWebKey, { name: 'Ed25519' }, false, ['sign']);
  return `${b64(datos)}.${b64(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, clave, datos)))}`;
}

export interface Cuentas { marcha: number; mes: number; total: number; /** Mes al que se refiere «mes», AAAA-MM. */ de: string }
/** Lo que cuenta el PC, sin fiarse de su forma. Las Umbra anteriores a la 1.13 no cuentan nada. */
export function limpiarCuentas(x: unknown): string | null {
  const c = x as Partial<Record<'marcha' | 'mes' | 'total', unknown>> | undefined;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1e6 ? v as number : null);
  const marcha = n(c?.marcha), mes = n(c?.mes), total = n(c?.total);
  return marcha === null || mes === null || total === null ? null : JSON.stringify({ marcha, mes, total, de: ahora().slice(0, 7) } satisfies Cuentas);
}
/** Con el PC apagado no hay nada en marcha, y lo del mes pasado ya no es de este. */
export function cuentasDe(texto: string | null, encendido: boolean) {
  if (!texto) return null;
  const c = JSON.parse(texto) as Cuentas;
  return { marcha: encendido ? c.marcha : 0, mes: c.de === ahora().slice(0, 7) ? c.mes : 0, total: c.total };
}
