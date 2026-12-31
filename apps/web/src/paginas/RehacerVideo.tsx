// Un vídeo desmontado parte a parte, para cambiar lo que haga falta y hacer una versión propia.
import { useCallback, useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { enlace, Marcha, useSeguir, type Estado } from '../componentes/ComunTendencias';
import { QuienAnaliza, type EstadoGemini } from '../componentes/QuienAnaliza';
import { usarReferencia } from '../componentes/Referencia';
import { EN_PC } from '../lugar';
import { sonar } from '../sonido';
import type { Estudio } from './EstudioCanal';
import { Fallo } from '../componentes/Fallo';

interface Parte { inicio: string; nombre: string; cuenta: string; seve: string; suena?: string; engancha: string }
interface Desmontaje { id: string; titulo: string; canal: string | null; segundos: number; conTexto: boolean; por?: string; estado: Estado; paso: string | null; avance: number; avisos: string[]; creado: string; resumen: string; promesa: string; porque: string; narracion: string; visual: string; sonido: string; partes: Parte[] }
interface Version { titulo: string; cambios: string; narracion: string; visual: string; sonido: string; partes: Parte[] }
const TOPE = 20000;
const nueva = (d: Desmontaje): Version => ({ titulo: '', cambios: '', narracion: d.narracion, visual: d.visual, sonido: d.sonido, partes: d.partes });
const minutos = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** El plan que recibe el estilo: lo que se mantiene de la referencia y, por delante, lo que cambia la persona. */
function plan(d: Desmontaje, v: Version) {
  return [
    v.titulo.trim() && `TÍTULO: ${v.titulo.trim()}`,
    `Versión propia a partir de un vídeo de referencia: ${enlace(d.id)}. Sigue su estructura, su ritmo y sus recursos, con texto, imágenes y voz nuevos; no copies sus frases. Comprueba los datos antes de usarlos.`,
    v.cambios.trim() && `CAMBIOS QUE QUIERO (mandan sobre todo lo demás):\n${v.cambios.trim()}`,
    `DURACIÓN DE LA REFERENCIA: ${minutos(d.segundos)}`,
    d.promesa && `PROMESA Y CÓMO SE CUMPLE: ${d.promesa}`,
    v.narracion.trim() && `NARRACIÓN: ${v.narracion.trim()}`, v.visual.trim() && `ASPECTO: ${v.visual.trim()}`, v.sonido.trim() && `SONIDO: ${v.sonido.trim()}`,
    'PARTES, EN ORDEN:',
    ...v.partes.map((p, i) => [`${i + 1}. ${p.nombre || 'Parte'}${p.inicio && ` (en la referencia, minuto ${p.inicio})`}`, p.cuenta.trim() && `   Cuenta: ${p.cuenta.trim()}`, p.seve.trim() && `   Se ve: ${p.seve.trim()}`, p.suena?.trim() && `   Suena: ${p.suena.trim()}`, p.engancha && `   Engancha con: ${p.engancha}`].filter(Boolean).join('\n')),
  ].filter(Boolean).join('\n\n');
}

export function RehacerVideo({ id, canal, idea }: { id: string; canal?: string; idea?: string }) {
  const clave = `umbra-version-${id}${idea ? `-${canal}-${idea}` : ''}`;
  const [d, setD] = useState<Desmontaje | null>(null);
  const [v, setV] = useState<Version | null>(null);
  const [propuesta, setPropuesta] = useState<{ titulo: string; cambios: string } | null>(null);
  const [aparte, setAparte] = useState<{ segundos: number | null; gemini: EstadoGemini } | null>(null);
  const [otraVez, setOtraVez] = useState(false);
  const [error, setError] = useState('');
  const fallo = (e: unknown) => { setError(e instanceof Error ? e.message : String(e)); sonar('error'); };
  const pedir = useCallback(() => api<{ desmontaje: Desmontaje | null; segundos: number | null; gemini: EstadoGemini }>(`/api/tendencias/videos/${id}`).then((x) => { setD(x.desmontaje); setAparte({ segundos: x.desmontaje?.segundos || x.segundos, gemini: x.gemini }); }), [id]);
  useEffect(() => {
    void pedir().catch(fallo);
    // La idea del estudio llega escrita como cambios sobre el vídeo en el que se apoya.
    if (canal && idea) void api<{ estudio: Estudio | null }>(`/api/tendencias/estudios/${canal}`).then(({ estudio: e }) => {
      const x = e?.ideas[Number(idea) - 1];
      if (x && e) setPropuesta({ titulo: x.titulo, cambios: [`Idioma del vídeo: ${new Intl.DisplayNames('es', { type: 'language' }).of(e.idioma)}. No es el mismo vídeo: usa su forma para contar esta otra idea.`, `Enfoque: ${x.enfoque}`, `Los primeros 15 segundos: ${x.gancho}`, x.puntos.length && `Puntos que debe tratar:\n${x.puntos.map((p) => `- ${p}`).join('\n')}`].filter(Boolean).join('\n') });
    }).catch(fallo);
  }, [id]);
  const lista = !!d && d.partes.length > 0 && d.estado === 'lista';
  useEffect(() => {
    if (!lista || (canal && idea && !propuesta && !error)) return;
    let antes: { de: string; v: Version } | null = null;
    try { antes = JSON.parse(localStorage.getItem(clave) ?? 'null'); } catch { /* se empieza de nuevo */ }
    setV(antes?.de === d.creado + (propuesta?.titulo ?? '') ? antes.v : { ...nueva(d), ...propuesta });
  }, [lista, d?.creado, propuesta, error]);
  useSeguir(d?.estado === 'en_curso', pedir, id);
  const cambiar = (x: Partial<Version>) => { const n = { ...v!, ...x }; setV(n); localStorage.setItem(clave, JSON.stringify({ de: d!.creado + (propuesta?.titulo ?? ''), v: n })); };
  const parte = (i: number, x: Partial<Parte>) => cambiar({ partes: v!.partes.map((p, k) => (k === i ? { ...p, ...x } : p)) });
  const analizar = async (ia: string) => {
    setError('');
    if (lista && !confirm('¿Analizar otra vez este vídeo? Se pierden los cambios que hayas escrito.')) return;
    try { await postJson(`/api/tendencias/videos/${id}`, { ia }); setOtraVez(false); await pedir(); } catch (e) { fallo(e); }
  };
  const texto = d && v ? plan(d, v) : '';

  return (
    <section className="estrecho rehacer">
      <p><a href={canal ? `#/tendencias/canal/${canal}` : '#/tendencias'}>← {canal ? 'Volver al estudio' : 'Tendencias'}</a></p>
      <h1>{propuesta?.titulo ?? 'Rehacer este vídeo'}</h1>
      <div className="panel referencia-video">
        <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" referrerPolicy="no-referrer" />
        <p><b>Vídeo de referencia:</b> <a href={enlace(id)} target="_blank" rel="noreferrer">{d?.titulo || 'Ver en YouTube'}</a>{d?.canal && <><br /><span className="suave">{d.canal}{d.segundos > 0 && ` · ${minutos(d.segundos)}`}</span></>}</p>
      </div>
      {error && <Fallo texto={error} />}
      {!aparte && !error && <p className="suave">{EN_PC ? 'Cargando…' : 'Preguntando a tu ordenador…'}</p>}
      {d && <Marcha t={d} cancelada="Análisis cancelado." />}

      {aparte && (!lista || otraVez) && d?.estado !== 'en_curso' && <div className="panel">
        <h2>Analizarlo parte a parte</h2>
        <p className="suave">La IA que elijas te enseña qué pasa en cada momento y por qué engancha. Después cambias lo que quieras y lo haces a tu manera.</p>
        <QuienAnaliza gemini={aparte.gemini} segundos={aparte.segundos} texto="Analizar vídeo" onAnalizar={(ia) => void analizar(ia)} onCambio={pedir}>
          {otraVez && <button className="secundario" onClick={() => setOtraVez(false)}>Cancelar</button>}
          <button className="enlace" onClick={() => usarReferencia({ link: enlace(id), titulo: d?.titulo || 'Vídeo de YouTube' })}>Usar solo el enlace, sin analizar</button></QuienAnaliza>
      </div>}

      {lista && v && <>
        <div className="panel"><h2>Cómo es</h2>{d.por && <p className="suave">Analizado por {d.por}.</p>}<p>{d.resumen}</p>{d.promesa && <p><b>Promesa:</b> {d.promesa}</p>}{d.porque && <p><b>Por qué funciona:</b> {d.porque}</p>}</div>
        <div className="panel">
          <h2>Tu versión</h2>
          <label htmlFor="titulo-v">Título (opcional)</label>
          <input id="titulo-v" value={v.titulo} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} />
          <label htmlFor="cambios">Qué quieres cambiar o agregar</label>
          <textarea id="cambios" rows={propuesta ? 9 : 5} maxLength={6000} value={v.cambios} placeholder={'Ej.: Que trate de tiburones en lugar de volcanes.\nMás humor y que dure 8 minutos.'} onChange={(e) => cambiar({ cambios: e.target.value })} />
          <p className="suave">Lo que escribas aquí manda sobre lo de abajo. También puedes retocar cada apartado.</p>
          <label htmlFor="narracion">Cómo se cuenta</label><textarea id="narracion" rows={3} value={v.narracion} onChange={(e) => cambiar({ narracion: e.target.value })} />
          <label htmlFor="visual">Cómo se ve</label><textarea id="visual" rows={3} value={v.visual} onChange={(e) => cambiar({ visual: e.target.value })} />
          <label htmlFor="sonido">Cómo suena</label><textarea id="sonido" rows={2} value={v.sonido} onChange={(e) => cambiar({ sonido: e.target.value })} />
        </div>
        <h2>Parte a parte</h2>
        {v.partes.map((p, i) => (
          <article className="panel parte" key={i}>
            <header><input aria-label={`Nombre de la parte ${i + 1}`} value={p.nombre} placeholder="Nombre de la parte" onChange={(e) => parte(i, { nombre: e.target.value })} />
              {p.inicio && <a className="suave" href={`${enlace(id)}&t=${p.inicio.split(':').reduce((a, x) => a * 60 + Number(x), 0)}s`} target="_blank" rel="noreferrer">{p.inicio}</a>}
              <button className="borrar" aria-label={`Quitar la parte ${i + 1}`} disabled={v.partes.length < 2} onClick={() => cambiar({ partes: v.partes.filter((_, k) => k !== i) })}>Quitar</button></header>
            <label htmlFor={`cuenta-${i}`}>Qué cuenta</label><textarea id={`cuenta-${i}`} rows={3} value={p.cuenta} onChange={(e) => parte(i, { cuenta: e.target.value })} />
            <label htmlFor={`seve-${i}`}>Qué se ve</label><textarea id={`seve-${i}`} rows={2} value={p.seve} onChange={(e) => parte(i, { seve: e.target.value })} />
            {p.suena !== undefined && p.suena !== '' && <><label htmlFor={`suena-${i}`}>Qué suena</label><textarea id={`suena-${i}`} rows={2} value={p.suena} onChange={(e) => parte(i, { suena: e.target.value })} /></>}
            {p.engancha && <p className="suave">Engancha con: {p.engancha}</p>}
          </article>
        ))}
        <div className="acciones">
          <button className="secundario" disabled={v.partes.length >= 24} onClick={() => cambiar({ partes: [...v.partes, { inicio: '', nombre: '', cuenta: '', seve: '', engancha: '' }] })}>Agregar una parte</button>
          <button className="secundario" onClick={() => { setOtraVez(true); scrollTo({ top: 0 }); }}>Analizar otra vez</button>
        </div>
        {texto.length > TOPE && <p className="error">El plan es demasiado largo ({texto.length.toLocaleString('es')} de {TOPE.toLocaleString('es')} letras): acorta alguna parte.</p>}
        <div className="acciones"><button disabled={texto.length > TOPE} onClick={() => usarReferencia({ link: enlace(id), titulo: v.titulo.trim() || d.titulo, plan: texto, propio: v.titulo.trim() })}>Elegir estilo y crear mi versión</button></div>
      </>}
    </section>
  );
}
