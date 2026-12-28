import { useCallback, useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { firmaSonido, type Edicion, type Formato, type Montaje } from './modelo';

interface Historia { ahora: Montaje; pasado: Montaje[]; futuro: Montaje[] }
type Cambio = (m: Montaje) => Montaje;

/** Lo que hay guardado, los cambios con su deshacer y el guardado solo. La mezcla se rehace cuando cambia algo de lo que se oye. */
export function useEdicion(id: string) {
  const ruta = `/api/proyectos/${encodeURIComponent(id)}/edicion`;
  const [d, setD] = useState<Edicion | null>(null), [error, setError] = useState(''), [guardando, setGuardando] = useState(false), [formato, setFormato] = useState<Formato>('horizontal');
  const [h, setH] = useState<Partial<Record<Formato, Historia>>>({});
  const vivo = useRef(h); vivo.current = h;
  const rev = useRef(0), guardado = useRef<Partial<Record<Formato, Montaje>>>({}), sonido = useRef<Partial<Record<Formato, string>>>({}), ultimo = useRef({ grupo: '', cuando: 0 }), enCurso = useRef<Promise<void>>(Promise.resolve());

  const cargar = useCallback(async () => {
    try {
      const x = await api<Edicion>(ruta);
      setD(x);
      // Lo que se está editando manda; solo se toma lo guardado si aquí no hay nada o si lo cambió Umbra (una frase con voz nueva).
      const sinGuardar = Object.entries(vivo.current).some(([f, y]) => y.ahora !== guardado.current[f as Formato]);
      if (!sinGuardar && (x.rev !== rev.current || x.formatos.some((f) => !vivo.current[f.formato] || vivo.current[f.formato]!.ahora.huella !== f.base.huella))) {
        rev.current = x.rev; const n: Partial<Record<Formato, Historia>> = {};
        for (const f of x.formatos) { n[f.formato] = { ahora: f.montaje, pasado: [], futuro: [] }; guardado.current[f.formato] = f.montaje; sonido.current[f.formato] ??= firmaSonido(f.montaje); }
        setH(n);
      }
      setFormato((f) => (x.formatos.length && !x.formatos.some((y) => y.formato === f) ? x.formatos[0].formato : f));
      return x;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return null; }
  }, [ruta]);

  useEffect(() => { void cargar(); }, [cargar]);
  // Mientras algo trabaja, se mira cada segundo; si no, solo cuando avisa el proyecto.
  const ocupado = !!d && (d.trabajando || !!d.tarea);
  useEffect(() => { if (!ocupado) return; const t = setInterval(() => void cargar(), 1000); return () => clearInterval(t); }, [ocupado, cargar]);
  useEffect(() => {
    const es = new EventSource(`/api/proyectos/${encodeURIComponent(id)}/eventos`), f = () => void cargar();
    es.addEventListener('evento', (e) => { if (['edicion', 'fase'].includes((JSON.parse((e as MessageEvent).data) as { tipo: string }).tipo)) f(); });
    window.addEventListener('plataforma-reconectada', f);
    return () => { es.close(); window.removeEventListener('plataforma-reconectada', f); };
  }, [id, cargar]);

  /** «grupo»: los cambios seguidos del mismo gesto (arrastrar, escribir) se deshacen juntos. */
  const cambiar = useCallback((c: Cambio, grupo = '') => setH((x) => {
    const y = x[formato]; if (!y) return x;
    const n = c(y.ahora); if (n === y.ahora) return x;
    const t = Date.now(), junto = !!grupo && grupo === ultimo.current.grupo && t - ultimo.current.cuando < 1200; ultimo.current = { grupo, cuando: t };
    return { ...x, [formato]: { ahora: n, pasado: junto ? y.pasado : [...y.pasado.slice(-99), y.ahora], futuro: [] } };
  }), [formato]);
  const deshacer = useCallback(() => { ultimo.current.grupo = ''; setH((x) => { const y = x[formato]; return y?.pasado.length ? { ...x, [formato]: { ahora: y.pasado.at(-1)!, pasado: y.pasado.slice(0, -1), futuro: [y.ahora, ...y.futuro] } } : x; }); }, [formato]);
  const rehacer = useCallback(() => { ultimo.current.grupo = ''; setH((x) => { const y = x[formato]; return y?.futuro.length ? { ...x, [formato]: { ahora: y.futuro[0], pasado: [...y.pasado, y.ahora], futuro: y.futuro.slice(1) } } : x; }); }, [formato]);

  /** Guarda lo pendiente. Uno detrás de otro, para que cada uno lleve su número de revisión. */
  const guardar = useCallback(() => (enCurso.current = enCurso.current.then(async () => {
    for (const [f, y] of Object.entries(vivo.current) as [Formato, Historia][]) {
      if (y.ahora === guardado.current[f]) continue;
      setGuardando(true);
      try {
        const m = y.ahora; rev.current = (await api<{ rev: number }>(ruta, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rev: rev.current, formato: f, montaje: m }) })).rev;
        guardado.current[f] = m; setError('');
      } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
      setGuardando(false);
    }
  })), [ruta]);
  useEffect(() => { const t = setTimeout(() => void guardar(), 450); return () => clearTimeout(t); }, [h, guardar]);

  const pedir = useCallback(async <T = unknown,>(que: string, cuerpo: unknown = {}): Promise<T | null> => {
    setError('');
    try { const r = await postJson<T>(`${ruta}/${que}`, cuerpo); await cargar(); return r; } catch (e) { setError(e instanceof Error ? e.message : String(e)); await cargar(); return null; }
  }, [ruta, cargar]);

  // Sonido al día: en cuanto está guardado y nadie trabaja, se mezcla otra vez.
  const ahora = h[formato]?.ahora, firma = ahora ? firmaSonido(ahora) : '';
  const sonidoViejo = !!ahora && sonido.current[formato] !== firma;
  useEffect(() => {
    if (!sonidoViejo || ocupado || d?.situacion !== 'listo') return;
    const t = setTimeout(async () => { await guardar(); if (guardado.current[formato] !== vivo.current[formato]?.ahora) return; sonido.current[formato] = firma; await pedir('montar', { formato, soloSonido: true }); }, 700);
    return () => clearTimeout(t);
  }, [sonidoViejo, ocupado, firma, formato, guardar, pedir, d?.situacion]);

  /** Lleva lo editado al vídeo de prueba de la página del proyecto. */
  const terminar = useCallback(async () => {
    await guardar();
    let x = await cargar();
    for (let i = 0; i < 600 && x?.trabajando; i++) { await new Promise((r) => setTimeout(r, 500)); x = await cargar(); }
    for (const f of x?.formatos.filter((y) => y.porAplicar).map((y) => y.formato) ?? []) {
      if (!(await pedir('montar', { formato: f }))) return false;
      x = await cargar(); for (let i = 0; i < 1200 && x?.tarea; i++) { await new Promise((r) => setTimeout(r, 500)); x = await cargar(); }
      if (x?.fallo) return false;
      sonido.current[f] = firmaSonido(vivo.current[f]!.ahora);
    }
    return !!x;
  }, [guardar, pedir, cargar]);

  return { ruta, d, error, setError, guardando, formato, setFormato, montaje: ahora, cambiar, deshacer, rehacer, hayPasado: !!h[formato]?.pasado.length, hayFuturo: !!h[formato]?.futuro.length, ocupado, sonidoViejo, pedir, cargar, guardar, terminar };
}
export type Uso = ReturnType<typeof useEdicion>;
