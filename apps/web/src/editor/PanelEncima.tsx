import { useState } from 'react';
import { api } from '../api';
import { Color, Deslizador } from './PanelSub';
import { LIENZO, nuevoId, reloj, type Base, type Elemento, type Montaje } from './modelo';
import type { Uso } from './usarEdicion';

const NOMBRE = { texto: 'Texto', flecha: 'Flecha', marco: 'Marco', imagen: 'Imagen' };
export const cambiarEncima = (m: Montaje, id: string, x: Partial<Elemento>): Montaje => ({ ...m, encima: m.encima?.map((e) => (e.id === id ? { ...e, ...x } : e)) });
export const quitarEncima = (m: Montaje, id: string): Montaje => ({ ...m, encima: m.encima?.filter((e) => e.id !== id) });

/** Un elemento nuevo en el centro, tres segundos desde donde está la aguja. */
export function crear(b: Base, s: number, que: 'texto' | 'flecha' | 'marco' | 'circulo' | { archivo: string; w: number; h: number }): Elemento {
  const [W, H] = LIENZO[b.formato], inicio = Math.floor(Math.max(0, Math.min(s, b.duracion - 0.5)) * b.fps + 1e-3) / b.fps, x = W / 2, y = H * 0.42;
  const c = { id: nuevoId(), inicio, fin: Math.min(b.duracion, inicio + 3), x, y };
  if (que === 'texto') return { ...c, tipo: 'texto', texto: 'Tu texto', tam: 90, w: Math.round(W * 0.8), color: '#ffffff', negrita: true };
  if (que === 'flecha') return { ...c, tipo: 'flecha', x: x - 260, y: y - 160, x2: x, y2: y, color: '#ff3b30', grosor: 14 };
  if (que === 'marco' || que === 'circulo') return { ...c, tipo: 'marco', forma: que === 'circulo' ? 'circulo' : 'rectangulo', w: 460, h: que === 'circulo' ? 460 : 300, color: '#ff3b30', grosor: 12 };
  const e = Math.min((W * 0.4) / que.w, (H * 0.4) / que.h);
  return { ...c, tipo: 'imagen', archivo: que.archivo, w: Math.round(que.w * e), h: Math.round(que.h * e), opacidad: 1 };
}

/** Botones para añadir algo encima del vídeo. */
export function Poner({ u, b, s, alPoner }: { u: Uso; b: Base; s: () => number; alPoner: (e: Elemento) => void }) {
  const [sube, setSube] = useState(false);
  const subir = async (f?: File) => {
    if (!f) return; setSube(true); u.setError('');
    try {
      const r = await api<{ archivo: string }>(`${u.ruta}/imagenes`, { method: 'PUT', body: f, headers: { 'x-nombre': encodeURIComponent(f.name) } }), i = new Image();
      i.src = `/api/proyectos/${encodeURIComponent(u.d!.id)}/archivo?ruta=${encodeURIComponent(`edicion/imagenes/${r.archivo}`)}`; await i.decode();
      alPoner(crear(b, s(), { archivo: r.archivo, w: i.naturalWidth, h: i.naturalHeight }));
    } catch (e) { u.setError((e as Error).message); }
    setSube(false);
  };
  return <>
    {([['texto', 'T Texto'], ['flecha', '↗ Flecha'], ['marco', '▭ Marco'], ['circulo', '◯ Círculo']] as const).map(([q, n]) => <button key={q} className="secundario" onClick={() => alPoner(crear(b, s(), q))}>{n}</button>)}
    <label className="boton secundario ed-subir">{sube ? 'Subiendo…' : '▣ Imagen'}<input type="file" hidden disabled={sube} accept="image/*" onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ''; }} /></label>
  </>;
}

export function PanelEncima({ u, b, m, id, elegir, alQuitar }: { u: Uso; b: Base; m: Montaje; id: string; elegir: (id: string) => void; alQuitar: () => void }) {
  const e = m.encima?.find((x) => x.id === id);
  if (!e) return null;
  const poner = (x: Partial<Elemento>) => u.cambiar((q) => cambiarEncima(q, id, x), `enc-${id}-${Object.keys(x)}`), ultimo = m.encima!.at(-1)!.id === id;
  return (
    <>
      <h3>{e.forma === 'circulo' ? 'Círculo' : NOMBRE[e.tipo]} <small className="suave">{reloj(e.inicio)} – {reloj(e.fin)}</small></h3>
      {e.tipo === 'texto' && <>
        <textarea rows={3} aria-label="Texto" value={e.texto} onChange={(x) => poner({ texto: x.target.value })} />
        <Deslizador nombre="Tamaño" valor={e.tam!} min={20} max={300} paso={2} alCambiar={(tam) => poner({ tam })} />
        <Deslizador nombre="Ancho" valor={e.w!} min={100} max={LIENZO[b.formato][0]} paso={10} alCambiar={(w) => poner({ w })} />
        <label className="fila-ajuste">Negrita<input type="checkbox" checked={!!e.negrita} onChange={(x) => poner({ negrita: x.target.checked })} /></label>
        <Color nombre="Fondo" valor={e.fondo} sin="Sin fondo" porDefecto="#000000" alCambiar={(fondo) => poner({ fondo })} />
      </>}
      {e.tipo !== 'imagen' && <Color nombre={e.tipo === 'texto' ? 'Letra' : 'Color'} valor={e.color} alCambiar={(color) => poner({ color: color ?? '#ffffff' })} />}
      {(e.tipo === 'flecha' || e.tipo === 'marco') && <Deslizador nombre="Grosor" valor={e.grosor!} min={2} max={60} paso={1} alCambiar={(grosor) => poner({ grosor })} />}
      {e.tipo === 'imagen' && <Deslizador nombre="Opacidad" valor={Math.round((e.opacidad ?? 1) * 100)} min={5} max={100} paso={5} texto={`${Math.round((e.opacidad ?? 1) * 100)} %`} alCambiar={(v) => poner({ opacidad: v / 100 })} />}
      {(e.tipo === 'imagen' || e.tipo === 'texto') && <Deslizador nombre="Giro" valor={e.giro ?? 0} min={-180} max={180} paso={1} texto={`${e.giro ?? 0}°`} alCambiar={(giro) => poner({ giro })} />}
      <p className="suave ed-nota">Arrástralo en el vídeo para moverlo y usa el tirador azul para {e.tipo === 'flecha' ? 'mover cada punta' : 'cambiar su tamaño'}. En su pista decides cuándo se ve.</p>
      <button className="secundario" onClick={() => { const n = { ...e, id: nuevoId(), x: e.x + 40, y: e.y + 40, ...(e.tipo === 'flecha' && { x2: e.x2! + 40, y2: e.y2! + 40 }) }; u.cambiar((q) => ({ ...q, encima: [...(q.encima ?? []), n] })); elegir(n.id); }}>Duplicar</button>
      {!ultimo && <button className="secundario" onClick={() => u.cambiar((q) => ({ ...q, encima: [...q.encima!.filter((x) => x.id !== id), e] }))}>Traer delante</button>}
      <button className="borrar" onClick={alQuitar}>Quitar</button>
    </>
  );
}
