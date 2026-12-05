// Sonidos 8 bits generados al vuelo con Web Audio (onda cuadrada): sin archivos de audio.
import { useEffect, useState } from 'react';

export type Sonido = 'moneda' | 'clic' | 'ok' | 'fase' | 'espera' | 'error' | 'fanfarria';

const CLAVE = 'umbra-sonido';
let ctx: AudioContext | null = null;
let activo = localStorage.getItem(CLAVE) !== 'no';
const oyentes = new Set<(v: boolean) => void>();

// Notas [frecuencia Hz, duración s]
const MELODIAS: Record<Sonido, [number, number][]> = {
  moneda: [[988, 0.08], [1319, 0.35]],
  clic: [[880, 0.04]],
  ok: [[660, 0.07], [990, 0.1]],
  fase: [[523, 0.08], [659, 0.08], [784, 0.12]],
  espera: [[988, 0.07], [1319, 0.14]],
  error: [[330, 0.12], [247, 0.12], [165, 0.22]],
  fanfarria: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.18], [784, 0.08], [1047, 0.3]],
};

export function sonar(s: Sonido) {
  if (!activo) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    let t = ctx.currentTime + 0.01;
    for (const [f, d] of MELODIAS[s]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.06, t);
      g.gain.setValueAtTime(0.06, t + d * 0.8);
      g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d);
      t += d;
    }
  } catch { /* sin audio disponible: se ignora */ }
}

export function useSonidoActivo(): [boolean, () => void] {
  const [v, setV] = useState(activo);
  useEffect(() => {
    oyentes.add(setV);
    return () => { oyentes.delete(setV); };
  }, []);
  const alternar = () => {
    activo = !activo;
    localStorage.setItem(CLAVE, activo ? 'si' : 'no');
    oyentes.forEach((f) => f(activo));
    if (activo) sonar('ok');
  };
  return [v, alternar];
}
