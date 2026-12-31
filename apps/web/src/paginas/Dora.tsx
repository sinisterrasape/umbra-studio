// Dora, la limpieza de Umbra: qué ocupa cada cosa, qué propone quitar y su papelera de 7 días. Solo en el PC del dueño, como la Oficina.
import { useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { legible } from '../componentes/BorrarProyecto';
import { useHay } from '../oficina/encendida';

interface Estado {
  haciendo: { texto: string } | null; disco: { libre: number; total: number; poco: boolean } | null; ultima: string | null; medido: string | null; dias: number;
  avisos: { texto: string; enlace?: string }[];
  propuestas: { id: string; nombre: string; que: string; enlace?: string; bytes: number | null }[];
  papelera: { id: string; nombre: string; bytes: number; fecha: string }[];
  historial: { fecha: string; texto: string; bytes: number; sola: boolean }[];
  medidas: { nombre: string; grupo: 'videos' | 'programas' | 'datos'; bytes: number; enlace?: string }[];
}
const GRUPOS = { videos: 'Tus vídeos', programas: 'Programas que Umbra necesita', datos: 'Tus datos' } as const;
const fecha = (t: string) => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const suma = (xs: { bytes: number | null }[]) => xs.reduce((n, x) => n + (x.bytes ?? 0), 0);

export function Dora() {
  const hay = useHay(), [e, setE] = useState<Estado | null>(null), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [dicho, setDicho] = useState('');
  const trabaja = ocupado || !!e?.haciendo;
  useEffect(() => {
    if (!hay) return;
    const pedir = () => api<Estado>('/api/dora/estado').then(setE, (x: Error) => setError(x.message));
    void pedir();
    const t = setInterval(() => { if (!document.hidden) void pedir(); }, 5000);
    return () => clearInterval(t);
  }, [hay]);
  const hacer = async (que: string, id?: string, bien = '') => {
    setOcupado(true); setError(''); setDicho('');
    try { setE(await postJson<Estado>(`/api/dora/${que}`, { id })); setDicho(bien); } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  if (!hay) return null;
  if (!e) return <section><h1>Dora</h1>{error ? <p className="error" role="alert">{error}</p> : <p className="suave">Cargando…</p>}</section>;
  const quedan = (f: string) => { const d = Math.max(0, Math.ceil(e.dias - (Date.now() - Date.parse(f)) / 86_400_000)); return d ? `Se borra en ${d} ${d === 1 ? 'día' : 'días'}` : 'Se borra en la próxima limpieza'; };
  return (
    <section>
      <h1>Dora <small>Mantiene limpio Umbra</small></h1>
      <div className="panel">
        <h2>{trabaja ? 'Dora está trabajando…' : e.propuestas.length ? `Tiene ${e.propuestas.length === 1 ? 'una cosa' : `${e.propuestas.length} cosas`} que preguntarte` : 'Todo limpio'}</h2>
        {e.disco && <><meter className="dora-disco" min={0} max={e.disco.total} value={e.disco.total - e.disco.libre} aria-label="Disco ocupado" />
          <p className={e.disco.poco ? 'error' : 'suave'}>{legible(e.disco.libre)} libres de {legible(e.disco.total)}{e.medido && <>. Umbra ocupa {legible(suma(e.medidas) + suma(e.propuestas.filter((x) => !x.id.startsWith('piezas:'))) + suma(e.papelera))}, medido el {fecha(e.medido)}</>}.</p></>}
        <p className="suave">Una vez al día borra sola los restos temporales de Umbra que nadie toca desde hace {e.dias} días. Lo demás te lo pregunta. Nunca trabaja mientras se hace un vídeo ni gasta tu suscripción.</p>
        <button type="button" disabled={trabaja} onClick={() => void hacer('ronda', undefined, 'Limpieza terminada.')}>Limpiar y medir ahora</button>
        <div role="status">{dicho && <p>{dicho}</p>}</div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      {e.avisos.length > 0 && <div className="panel"><h2>Conviene mirar</h2><ul className="dora-lista">{e.avisos.map((a) => <li key={a.texto}><span>{a.texto}</span>{a.enlace && <a className="boton secundario" href={a.enlace}>Abrir</a>}</li>)}</ul></div>}

      {e.propuestas.length > 0 && <div className="panel"><h2>¿Lo quito?</h2>
        <p className="suave">Va a la papelera de Dora y puedes recuperarlo durante {e.dias} días. El sitio se libera cuando se borra de ahí.</p>
        <ul className="dora-lista">{e.propuestas.map((x) => <li key={x.id}>
          <span><b>{x.nombre}</b>{x.bytes !== null && <> · {legible(x.bytes)}</>}<small>{x.que}</small></span>
          <button type="button" className="secundario" disabled={trabaja} aria-label={`A la papelera: ${x.nombre}`} onClick={() => void hacer('quitar', x.id, 'Está en la papelera.')}>A la papelera</button>
        </li>)}</ul></div>}

      {e.papelera.length > 0 && <div className="panel"><h2>Papelera · {legible(suma(e.papelera))}</h2>
        <ul className="dora-lista">{e.papelera.map((x) => <li key={x.id}>
          <span><b>{x.nombre}</b> · {legible(x.bytes)}<small>{quedan(x.fecha)}</small></span>
          <button type="button" className="secundario" disabled={trabaja} aria-label={`Recuperar: ${x.nombre}`} onClick={() => void hacer('devolver', x.id, 'Ha vuelto a su sitio.')}>Recuperar</button>
        </li>)}</ul>
        <button type="button" className="peligro" disabled={trabaja} onClick={() => { if (confirm(`¿Borrar del todo lo que hay en la papelera (${legible(suma(e.papelera))})? No se puede deshacer.`)) void hacer('vaciar', undefined, 'Papelera vaciada.'); }}>Vaciar la papelera</button></div>}

      <div className="panel"><h2>Qué ocupa cada cosa</h2>
        {!e.medido ? <p className="suave">Todavía no lo ha medido. Pulsa «Limpiar y medir ahora».</p> : (Object.keys(GRUPOS) as (keyof typeof GRUPOS)[]).map((g) => {
          const xs = e.medidas.filter((m) => m.grupo === g && m.bytes > 0);
          return xs.length > 0 && <div key={g}><h3>{GRUPOS[g]} · {legible(suma(xs))}</h3><table className="tabla"><tbody>{xs.map((m, i) => <tr key={i}><td>{m.enlace ? <a href={m.enlace}>{m.nombre}</a> : m.nombre}</td><td className="dora-peso">{legible(m.bytes)}</td></tr>)}</tbody></table></div>;
        })}
      </div>

      {e.historial.length > 0 && <div className="panel"><h2>Lo que ha hecho</h2><ul className="dora-lista">{e.historial.map((h, i) => <li key={i}><span>{h.texto}{h.bytes > 0 && <> · {legible(h.bytes)}</>}<small>{fecha(h.fecha)} · {h.sola ? 'Sola' : 'Porque tú lo pediste'}</small></span></li>)}</ul></div>}
    </section>
  );
}

/** Antes de empezar un vídeo: si queda poco sitio, se dice. Sin Dora en este PC no sale nada. */
export function PocoSitio() {
  const hay = useHay(), [libre, setLibre] = useState<number | null>(null);
  useEffect(() => { if (hay) api<Estado>('/api/dora/estado').then((e) => setLibre(e.disco?.poco ? e.disco.libre : null), () => { /* sin aviso */ }); }, [hay]);
  return libre === null ? null : <div className="panel sesion" role="status"><h3>Queda poco sitio en el disco</h3><p>Hay {legible(libre)} libres y un vídeo puede necesitar más de 1 GB. <a href="#/dora">Ver qué se puede quitar</a></p></div>;
}
