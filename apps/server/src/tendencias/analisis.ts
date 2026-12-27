// Análisis de un canal con vidIQ, solo cuando la persona lo pide: cuánto crece y cuánto ganaría. Se guarda para no pagarlo dos veces.
import { db } from '../db.js';
import { ahora } from '../util.js';
import { Agotado, conectadas, usar } from './fuentes.js';

db.exec('CREATE TABLE IF NOT EXISTS tendencias_analisis (id TEXT PRIMARY KEY, datos TEXT NOT NULL, creado TEXT NOT NULL)');

/** Dos preguntas de 5 créditos: el canal y su mejor vídeo. */
export const COSTE = 10;
interface Rango { bajo: number; medio: number; alto: number }
export interface Analisis {
  pais: string | null; vistasMes: number | null; suscriptoresMes: number | null; videosMes: number | null;
  /** Dólares. «mes» aplica a las vistas del mes lo que paga el mejor vídeo. */
  mes: Rango | null; video: (Rango & { id: string }) | null; creado: string;
}
export interface Saldo { quedan: number | null; tope: number | null; vuelve: string | null }

export const analisis = () => Object.fromEntries((db.prepare('SELECT * FROM tendencias_analisis').all() as { id: string; datos: string; creado: string }[]).map((f) => [f.id, { ...JSON.parse(f.datos), creado: f.creado } as Analisis]));

const datos = (r: any) => {
  if (r?.structuredContent) return r.structuredContent;
  try { return JSON.parse(r?.content?.[0]?.text); } catch { throw new Error('vidIQ dio una respuesta que Umbra no entiende'); }
};
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
type Pedir = Parameters<Parameters<typeof usar>[1]>[0];
const pedirSaldo = async (pedir: Pedir): Promise<Saldo> => {
  const d = datos(await pedir('vidiq_balance', {}));
  return { quedan: d.type === 'unlimited' ? null : num(d.totalCredits), tope: num(d.maxRenewableCredits), vuelve: typeof d.renewableResetsAt === 'string' ? d.renewableResetsAt : null };
};
let ultimo: { saldo: Saldo; hasta: number } | null = null;
/** Créditos que quedan (preguntarlo es gratis). Null si vidIQ no está conectado. */
export async function saldo(): Promise<Saldo | null> {
  if (!conectadas().some((f) => f.id === 'vidiq')) { ultimo = null; return null; }
  if (!ultimo || ultimo.hasta < Date.now()) ultimo = { saldo: await usar('vidiq', pedirSaldo), hasta: Date.now() + 60_000 };
  return ultimo.saldo;
}

const enMarcha = new Map<string, Promise<Analisis>>();
/** Analiza un canal. Dos pulsaciones seguidas solo se pagan una vez. */
export function analizar(canal: { id: string; videos: { id: string }[] }): Promise<Analisis> {
  const ya = enMarcha.get(canal.id);
  if (ya) return ya;
  const p = usar('vidiq', async (pedir) => {
    const s = await pedirSaldo(pedir);
    if (s.quedan !== null && s.quedan < COSTE) throw new Agotado(`Te quedan ${s.quedan} créditos de vidIQ y el análisis gasta ${COSTE}`);
    const c = datos(await pedir('vidiq_channel_stats', { channelId: canal.id }));
    const a: Omit<Analisis, 'creado'> = { pais: typeof c.country === 'string' ? c.country : null, vistasMes: num(c.growth?.viewsGained), suscriptoresMes: num(c.growth?.subscribersGained), videosMes: num(c.growth?.videosPublished), mes: null, video: null };
    // Si falla lo del dinero, lo ya pagado se conserva.
    const v = canal.videos[0] && await pedir('vidiq_video_earnings_estimate', { videoId: canal.videos[0].id }).then(datos).catch(() => null);
    const e = v?.estimate, vistas = num(v?.viewCount);
    if (e && [e.low, e.mid, e.high].every((x) => num(x) !== null)) {
      a.video = { id: canal.videos[0].id, bajo: e.low, medio: e.mid, alto: e.high };
      if (vistas && a.vistasMes !== null && a.vistasMes >= 0 && !v.isShort) { const k = a.vistasMes / vistas; a.mes = { bajo: e.low * k, medio: e.mid * k, alto: e.high * k }; }
    }
    const creado = ahora();
    db.prepare('INSERT INTO tendencias_analisis (id, datos, creado) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos, creado = excluded.creado').run(canal.id, JSON.stringify(a), creado);
    return { ...a, creado };
  }).finally(() => { enMarcha.delete(canal.id); ultimo = null; });
  enMarcha.set(canal.id, p);
  return p;
}
