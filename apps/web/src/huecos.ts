// Horario fijo de un canal: qué días y a qué hora publica. De ahí salen los huecos; uno está ocupado si ya hay un vídeo
// de ese canal programado a esa hora. No se guarda ninguna cola: al quitar un vídeo, su hueco vuelve a estar libre.
import { bonita, dia, juntar, sumarDias, type Modo } from './fechas';
import type { Canal } from './paginas/Publisher';

/** dias: 0 = lunes. formato: '' = los dos. */
export interface Franja { hora: string; dias: number[]; formato: '' | 'largo' | 'short' }
export interface Hueco { cuando: number; canal: string; formato: Franja['formato'] }
interface Puesto { canal: string; formato: string; modo: Modo; cuando: number | null; privacidad: string | null }

/** Margen para que dé tiempo a subir el vídeo. */
const MARGEN = 60 * 60_000;
const minuto = (t: number) => Math.floor(t / 60_000);
/** Huecos libres de ese día, por hora. */
export function libres(c: Canal, puestos: Puesto[], en: string): Hueco[] {
  const semana = (new Date(`${en}T12:00`).getDay() + 6) % 7;
  return (c.horario ?? []).filter((f) => f.dias.includes(semana)).map((f) => ({ cuando: juntar(en, f.hora), canal: c.id, formato: f.formato }))
    .filter((h) => h.cuando > Date.now() + MARGEN && !puestos.some((s) => s.canal === c.id && s.modo === 'fecha' && !!s.cuando && s.privacidad !== 'borrado' && minuto(s.cuando) === minuto(h.cuando) && (!h.formato || s.formato === h.formato)))
    .sort((a, b) => a.cuando - b.cuando);
}
/** El primer hueco libre para ese tipo de vídeo, o null si el horario no tiene ninguno. */
export function siguiente(c: Canal | undefined, formato: string, puestos: Puesto[]): number | null {
  if (!c?.horario?.some((f) => !f.formato || f.formato === formato)) return null;
  for (let i = 0; i < 730; i++) {
    const h = libres(c, puestos, dia(sumarDias(new Date(), i))).find((x) => !x.formato || x.formato === formato);
    if (h) return h.cuando;
  }
  return null;
}
/** Un hueco para cada vídeo, en orden y sin repetir. */
export function repartirEnHuecos(c: Canal | undefined, videos: { formato: string }[], puestos: Puesto[]): (number | null)[] {
  const ya = [...puestos];
  return videos.map(({ formato }) => {
    const cuando = siguiente(c, formato, ya);
    if (cuando) ya.push({ canal: c!.id, formato, modo: 'fecha', cuando, privacidad: null });
    return cuando;
  });
}
export const porSemana = (h: Franja[]) => h.reduce((n, f) => n + f.dias.length, 0);
export const textoHueco = (h: Hueco) => `${bonita(h.cuando)}${h.formato === 'short' ? ' · Short' : h.formato === 'largo' ? ' · Vídeo largo' : ''}`;
