// El libro abierto en el editor: se guarda solo, capítulo a capítulo, con deshacer y rehacer.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import type { CapituloLibro, Libro } from '../tipos';

export interface Vista { huella: string; paginas: number; marcas: Record<string, number> }
/** Chrome no deja que un envío al cerrar la ventana pase de 64 KB. */
const AL_CERRAR = 60_000;

export function useLibro(id: string) {
  const ruta = `/api/productos/${encodeURIComponent(id)}`;
  const [l, setL] = useState<Libro | null>(null);
  const [caps, setCaps] = useState<CapituloLibro[]>([]);
  const [guardado, setGuardado] = useState(true);
  const [error, setError] = useState('');
  const [vista, setVista] = useState<Vista | null>(null);
  const [falloVista, setFalloVista] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // Lo escrito, lo que ya tiene el servidor y los guardados en fila, para que no se crucen.
  const escrito = useRef<CapituloLibro[]>([]), servidor = useRef(new Map<string, CapituloLibro>()), revision = useRef(0), fila = useRef<Promise<unknown>>(Promise.resolve());
  const historia = useRef<{ antes: CapituloLibro[][]; luego: CapituloLibro[][]; clave: string; hora: number }>({ antes: [], luego: [], clave: '', hora: 0 });

  const poner = useCallback((xs: CapituloLibro[]) => { escrito.current = xs; setCaps(xs); setGuardado(xs.every((c) => servidor.current.get(c.id) === c)); }, []);
  /** Solo lo que no es el texto: propuestas, versiones, imágenes. */
  const recibirResto = useCallback((x: Libro) => setL((y) => (y ? { ...x, capitulos: y.capitulos, revision: y.revision } : x)), []);
  const recibir = useCallback((x: Libro) => {
    servidor.current = new Map(x.capitulos.map((c) => [c.id, c])); revision.current = x.revision; historia.current = { antes: [], luego: [], clave: '', hora: 0 };
    setL(x); poner(x.capitulos);
  }, [poner]);

  // ---- Guardar
  const guardar = useCallback(() => {
    const turno = fila.current.catch(() => {}).then(async () => {
      for (const c of escrito.current) {
        if (servidor.current.get(c.id) === c) continue;
        const body = JSON.stringify({ titulo: c.titulo, bloques: c.bloques, revision: revision.current });
        const r = await api<{ revision: number }>(`${ruta}/libro/capitulos/${c.id}`, { method: 'PUT', keepalive: body.length * 2 < AL_CERRAR, headers: { 'content-type': 'application/json' }, body });
        revision.current = r.revision; servidor.current.set(c.id, c);
      }
      setError('');
      setGuardado(escrito.current.every((c) => servidor.current.get(c.id) === c));
    });
    fila.current = turno;
    return turno;
  }, [ruta]);
  const guardarSolo = useCallback(() => { guardar().catch((e: Error) => setError(e.message)); }, [guardar]);
  useEffect(() => { api<Libro>(`${ruta}/libro`).then(recibir, (e: Error) => setError(e.message)); }, [ruta, recibir]);
  useEffect(() => { if (guardado) return; const t = setTimeout(guardarSolo, 600); return () => clearTimeout(t); }, [caps, guardado, guardarSolo]);
  useEffect(() => {
    window.addEventListener('pagehide', guardarSolo); window.addEventListener('plataforma-reconectada', guardarSolo);
    return () => { window.removeEventListener('pagehide', guardarSolo); window.removeEventListener('plataforma-reconectada', guardarSolo); guardarSolo(); };
  }, [guardarSolo]);

  // ---- Cambiar, deshacer y rehacer
  /** «clave»: lo escrito seguido en el mismo sitio se deshace de una vez. */
  const cambiar = useCallback((xs: CapituloLibro[], clave = '') => {
    const h = historia.current, ya = Date.now();
    if (!clave || clave !== h.clave || ya - h.hora > 1200) h.antes = [...h.antes.slice(-199), escrito.current];
    h.luego = []; h.clave = clave; h.hora = ya;
    poner(xs);
  }, [poner]);
  /** Devuelve el capítulo que ha cambiado, para enseñarlo. */
  const mover = useCallback((de: 'antes' | 'luego', a: 'antes' | 'luego') => {
    const h = historia.current, x = h[de].at(-1);
    if (!x) return;
    const ahora = escrito.current;
    h[de] = h[de].slice(0, -1); h[a] = [...h[a], ahora]; h.clave = '';
    poner(x);
    return x.find((c, n) => c !== ahora[n])?.id;
  }, [poner]);

  /** Guarda lo pendiente, hace algo en el servidor y se queda con cómo está el libro. «entero»: también con su texto. */
  const hacer = useCallback(async (accion: () => Promise<Libro>, entero = false) => {
    setOcupado(true); setError('');
    try { await guardar(); const x = await accion(); (entero ? recibir : recibirResto)(x); return x; } catch (e) { setError((e as Error).message); return null; } finally { setOcupado(false); }
  }, [guardar, recibir, recibirResto]);
  const pedir = useCallback((que: string, cuerpo: unknown = {}, entero = false) => hacer(() => postJson<Libro>(`${ruta}/libro/${que}`, cuerpo), entero), [hacer, ruta]);
  const refrescar = useCallback(() => api<Libro>(`${ruta}/libro`).then(recibirResto), [ruta, recibirResto]);

  // ---- La página: se maqueta cuando lo escrito ya está guardado, de una en una.
  const maquetando = useRef(false), otra = useRef(false), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const maquetar = useCallback(async () => {
    if (maquetando.current) { otra.current = true; return; }
    maquetando.current = true;
    do {
      otra.current = false;
      try { const v = await api<Vista>(`${ruta}/vista`); if (vivo.current) { setVista(v); setFalloVista(''); } } catch (e) { if (vivo.current) setFalloVista((e as Error).message); }
    } while (otra.current && vivo.current);
    maquetando.current = false;
  }, [ruta]);
  const instalado = !!l?.typst.instalado;
  useEffect(() => { if (instalado && guardado) void maquetar(); }, [instalado, guardado, caps, maquetar]);

  return { ruta, l, caps, escrito, guardado, error, ocupado, vista, falloVista, cambiar, releer: useCallback(() => api<Libro>(`${ruta}/libro`).then(recibir), [ruta, recibir]), deshacer: () => mover('antes', 'luego'), rehacer: () => mover('luego', 'antes'), puede: { deshacer: !!historia.current.antes.length, rehacer: !!historia.current.luego.length }, hacer, pedir, refrescar };
}
export type UsoLibro = ReturnType<typeof useLibro>;
