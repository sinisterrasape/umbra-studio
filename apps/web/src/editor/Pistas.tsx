import { useEffect, useMemo, useRef, useState, type PointerEvent as Puntero, type ReactNode } from 'react';
import { clipsDe, cuadro, duracionDe, efectosDe, entre, misma, musicaDe, nombreSonido, reloj as hora, salida, subsDe, type Base, type Clip, type Eleccion, type Montaje, type Nota, type Sonido } from './modelo';
import type { Reloj } from './Visor';

export interface Acciones {
  sub?: (n: number, inicio: number, fin: number) => void; encima?: (id: string, inicio: number, fin: number) => void; efecto?: (id: string, t: number) => void;
  musica?: (n: number, inicio: number, fin: number | null) => void; recortar?: (n: number, de: number, a: number) => void; reordenar?: (n: number, a: number) => void; rango?: (desde: number, hasta: number) => void;
}
interface Bloque { clave: string; que: Eleccion; a: number; b: number; texto: ReactNode; titulo?: string; clase?: string; mover?: (d: number) => void; estirar?: (d: number, lado: 'ini' | 'fin') => void; fila?: number; dentro?: ReactNode }

/** Reparte en filas lo que coincide en el tiempo. */
function filas(v: Bloque[], minimo: number) {
  const libres: number[] = [];
  for (const x of [...v].sort((p, q) => p.a - q.a)) { let f = libres.findIndex((z) => z <= x.a + 1e-3); if (f < 0) f = libres.push(0) - 1; libres[f] = Math.max(x.b, x.a + minimo); x.fila = f; }
  return Math.max(1, libres.length);
}
/** Forma de la voz: un valor cada 1/40 s. */
function usarOnda(url: string | null) {
  const [onda, setOnda] = useState<Float32Array | null>(null);
  useEffect(() => {
    let vale = true; setOnda(null);
    if (url) void (async () => {
      const c = new OfflineAudioContext(1, 1, 24000), d = (await c.decodeAudioData(await (await fetch(url)).arrayBuffer())).getChannelData(0), k = 600, r = new Float32Array(Math.ceil(d.length / k));
      for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > r[(i / k) | 0]) r[(i / k) | 0] = x; }
      const tope = Math.max(0.05, ...r); if (vale) setOnda(r.map((x) => x / tope));
    })().catch(() => {});
    return () => { vale = false; };
  }, [url]);
  return onda;
}
const Onda = ({ onda, de, a, vol }: { onda: Float32Array; de: number; a: number; vol: number }) => {
  const i = Math.floor(de * 40), v = [...onda.subarray(i, Math.max(i + 2, Math.ceil(a * 40)))].map((x) => Math.min(1, x * vol));
  return <svg className="ed-onda" viewBox={`0 0 ${v.length - 1} 2`} preserveAspectRatio="none" aria-hidden><path d={`M${v.map((x, k) => `${k} ${(1 - x).toFixed(2)}`).join('L')}L${v.map((x, k) => `${k} ${(1 + x).toFixed(2)}`).reverse().join('L')}Z`} /></svg>;
};
/** Miniaturas del vídeo original, una cada pocos segundos. */
function usarTira(url: string, dur: number) {
  const [tira, setTira] = useState<Record<number, string>>({}), paso = Math.max(1, Math.ceil(dur / 60));
  useEffect(() => {
    let vale = true; const v = document.createElement('video'), c = document.createElement('canvas'), g = c.getContext('2d')!, r: Record<number, string> = {};
    v.muted = true; v.preload = 'auto'; v.src = url;
    const ir = (t: number) => new Promise<void>((s, n) => { v.onseeked = () => s(); v.onerror = () => n(); v.currentTime = t; });
    v.onloadeddata = async () => {
      c.height = 54; c.width = Math.round((54 * v.videoWidth) / v.videoHeight);
      try { for (let t = 0; t < dur && vale; t += paso) { await ir(Math.min(dur - 0.05, t + paso / 2)); g.drawImage(v, 0, 0, c.width, c.height); r[t] = c.toDataURL('image/jpeg', 0.6); if (vale && (t / paso) % 6 === 5) setTira({ ...r }); } } catch { /* sin miniaturas */ }
      if (vale) setTira({ ...r });
    };
    return () => { vale = false; v.removeAttribute('src'); v.load(); };
  }, [url, dur, paso]);
  return { tira, paso };
}

/** Con el dedo, pasar por encima de las pistas las desplaza: se elige al tocar y solo se arrastra lo que ya está elegido. */
function alTocar(e: Puntero<HTMLElement>, elegido: boolean, f: () => void) {
  if (e.pointerType === 'mouse' || elegido) return false;
  const el = e.currentTarget, x = e.clientX, y = e.clientY, fin = () => { el.onpointerup = el.onpointercancel = null; };
  el.onpointerup = (q) => { fin(); if (Math.hypot(q.clientX - x, q.clientY - y) < 10) f(); }; el.onpointercancel = fin;
  return true;
}

export function Pistas(p: {
  base: Base; montaje: Montaje; reloj: Reloj; ir: (t: number) => void; eleccion: Eleccion; elegir: (e: Eleccion) => void; hacer: Acciones; imagen: string; voz: string | null; sonidos: Sonido[]; notas: Nota[]; rango: [number, number] | null; zoom: number;
}) {
  const { base: b, montaje: m } = p, clips = clipsDe(m, b), dur = duracionDe(clips), caja = useRef<HTMLDivElement>(null), aguja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(800), [suelto, setSuelto] = useState<{ n: number; x: number } | null>(null);
  const onda = usarOnda(p.voz), { tira, paso } = usarTira(p.imagen, b.duracion), px = Math.max(4, ((ancho - 24) / Math.max(1, dur)) * p.zoom);
  useEffect(() => { const o = new ResizeObserver(() => setAncho(caja.current?.clientWidth ?? 800)); o.observe(caja.current!); return () => o.disconnect(); }, []);
  // La aguja se mueve sin volver a dibujar las pistas; si se sale, la vista la sigue.
  useEffect(() => {
    const f = () => { const x = p.reloj.t * px, c = caja.current!; aguja.current!.style.transform = `translateX(${x}px)`; if (x < c.scrollLeft - 2 || x > c.scrollLeft + c.clientWidth - 30) c.scrollLeft = Math.max(0, x - 60); };
    f(); p.reloj.oir.add(f);
    return () => { p.reloj.oir.delete(f); };
  }, [p.reloj, px]);

  const cuadra = (t: number) => cuadro(t, b.fps), iman = (t: number) => { const x = [p.reloj.t, 0, dur, ...salida(clips, 0, b.duracion).flatMap((c) => [c.a, c.b])].find((y) => Math.abs(y - t) * px < 7); return x ?? t; };
  const subs = subsDe(m, b), ef = efectosDe(m, b), mus = musicaDe(m, b);
  /** Mueve o estira algo que vive en tiempo del original. «lim»: hasta dónde puede llegar. */
  const enTiempo = (x: { inicio: number; fin: number }, poner: ((a: number, z: number) => void) | undefined, lim: [number, number] = [0, b.duracion]) => poner && {
    mover: (d: number) => { const l = x.fin - x.inicio, a = cuadra(entre(x.inicio + d, lim[0], lim[1] - l)); poner(a, a + l); },
    estirar: (d: number, lado: 'ini' | 'fin') => (lado === 'ini' ? poner(cuadra(entre(x.inicio + d, lim[0], x.fin - 0.1)), x.fin) : poner(x.inicio, cuadra(entre(x.fin + d, x.inicio + 0.1, lim[1])))),
  };
  const pistas = useMemo(() => {
    const h = p.hacer, varios = <T extends { inicio: number; fin: number }>(x: T, f: (s: { a: number; b: number; de: number }, k: number) => Bloque) => salida(clips, x.inicio, x.fin).map(f);
    const encima = (m.encima ?? []).flatMap((x) => varios(x, (s, k) => ({ clave: `${x.id}-${k}`, que: { que: 'encima', id: x.id }, ...s, texto: x.tipo === 'texto' ? x.texto : { flecha: '↗ Flecha', marco: x.forma === 'circulo' ? '◯ Círculo' : '▭ Marco', imagen: '▣ Imagen' }[x.tipo], ...enTiempo(x, h.encima && ((a, z) => h.encima!(x.id, a, z))) })));
    const sub = !b.con_subtitulos ? [] : subs.flatMap((x, n) => varios(x, (s, k) => ({ clave: `${n}-${k}`, que: { que: 'sub', n }, ...s, texto: x.texto, ...enTiempo(x, h.sub && ((a, z) => h.sub!(n, a, z)), [subs[n - 1]?.fin ?? 0, subs[n + 1]?.inicio ?? b.duracion]) })));
    const voz = !b.narrado ? [] : b.lineas.flatMap((x, n) => { const vol = m.voz?.lineas?.[n] ?? m.voz?.vol ?? 1; return varios({ inicio: x.inicio, fin: Math.min(b.duracion, x.fin + 0.2) }, (s, k) => ({ clave: `${n}-${k}`, que: { que: 'voz', n }, ...s, texto: null, titulo: x.texto, clase: vol ? '' : 'mudo', dentro: onda && <Onda onda={onda} de={s.de} a={s.de + s.b - s.a} vol={vol} /> })); });
    const musica: Bloque[] = mus.filter(([a]) => a < dur).map(([a, z, id, v], n) => ({ clave: String(n), que: { que: 'musica', n }, a, b: Math.min(dur, z ?? dur), texto: `♪ ${nombreSonido(id, p.sonidos)}`, clase: v ? '' : 'mudo', ...(h.musica && {
      mover: (d: number) => { const l = (z ?? dur) - a, x = cuadra(entre(a + d, 0, Math.max(0, dur - l))); h.musica!(n, x, x + l > dur - 0.05 ? null : x + l); },
      estirar: (d: number, lado: 'ini' | 'fin') => { const f = z ?? dur; if (lado === 'ini') h.musica!(n, cuadra(entre(a + d, 0, f - 0.5)), z); else { const x = cuadra(entre(f + d, a + 0.5, dur)); h.musica!(n, a, x > dur - 0.05 ? null : x); } },
    }) }));
    const efectos = ef.flatMap((x) => varios({ inicio: x.t, fin: x.t + 0.02 }, (s) => ({ clave: x.id, que: { que: 'efecto', id: x.id }, a: s.a, b: s.a, texto: nombreSonido(x.sonido, p.sonidos), clase: `efecto ${x.suyo ? 'suyo' : ''} ${x.vol ? '' : 'mudo'}`, mover: h.efecto && ((d) => h.efecto!(x.id, cuadra(entre(x.t + d, 0, b.duracion - 0.1)))) })));
    return ([['Encima', 'encima', encima], ['Subtítulos', 'subs', sub], [b.externo ? 'Sonido' : 'Voz', 'voz', voz], ['Música', 'musica', musica], ['Efectos', 'efectos', efectos]] as [string, string, Bloque[]][]).filter(([, x]) => !b.externo || (x !== 'subs' && (x !== 'voz' || b.lineas.length)));
  }, [m, b, p.hacer, p.sonidos, onda, px]);

  /** Arrastre común: pasa el desplazamiento en segundos desde donde se pulsó. */
  const tirar = (e: Puntero<HTMLElement>, f?: (d: number, fin: boolean) => void) => {
    if (e.button || !f) return;
    const x0 = e.clientX, s0 = caja.current!.scrollLeft, el = e.currentTarget; let movido = false; el.setPointerCapture(e.pointerId);
    const d = (q: PointerEvent) => (q.clientX - x0 + caja.current!.scrollLeft - s0) / px;
    el.onpointermove = (q) => { if (movido || Math.abs(q.clientX - x0) > 3) { movido = true; f(d(q), false); } };
    el.onpointerup = el.onpointercancel = (q) => { el.onpointermove = el.onpointerup = el.onpointercancel = null; if (movido) f(d(q as PointerEvent), true); };
  };
  const bloque = (x: Bloque) => (
    <div key={x.clave} className={`ed-bloque ${x.clase ?? ''} ${misma(x.que, p.eleccion) ? 'sel' : ''}`} title={x.titulo ?? (typeof x.texto === 'string' ? x.texto : undefined)} style={{ left: x.a * px, width: x.clase?.startsWith('efecto') ? undefined : Math.max(6, (x.b - x.a) * px - 1), top: (x.fila ?? 0) * 30 + 3 }}
      onPointerDown={(e) => { e.stopPropagation(); const elige = () => { p.elegir(x.que); if (p.reloj.t < x.a - 0.01 || p.reloj.t >= x.b) p.ir(x.a + 0.01); }; if (alTocar(e, misma(x.que, p.eleccion), elige)) return; elige(); tirar(e, x.mover && ((d) => x.mover!(iman(x.a + d) - x.a))); }}>
      {x.dentro}<span>{x.texto}</span>
      {x.estirar && (['ini', 'fin'] as const).map((l) => <i key={l} className={l} onPointerDown={(e) => { e.stopPropagation(); p.elegir(x.que); const y = l === 'ini' ? x.a : x.b; tirar(e, (d) => x.estirar!(iman(y + d) - y, l)); }} />)}
    </div>
  );
  const clip = ([de, a]: Clip, n: number, ini: number) => {
    const l = a - de, minis = []; for (let t = Math.floor(de / paso) * paso; t < a; t += paso) if (tira[t]) minis.push(<img key={t} src={tira[t]} alt="" draggable={false} style={{ left: (t - de) * px, width: paso * px }} />);
    const h = p.hacer;
    return (
      <div key={`${de}-${n}`} className={`ed-bloque clip ${misma(p.eleccion, { que: 'clip', n }) ? 'sel' : ''} ${suelto?.n === n ? 'suelto' : ''}`} style={{ left: ini * px + (suelto?.n === n ? suelto.x : 0), width: Math.max(6, l * px - 1), top: 3 }}
        onPointerDown={(e) => {
          e.stopPropagation(); const elige = () => { p.elegir({ que: 'clip', n }); if (p.reloj.t < ini || p.reloj.t > ini + l) p.ir(ini + 0.01); };
          if (alTocar(e, misma(p.eleccion, { que: 'clip', n }), elige)) return; elige();
          tirar(e, h.reordenar && clips.length > 1 ? (d, fin) => {
            setSuelto(fin ? null : { n, x: d * px }); if (!fin) return;
            const centro = ini + d + l / 2; let o = 0, sitio = 0; clips.forEach(([x, z], k) => { if (k !== n && centro > o + (z - x) / 2) sitio = k < n ? k + 1 : k; o += z - x; }); if (sitio !== n) h.reordenar!(n, sitio);
          } : undefined);
        }}>
        {minis}<span>{clips.length > 1 ? n + 1 : ''}</span>
        {h.recortar && (['ini', 'fin'] as const).map((lado) => <i key={lado} className={lado} title="Recortar" onPointerDown={(e) => {
          e.stopPropagation(); p.elegir({ que: 'clip', n }); const otros = clips.filter((_, k) => k !== n), antes = Math.max(0, ...otros.filter((c) => c[1] <= de + 1e-3).map((c) => c[1])), tras = Math.min(b.duracion, ...otros.filter((c) => c[0] >= a - 1e-3).map((c) => c[0]));
          tirar(e, (d) => (lado === 'ini' ? h.recortar!(n, cuadra(entre(de + d, antes, a - 0.2)), a) : h.recortar!(n, de, cuadra(entre(a + d, de + 0.2, tras)))));
        }} />)}
      </div>
    );
  };
  const cada = [0.5, 1, 2, 5, 10, 15, 30, 60].find((x) => x * px > 58) ?? 120, marcas = Array.from({ length: Math.floor(dur / cada) + 1 }, (_, i) => i * cada);
  const llevar = (e: Puntero<HTMLElement>) => {
    if (e.button) return;
    const el = e.currentTarget, r = () => caja.current!.getBoundingClientRect(), a = (x: number) => p.ir(entre((x - r().x + caja.current!.scrollLeft - 12) / px, 0, dur)); el.setPointerCapture(e.pointerId); a(e.clientX);
    el.onpointermove = (q) => a(q.clientX); el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  };
  let o = 0;
  const altos = pistas.map(([, clase, v]) => filas(v, clase === 'efectos' ? 90 / px : 0) * 30 + 6);
  return (
    <div className="ed-pistas">
      <div className="ed-nombres"><span style={{ height: 26 }} /><span style={{ height: 60 }}>Imagen</span>{pistas.map(([n], i) => <span key={n} style={{ height: altos[i] }}>{n}</span>)}</div>
      <div className="ed-tiempo" ref={caja}>
        <div className="ed-largo" style={{ width: dur * px + 24 }} onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as Element).classList.contains('ed-fila')) { const x = e.clientX; if (alTocar(e, false, () => { p.elegir(null); p.ir(entre((x - caja.current!.getBoundingClientRect().x + caja.current!.scrollLeft - 12) / px, 0, dur)); })) return; p.elegir(null); llevar(e); } }}>
          <div className="ed-regla" onPointerDown={llevar}>{marcas.map((t) => <b key={t} style={{ left: t * px }}>{hora(t, cada < 1)}</b>)}</div>
          <div className="ed-fila" style={{ height: 60 }}>{clips.map((c, n) => { const x = clip(c, n, o); o += c[1] - c[0]; return x; })}
            {p.notas.filter((n) => n.formato === b.formato).flatMap((n) => salida(clips, n.desde, n.hasta).map((s, k) => <em key={`${n.id}${k}`} className={`ed-nota-marca e-${n.estado}`} style={{ left: s.a * px, width: (s.b - s.a) * px }} title={n.texto} />))}</div>
          {pistas.map(([n, clase, v], i) => <div key={n} className={`ed-fila p-${clase}`} style={{ height: altos[i] }}>{v.map(bloque)}{!v.length && <small>{{ encima: 'Textos, flechas e imágenes que añadas', subs: 'Este vídeo no lleva subtítulos', voz: 'Este vídeo no lleva voz', musica: b.externo ? 'Música que añadas' : 'Sin música', efectos: b.externo ? 'Efectos que añadas' : 'Sin efectos' }[clase]}</small>}</div>)}
          {p.rango && p.hacer.rango && salida(clips, ...p.rango).slice(0, 1).map((s) => (
            <div key="r" className="ed-rango" style={{ left: s.a * px, width: (s.b - s.a) * px }}>
              {(['ini', 'fin'] as const).map((l) => <i key={l} className={l} title="Cambiar el trozo" onPointerDown={(e) => { e.stopPropagation(); const [a, z] = p.rango!; tirar(e, (d) => (l === 'ini' ? p.hacer.rango!(cuadra(entre(a + d, 0, z - 0.2)), z) : p.hacer.rango!(a, cuadra(entre(z + d, a + 0.2, b.duracion))))); }} />)}
            </div>
          ))}
          <div className="ed-aguja" ref={aguja} />
        </div>
      </div>
    </div>
  );
}
