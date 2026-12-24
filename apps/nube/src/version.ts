// Versión de Umbra de cada PC. La web se publica a la vez que Umbra: la última es la del version.json de este repositorio.
import ultima from '../../../version.json';
import { encendido } from './tipos';

interface Contada { version: string; estado: string; mensaje: string | null; pendiente: boolean }
const EN_MARCHA = ['descargando', 'esperando', 'reiniciando'];

function mayor(a: string, b: string) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
/** Lo que cuenta el PC, sin fiarse de su forma. Las Umbra anteriores a la 1.1 no cuentan nada. */
export function limpiarVersion(x: unknown): Contada | null {
  const v = x as Partial<Contada> | undefined;
  if (typeof v?.version !== 'string' || !/^\d{1,4}(\.\d{1,4}){1,2}$/.test(v.version)) return null;
  return { version: v.version, estado: ['quieta', 'error', ...EN_MARCHA].includes(v.estado!) ? v.estado! : 'quieta', mensaje: typeof v.mensaje === 'string' ? v.mensaje.slice(0, 300) : null, pendiente: v.pendiente === true };
}
export const alDia = (v: Contada) => !v.pendiente && !mayor(ultima.version, v.version);
/** La orden de la web se da por recibida cuando el PC ya está en ello, ha fallado o no le falta nada. */
export const atendida = (v: Contada | null) => !!v && (v.estado !== 'quieta' || alDia(v));

export type EstadoUmbra = 'al_dia' | 'vieja' | 'pedida' | 'en_marcha' | 'error' | 'manual';
export function umbraDe(e: { version: string | null; actualizar: string | null; visto: string | null } | undefined) {
  if (!e?.visto) return null;
  const v = e.version ? JSON.parse(e.version) as Contada : null;
  const estado: EstadoUmbra = !v ? 'manual' : alDia(v) ? 'al_dia' : EN_MARCHA.includes(v.estado) ? 'en_marcha' : e.actualizar ? 'pedida' : v.estado === 'error' ? 'error' : 'vieja';
  return { version: v?.version ?? null, ultima: ultima.version, novedades: ultima.novedades, estado, mensaje: v?.mensaje ?? null, encendido: encendido(e.visto) };
}
