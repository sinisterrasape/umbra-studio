// Qué personajes de Casting salen en un vídeo, con qué papel y si se adaptan al estilo.
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { PersonajeVideo } from '../tipos';
import { Retrato, type Personaje } from './Retrato';
import './casting.css';

const PAPELES: [PersonajeVideo['papel'], string][] = [['auto', 'Lo decide tu IA'], ['protagonista', 'Protagonista'], ['presentador', 'Presenta el vídeo'], ['puntual', 'Apariciones puntuales']];
export function ElegirPersonajes({ valor, onChange, tipo }: { valor: PersonajeVideo[]; onChange: (x: PersonajeVideo[] | undefined) => void; tipo: 'figura' | 'texto' }) {
  const [xs, setXs] = useState<Personaje[] | null>(null);
  useEffect(() => { api<Personaje[]>('/api/casting').then(setXs, () => setXs([])); }, []);
  const poner = (l: PersonajeVideo[]) => onChange(l.length ? l : undefined), cambiar = (id: string, x: Partial<PersonajeVideo>) => poner(valor.map((v) => (v.id === id ? { ...v, ...x } : v)));
  if (!xs) return <p className="suave">Cargando tus personajes…</p>;
  const perdidos = valor.filter((v) => !xs.some((x) => x.id === v.id));
  if (!xs.length && !perdidos.length) return <p className="suave">Todavía no tienes ninguno. <a href="#/casting/nuevo">Crea tu primer personaje</a> y podrás usarlo en cualquier estilo.</p>;
  return <>
    <p className="suave">Umbra los dibuja con el trazo de este estilo y respeta su cuerpo, su pelo, su ropa, sus colores y lo que llevan. Si no eliges ninguno, el vídeo se hace como siempre.</p>
    <div className="c-elegir">{xs.map((p) => { const si = valor.some((v) => v.id === p.id); return (
      <button type="button" key={p.id} aria-pressed={si} onClick={() => poner(si ? valor.filter((v) => v.id !== p.id) : [...valor, { id: p.id, nombre: p.nombre, papel: 'auto', modo: 'adaptar' }])}><Retrato f={p} p={p} busto /><span>{p.nombre}</span></button>
    ); })}</div>
    {valor.map((v) => { const p = xs.find((x) => x.id === v.id); return (
      <div className="c-papel" key={v.id}><b>{p?.nombre ?? v.nombre}</b>
        {p ? <><label>Papel<select value={v.papel} onChange={(e) => cambiar(v.id, { papel: e.target.value as PersonajeVideo['papel'] })}>{PAPELES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          {tipo === 'figura' && !!p.poses.length && <label>Aspecto<select value={v.modo} onChange={(e) => cambiar(v.id, { modo: e.target.value as PersonajeVideo['modo'] })}><option value="adaptar">Dibujado por el estilo y animado</option><option value="tal-cual">Mis imágenes, tal cual</option></select></label>}</>
          : <><span className="suave">Ya no está en Casting.</span><button type="button" className="secundario" onClick={() => poner(valor.filter((x) => x.id !== v.id))}>Quitar</button></>}
      </div>
    ); })}
    {valor.filter((v) => v.papel !== 'puntual').length >= 4 && <p className="aviso">Con cuatro o más personajes principales cuesta seguir la historia y se gasta más IA. Lo normal son dos o tres.</p>}
  </>;
}
