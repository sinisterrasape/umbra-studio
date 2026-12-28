import { useRef, type PointerEvent as Puntero } from 'react';
import { entre, type Zona } from './modelo';

export type Util = 'recuadro' | 'flecha' | 'lapiz';
export type Marca = { tipo: 'recuadro' | 'flecha'; x: number; y: number; x2: number; y2: number } | { tipo: 'punto'; x: number; y: number } | { tipo: 'lapiz'; p: [number, number][] };
const ROJO = '#ff2d2d', GROSOR = 9;

const puntos = (m: Marca): [number, number][] => (m.tipo === 'lapiz' ? m.p : m.tipo === 'punto' ? [[m.x - 45, m.y - 45], [m.x + 45, m.y + 45]] : [[m.x, m.y], [m.x2, m.y2]]);
function trazo(m: Marca): string {
  if (m.tipo === 'lapiz') return `M${m.p.map((q) => q.join(' ')).join('L')}`;
  if (m.tipo === 'punto') return `M${m.x - 34} ${m.y}a34 34 0 1 0 68 0a34 34 0 1 0 -68 0M${m.x} ${m.y - 9}v18M${m.x - 9} ${m.y}h18`;
  if (m.tipo === 'recuadro') return `M${m.x} ${m.y}H${m.x2}V${m.y2}H${m.x}Z`;
  const a = Math.atan2(m.y2 - m.y, m.x2 - m.x), q = (g: number) => `${m.x2 - 42 * Math.cos(a + g)} ${m.y2 - 42 * Math.sin(a + g)}`;
  return `M${m.x} ${m.y}L${m.x2} ${m.y2}M${q(0.5)}L${m.x2} ${m.y2}L${q(-0.5)}`;
}
/** Lo que abarcan las marcas. De una flecha cuenta sobre todo la punta. */
export function zonaDe(marcas: Marca[], W: number, H: number): Zona | undefined {
  const p = marcas.flatMap((m) => (m.tipo === 'flecha' ? [[m.x2 - 90, m.y2 - 90], [m.x2 + 90, m.y2 + 90]] : puntos(m)));
  if (!p.length) return undefined;
  const x = entre(Math.min(...p.map((q) => q[0])) - 10, 0, W), y = entre(Math.min(...p.map((q) => q[1])) - 10, 0, H);
  return { x, y, w: entre(Math.max(...p.map((q) => q[0])) + 10, 0, W) - x, h: entre(Math.max(...p.map((q) => q[1])) + 10, 0, H) - y };
}
/** Fotograma con las marcas, para la IA. */
export function retrato(video: HTMLVideoElement, marcas: Marca[], W: number, H: number): string {
  const c = document.createElement('canvas'), e = 1280 / Math.max(W, H); c.width = W * e; c.height = H * e;
  const g = c.getContext('2d')!; g.drawImage(video, 0, 0, c.width, c.height); g.scale(e, e); g.lineCap = g.lineJoin = 'round';
  for (const [color, w] of [['#fff', GROSOR + 6], [ROJO, GROSOR]] as const) { g.strokeStyle = color; g.lineWidth = w; for (const m of marcas) g.stroke(new Path2D(trazo(m))); }
  return c.toDataURL('image/jpeg', 0.85);
}

/** Capa para dibujar encima del vídeo. Pulsar sin arrastrar señala un punto. */
export function Marcador({ W, H, escala, util, marcas, poner }: { W: number; H: number; escala: number; util: Util; marcas: Marca[]; poner: (m: Marca[]) => void }) {
  const base = useRef<Marca[] | null>(null), ini = useRef<[number, number]>([0, 0]);
  const punto = (e: Puntero): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [Math.round(entre((e.clientX - r.x) / escala, 0, W)), Math.round(entre((e.clientY - r.y) / escala, 0, H))]; };
  const mover = (e: Puntero) => {
    if (!base.current) return;
    const [x, y] = ini.current, [x2, y2] = punto(e);
    if (util === 'lapiz') { const m = marcas.at(-1); poner([...base.current, { tipo: 'lapiz', p: [...(m?.tipo === 'lapiz' && marcas.length > base.current.length ? m.p : [[x, y] as [number, number]]), [x2, y2]] }]); } else if (Math.hypot(x2 - x, y2 - y) > 14) poner([...base.current, { tipo: util, x, y, x2, y2 }]);
  };
  return (
    <svg className="ed-marcador" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Señala en el vídeo lo que quieres cambiar"
      onPointerDown={(e) => { e.stopPropagation(); if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); base.current = marcas; ini.current = punto(e); }}
      onPointerMove={mover}
      onPointerUp={(e) => { const b = base.current; base.current = null; if (b && marcas.length === b.length) { const [x, y] = punto(e); poner([...b, { tipo: 'punto', x, y }]); } }}>
      {marcas.map((m, i) => <g key={i}><path d={trazo(m)} stroke="#fff" strokeWidth={GROSOR + 6} /><path d={trazo(m)} stroke={ROJO} strokeWidth={GROSOR} /></g>)}
    </svg>
  );
}
