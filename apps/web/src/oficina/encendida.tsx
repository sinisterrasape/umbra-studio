// Interruptor de la Oficina (apagada de serie), el número de la barra y los avisos de Windows. No carga el 3D.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import type { Espera } from './datos';

const CLAVE = 'umbra-oficina', AVISOS = 'umbra-oficina-avisos';
const leer = (k: string) => { try { return localStorage.getItem(k) === 'si'; } catch { return false; } };
const guardar = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? 'si' : 'no'); } catch { /* sin almacenamiento */ } window.dispatchEvent(new Event('oficina')); };
const permitidos = () => 'Notification' in window && Notification.permission === 'granted';

function useOpcion(k: string) {
  const [v, setV] = useState(() => leer(k));
  useEffect(() => {
    const f = () => setV(leer(k));
    window.addEventListener('oficina', f); window.addEventListener('storage', f);
    return () => { window.removeEventListener('oficina', f); window.removeEventListener('storage', f); };
  }, [k]);
  return v;
}
/** De momento, solo existe en el PC del dueño: lo dice el servidor. */
let hay: Promise<boolean> | undefined;
export function useHay() {
  const [v, setV] = useState(false);
  useEffect(() => { let vale = true; (hay ??= api<{ hay: boolean }>('/api/oficina').then((x) => x.hay, () => { hay = undefined; return false; })).then((x) => { if (vale) setV(x); }); return () => { vale = false; }; }, []);
  return v;
}
export const useOficina = () => { const encendida = useOpcion(CLAVE); return useHay() && encendida; };

/** Cuántos pasos esperan a la persona. Con la Oficina apagada no pregunta nada. */
export function usePendientes(encendida: boolean) {
  const [n, setN] = useState(0), vistos = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!encendida) { setN(0); vistos.current = null; return; }
    const pedir = () => api<Espera[]>('/api/oficina/esperan').then((xs) => {
      setN(xs.length);
      // Lo que ya esperaba al abrir Umbra no avisa; tampoco si la persona está mirando la página.
      if (vistos.current && leer(AVISOS) && permitidos() && !document.hasFocus()) for (const x of xs) if (!vistos.current.has(x.clave)) {
        const aviso = new Notification(`${x.nombre}: ${x.texto}`, { body: x.proyecto, tag: x.clave });
        aviso.onclick = () => { window.focus(); location.hash = x.enlace; aviso.close(); };
      }
      vistos.current = new Set(xs.map((x) => x.clave));
    }, () => { /* ya avisa la barra de caída */ });
    void pedir();
    const t = setInterval(() => void pedir(), 5000);
    const directo = (e: Event) => setN((e as CustomEvent<number>).detail);
    window.addEventListener('oficina-esperan', directo);
    return () => { clearInterval(t); window.removeEventListener('oficina-esperan', directo); };
  }, [encendida]);
  return n;
}

/** Las dos filas de Ajustes. */
export function AjustesOficina() {
  const hayOficina = useHay(), encendida = useOficina(), avisos = useOpcion(AVISOS), [nota, setNota] = useState('');
  const cambiarAvisos = async () => {
    setNota('');
    if (avisos) return guardar(AVISOS, false);
    if (!('Notification' in window)) return setNota('Este navegador no tiene avisos.');
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (!permitidos()) return setNota('El navegador tiene bloqueados los avisos de Umbra. Puedes permitirlos en el candado de la barra de direcciones.');
    guardar(AVISOS, true);
  };
  if (!hayOficina) return null;
  return <>
    <label className="fila-ajuste">Oficina (en pruebas)<input type="checkbox" checked={encendida} onChange={() => guardar(CLAVE, !encendida)} /></label>
    {encendida && <label className="fila-ajuste">Avisar cuando un vídeo te espere<input type="checkbox" checked={avisos && permitidos()} onChange={() => void cambiarAvisos()} /></label>}
    <div className="fila-ajuste"><span>Limpieza de Umbra (Dora)</span><a className="boton secundario" href="#/dora">Abrir</a></div>
    {nota && <p className="aviso" role="status">{nota}</p>}
  </>;
}

const Pantalla = lazy(() => import('./Oficina').then((m) => ({ default: m.Oficina })));
/** Si la oficina falla, se queda en su sección: el resto de Umbra sigue igual. */
class Freno extends Component<{ children: ReactNode }, { roto: boolean }> {
  state = { roto: false };
  static getDerivedStateFromError() { return { roto: true }; }
  render() { return this.state.roto ? <section><h1>Oficina</h1><p>No se ha podido abrir la oficina. Tus vídeos siguen su curso.</p><button onClick={() => location.reload()}>Volver a cargar</button></section> : this.props.children; }
}
export function PaginaOficina() {
  const hayOficina = useHay(), encendida = useOficina();
  if (!hayOficina) return null;
  if (!encendida) return <section><h1>Oficina</h1><p>La Oficina está apagada. Puedes encenderla en <a href="#/ajustes">Ajustes</a>.</p></section>;
  return <Freno><Suspense fallback={<section><h1>Oficina</h1><p className="suave">Preparando la oficina…</p></section>}><Pantalla /></Suspense></Freno>;
}
