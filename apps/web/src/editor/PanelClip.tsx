import { clipsDe, cuadro, duracionDe, enOriginal, reloj, type Base, type Clip, type Montaje } from './modelo';
import type { Uso } from './usarEdicion';

/** Si los clips vuelven a ser el vídeo entero y seguido, no hace falta guardarlos. */
export function conClips(m: Montaje, b: Base, clips: Clip[]): Montaje {
  const { clips: _, ...resto } = m;
  return clips.length === 1 && clips[0][0] < 0.01 && clips[0][1] > b.duracion - 0.01 ? resto : { ...m, clips };
}
/** Divide el clip que se ve en «t» (segundos del vídeo montado). Devuelve null si el corte cae en un borde. */
export function dividir(m: Montaje, b: Base, t: number): { m: Montaje; n: number } | null {
  const clips = clipsDe(m, b), { s, n } = enOriginal(clips, t), x = cuadro(s, b.fps), [de, a] = clips[n];
  if (x - de < 0.1 || a - x < 0.1) return null;
  return { m: { ...m, clips: [...clips.slice(0, n), [de, x], [x, a], ...clips.slice(n + 1)] }, n: n + 1 };
}
export const quitarClip = (m: Montaje, b: Base, n: number): Montaje => { const c = clipsDe(m, b); return c.length < 2 ? m : conClips(m, b, c.filter((_, i) => i !== n)); };
export const recortarClip = (m: Montaje, b: Base, n: number, de: number, a: number): Montaje => conClips(m, b, clipsDe(m, b).map((c, i): Clip => (i === n ? [de, a] : c)));
export function moverClip(m: Montaje, b: Base, n: number, a: number): Montaje { const c = [...clipsDe(m, b)], [x] = c.splice(n, 1); c.splice(a, 0, x); return conClips(m, b, c); }

export function PanelClip({ u, b, m, n, elegir, dividirAqui, alQuitar }: { u: Uso; b: Base; m: Montaje; n: number; elegir: (n: number) => void; dividirAqui: () => void; alQuitar: () => void }) {
  const clips = clipsDe(m, b), c = clips[n];
  if (!c) return null;
  const mover = (a: number) => { u.cambiar((q) => moverClip(q, b, n, a)); elegir(a); }, falta = b.duracion - duracionDe(clips);
  return (
    <>
      <h3>{clips.length > 1 ? `Trozo ${n + 1} de ${clips.length}` : 'Vídeo entero'} <small className="suave">{reloj(c[1] - c[0])} de duración</small></h3>
      <button onClick={dividirAqui} title="Tecla S">✂ Dividir en la aguja</button>
      {clips.length > 1 && <>
        <button className="secundario" disabled={!n} onClick={() => mover(n - 1)}>← Antes</button><button className="secundario" disabled={n === clips.length - 1} onClick={() => mover(n + 1)}>Después →</button>
        <button className="borrar" onClick={alQuitar}>Quitar este trozo</button>
      </>}
      <p className="suave ed-nota">Arrastra los bordes para recortar{clips.length > 1 ? ' y el trozo entero para cambiarlo de sitio' : ''}. La voz, los subtítulos, los efectos y lo que hayas puesto encima se van con su trozo; la música sigue seguida.</p>
      {m.clips && <><p className="suave ed-nota">{falta > 0.05 ? `Has cortado ${reloj(falta)}.` : 'No falta nada del original.'}</p><button className="secundario" onClick={() => { u.cambiar((q) => { const { clips: _, ...r } = q; return r; }); elegir(0); }}>Deshacer todos los cortes</button></>}
    </>
  );
}
