// Fechas de publicación, siempre en la hora de este equipo.
export type Modo = 'privado' | 'oculto' | 'pronto' | 'fecha';
const dos = (n: number) => String(n).padStart(2, '0');
/** 2027-01-04 */
export const dia = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
export const hora = (t: number) => { const d = new Date(t); return `${dos(d.getHours())}:${dos(d.getMinutes())}`; };
export const campo = (t: number) => `${dia(t)}T${hora(t)}`;
export const juntar = (d: string, h: string) => new Date(`${d}T${h}`).getTime();
export const sumarDias = (t: number | Date, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d; };
/** Lunes de esa semana. */
export const lunes = (t: number | Date) => { const d = new Date(t); d.setHours(12, 0, 0, 0); return sumarDias(d, -((d.getDay() + 6) % 7)); };
export const bonita = (t: number) => new Date(t).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
/** La última hora elegida, para no repetirla en cada vídeo. */
export const horaHabitual = () => { try { return localStorage.getItem('umbra-hora') || '18:00'; } catch { return '18:00'; } };
export const recordarHora = (t: number) => { try { localStorage.setItem('umbra-hora', hora(t)); } catch { /* sin almacenamiento */ } };
/** Ese día a la hora habitual; si ya pasó, en la hora en punto siguiente. */
export function propuesta(d: string) {
  const t = juntar(d, horaHabitual());
  if (t > Date.now() + 15 * 60_000) return t;
  const n = new Date(); n.setHours(n.getHours() + 2, 0, 0, 0);
  return n.getTime();
}
