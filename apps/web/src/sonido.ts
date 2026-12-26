// Golpes de madera generados al vuelo con Web Audio: sin archivos de audio.
import { useEffect, useState } from 'react';

export type Sonido = 'moneda' | 'clic' | 'ok' | 'fase' | 'espera' | 'error' | 'fanfarria';

const CLAVE = 'umbra-sonido';
let ctx: AudioContext | null = null;
let activo = localStorage.getItem(CLAVE) !== 'no';
const oyentes = new Set<(v: boolean) => void>();

// Golpes [semitonos sobre la nota base, segundo en que suena]
const BASE = 330;
const GOLPES: Record<Sonido, [number, number][]> = {
  moneda: [[0, 0], [7, 0.1]],
  clic: [[0, 0]],
  ok: [[0, 0], [7, 0.1]],
  fase: [[0, 0], [4, 0.11], [7, 0.22]],
  espera: [[4, 0], [9, 0.14]],
  error: [[0, 0], [-4, 0.16]],
  fanfarria: [[0, 0], [4, 0.11], [7, 0.22], [12, 0.33]],
};

export function sonar(s: Sonido) {
  if (!activo) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01, dura = s === 'clic' ? 0.12 : 0.16;
    for (const [n, cuando] of GOLPES[s]) {
      // La nota y un armónico suave, que le da el timbre seco.
      for (const [veces, fuerza] of [[1, 0.13], [3, 0.035]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + cuando;
        o.type = 'triangle';
        o.frequency.value = BASE * 2 ** (n / 12) * veces;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(fuerza, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + dura + 0.02);
      }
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
