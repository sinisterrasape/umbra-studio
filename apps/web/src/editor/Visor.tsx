import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Puntero, type ReactNode } from 'react';
import { conAspecto, enOriginal, LIENZO, type Clip, type Eleccion, type Elemento, type EstiloSub, type Formato, type Montaje, type Subtitulo } from './modelo';

interface Capa { pintarCapa: (c: { sub: Subtitulo | null; encima: Elemento[] }, o: { W: number; H: number; imagen: (a: string) => string }) => unknown }
type Ventana = Window & { capa?: Capa };
export interface Reloj { /** Segundo del vídeo montado. */ t: number; oir: Set<() => void> }
interface Caja { x: number; y: number; w: number; h: number }

/** El vídeo sin cortar ni subtítulos, y encima la misma página que los pinta en la entrega final. */
export function Visor(p: {
  id: string; formato: Formato; video: string; clips: Clip[]; montaje: Montaje; subs: Subtitulo[] | null; reloj: Reloj; sonando: boolean; eleccion: Eleccion; elegir: (e: Eleccion) => void;
  imagenDe: (archivo: string) => string; moverSub: (n: number, e: EstiloSub, fin: boolean) => void; cambiarEncima?: (id: string, x: Partial<Elemento>) => void; hijos?: (escala: number) => ReactNode; alVideo?: (v: HTMLVideoElement | null) => void;
}) {
  const [W, H] = LIENZO[p.formato];
  const hueco = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), marco = useRef<HTMLIFrameElement>(null), arrastre = useRef<((x: number, y: number, fin: boolean) => void) | null>(null);
  const [escala, setEscala] = useState(0.4), [lista, setLista] = useState(false), [caja, setCaja] = useState<Caja | null>(null);
  const ahora = useRef(p); ahora.current = p;
  const pintado = useRef('');

  useLayoutEffect(() => {
    const el = hueco.current!, o = new ResizeObserver(() => setEscala(Math.max(0.05, Math.min(el.clientWidth / W, el.clientHeight / H))));
    o.observe(el);
    return () => o.disconnect();
  }, [W, H]);
  useEffect(() => {
    setLista(false); pintado.current = '';
    const f = (e: MessageEvent) => { if (e.source === marco.current?.contentWindow && e.data === 'capa-lista') setLista(true); };
    window.addEventListener('message', f);
    return () => window.removeEventListener('message', f);
  }, [p.id, p.formato]);

  // Han llegado imágenes: se pinta otra vez.
  useLayoutEffect(() => { pintado.current = ''; }, [p.imagenDe]);
  // Cada vez que se mueve el reloj: la imagen al segundo que toca y la capa que corresponde.
  useEffect(() => {
    const poner = () => {
      const { clips, montaje, subs, reloj, sonando, eleccion } = ahora.current, { s } = enOriginal(clips, reloj.t), v = video.current, ventana = marco.current?.contentWindow as Ventana | null;
      if (v && v.readyState >= 1 && !v.seeking) {
        const lejos = Math.abs(v.currentTime - s);
        if (sonando ? lejos > 0.14 : lejos > 0.012) v.currentTime = s + (sonando ? 0.03 : 0.004);
        else if (sonando) v.playbackRate = 1 - Math.max(-0.1, Math.min(0.1, v.currentTime - s)); // recupera sin saltos lo que se desvíe del sonido
        if (sonando && v.paused) void v.play().catch(() => {});
        if (!sonando && !v.paused) v.pause();
      }
      if (!ventana?.capa) return;
      const toca = (x: { inicio: number; fin: number }) => x.inicio <= s + 1e-6 && s + 1e-6 < x.fin, n = subs?.findIndex(toca) ?? -1, encima = (montaje.encima ?? []).filter(toca);
      const sub = n >= 0 ? conAspecto(montaje, subs![n]) : null, clave = JSON.stringify([sub, encima]);
      if (clave !== pintado.current) { pintado.current = clave; void ventana.capa.pintarCapa({ sub, encima }, { W, H, imagen: ahora.current.imagenDe }); }
      const el = eleccion?.que === 'sub' && eleccion.n === n ? ventana.document.querySelector('#subtitulo p') : eleccion?.que === 'encima' ? ventana.document.getElementById('encima')?.children[encima.findIndex((x) => x.id === eleccion.id)] : null;
      const dentro = (eleccion?.que === 'encima' && el?.querySelector('path, span')) || el, r = el && dentro!.getBoundingClientRect();
      const c = r && r.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
      setCaja((a) => (JSON.stringify(a) === JSON.stringify(c) ? a : c));
    };
    poner();
    p.reloj.oir.add(poner);
    const v = video.current; v?.addEventListener('seeked', poner); v?.addEventListener('loadeddata', poner);
    return () => { p.reloj.oir.delete(poner); v?.removeEventListener('seeked', poner); v?.removeEventListener('loadeddata', poner); };
  }, [p.reloj, p.montaje, p.subs, p.clips, p.sonando, p.eleccion, p.video, p.id, p.imagenDe, lista, W, H]);
  useEffect(() => { p.alVideo?.(video.current); return () => p.alVideo?.(null); }, []);

  const punto = (e: Puntero) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.x) / escala, (e.clientY - r.y) / escala] as const; };
  const abajo = (e: Puntero<HTMLDivElement>) => {
    if (e.button || e.target !== e.currentTarget) return;
    const doc = marco.current?.contentWindow?.document, [x, y] = punto(e), { s } = enOriginal(p.clips, p.reloj.t);
    const toca = (q: { inicio: number; fin: number }) => q.inicio <= s + 1e-6 && s + 1e-6 < q.fin, dentro = (r?: DOMRect, m = 14) => !!r && r.width > 0 && x > r.x - m && x < r.right + m && y > r.y - m && y < r.bottom + m;
    const encima = (p.montaje.encima ?? []).filter(toca), hijos = [...(doc?.getElementById('encima')?.children ?? [])];
    e.currentTarget.setPointerCapture(e.pointerId);
    for (let i = encima.length - 1; i >= 0 && p.cambiarEncima; i--) {
      const el = encima[i]; if (!dentro((hijos[i]?.querySelector('path, span') ?? hijos[i])?.getBoundingClientRect())) continue;
      p.elegir({ que: 'encima', id: el.id });
      arrastre.current = (a, b) => { const dx = Math.round(a - x), dy = Math.round(b - y); p.cambiarEncima!(el.id, { x: el.x + dx, y: el.y + dy, ...(el.tipo === 'flecha' && { x2: el.x2! + dx, y2: el.y2! + dy }) }); };
      return;
    }
    const n = p.subs?.findIndex(toca) ?? -1;
    if (n >= 0 && dentro(doc?.querySelector('#subtitulo p')?.getBoundingClientRect())) {
      p.elegir({ que: 'sub', n });
      const { dx = 0, dy = 0 } = conAspecto(p.montaje, p.subs![n]).estilo ?? {};
      arrastre.current = (a, b, fin) => { const mx = Math.round(dx + a - x), my = Math.round(dy + b - y); p.moverSub(n, { dx: Math.abs(mx) < 16 ? 0 : mx, dy: my }, fin); };
      return;
    }
    p.elegir(null);
  };
  const mover = (e: Puntero) => { if (arrastre.current) arrastre.current(...punto(e), false); };
  const soltar = (e: Puntero) => { arrastre.current?.(...punto(e), true); arrastre.current = null; };
  const elem = p.eleccion?.que === 'encima' ? p.montaje.encima?.find((x) => x.id === (p.eleccion as { id: string }).id) : undefined;
  /** Tirador de una esquina o de una punta de flecha. */
  const tirador = (clase: string, x: number, y: number, titulo: string, mueve: (x: number, y: number) => void) => (
    <i className={`ed-tirador ${clase}`} title={titulo} style={{ left: x * escala, top: y * escala }} onPointerDown={(e) => {
      e.stopPropagation(); const zona = e.currentTarget.parentElement!.getBoundingClientRect(), t = e.currentTarget; t.setPointerCapture(e.pointerId);
      t.onpointermove = (q) => mueve((q.clientX - zona.x) / escala, (q.clientY - zona.y) / escala);
      t.onpointerup = () => { t.onpointermove = null; };
    }} />
  );
  return (
    <div className="ed-hueco" ref={hueco}>
      <div className="ed-lienzo" style={{ width: W * escala, height: H * escala }}>
        <video ref={video} src={p.video || undefined} muted playsInline preload="auto" />
        {!p.video && <p className="ed-llega ed-girando">Trayendo el vídeo de tu ordenador…</p>}
        <iframe ref={marco} key={`${p.id}-${p.formato}`} title="Subtítulos y elementos" src={`/api/proyectos/${encodeURIComponent(p.id)}/edicion/capa/${p.formato}`} style={{ width: W, height: H, transform: `scale(${escala})` }} tabIndex={-1} />
        <div className="ed-manos" onPointerDown={abajo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => { arrastre.current = null; }}>
          {caja && !p.sonando && <div className="ed-caja" style={{ left: caja.x * escala - 4, top: caja.y * escala - 4, width: caja.w * escala + 8, height: caja.h * escala + 8 }} />}
          {elem && caja && !p.sonando && p.cambiarEncima && (elem.tipo === 'flecha'
            ? <>{tirador('punta', elem.x, elem.y, 'Mover el origen', (x, y) => p.cambiarEncima!(elem.id, { x: Math.round(x), y: Math.round(y) }))}{tirador('punta', elem.x2!, elem.y2!, 'Mover la punta', (x, y) => p.cambiarEncima!(elem.id, { x2: Math.round(x), y2: Math.round(y) }))}</>
            : tirador('esquina', caja.x + caja.w, caja.y + caja.h, 'Cambiar el tamaño', (x, y) => {
              const w = Math.max(20, Math.abs(x - elem.x) * 2), h = Math.max(20, Math.abs(y - elem.y) * 2);
              if (elem.tipo === 'marco') p.cambiarEncima!(elem.id, { w: Math.round(w), h: Math.round(h) });
              else if (elem.tipo === 'imagen') p.cambiarEncima!(elem.id, { w: Math.round(w), h: Math.round((w * elem.h!) / elem.w!) });
              else p.cambiarEncima!(elem.id, { tam: Math.round(Math.min(400, Math.max(12, (elem.tam! * w) / Math.max(20, caja.w)))), w: Math.round(Math.max(60, (elem.w! * w) / Math.max(20, caja.w))) });
            }))}
          {p.hijos?.(escala)}
        </div>
      </div>
    </div>
  );
}
