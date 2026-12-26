// Publicar un vídeo terminado en YouTube, todo en una página. Los textos llegan escritos desde la entrega y se pueden cambiar.
import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { NombreCanal } from '../componentes/PorPublicar';
import { sonar } from '../sonido';
import type { Canal } from './Publisher';

interface Textos { titulo: string; descripcion: string; etiquetas: string[] }
interface Material { segundos: number; vertical: boolean; doblajes: boolean; miniaturas: string[]; idiomas: { codigo: string; nombre: string; textos: Textos | null; srt: boolean }[] }

const lista = (s: string) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))];
const letras = (s: string) => [...s].length;
const largoEtiquetas = (xs: string[]) => xs.reduce((n, x) => n + letras(x) + (/\s/.test(x) ? 2 : 0), Math.max(0, xs.length - 1));
const duracion = (s: number) => { const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

const Cuenta = ({ n, max }: { n: number; max: number }) => <span className={`cuenta ${n > max ? 'error' : ''}`}>{n} / {max}</span>;
function SiNo({ texto, ayuda, valor, onValor }: { texto: string; ayuda: string; valor: boolean | null; onValor: (v: boolean) => void }) {
  return (
    <div className="pregunta" role="group" aria-label={texto}>
      <span>{texto}</span>
      <button type="button" className="op" aria-pressed={valor === true} onClick={() => onValor(true)}>Sí</button>
      <button type="button" className="op" aria-pressed={valor === false} onClick={() => onValor(false)}>No</button>
      <span className="suave" style={{ flexBasis: '100%' }}>{ayuda}</span>
    </div>
  );
}

export function Publicar({ proyecto, formato }: { proyecto: string; formato: string }) {
  const base = `/api/publisher/material/${encodeURIComponent(proyecto)}/${formato}`;
  const [m, setM] = useState<Material | null>(null);
  const [canales, setCanales] = useState<Canal[]>([]);
  const [canal, setCanal] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [etiquetas, setEtiquetas] = useState('');
  const [mini, setMini] = useState('');
  const [version, setVersion] = useState(0);
  const [ninos, setNinos] = useState<boolean | null>(null);
  const [sintetico, setSintetico] = useState<boolean | null>(null);
  const [derechos, setDerechos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const archivo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    api<Material>(base).then((x) => {
      const t = x.idiomas[0].textos;
      setM(x); setTitulo(t?.titulo ?? ''); setDescripcion(t?.descripcion ?? ''); setEtiquetas(t?.etiquetas.join(', ') ?? ''); setMini(x.miniaturas.includes('propia') ? 'propia' : x.miniaturas.includes('estilo') ? 'estilo' : x.miniaturas[0] ?? '');
    }, (e: Error) => setError(e.message));
    api<{ canales: Canal[] }>('/api/publisher/canales').then((d) => {
      const ok = d.canales.filter((c) => c.estado === 'conectado');
      setCanales(ok); if (ok.length === 1) setCanal(ok[0].id);
    }, () => {});
  }, [base]);

  if (!m) return <><p><a href="#/publisher">← Publisher</a></p><h1>Publicar en YouTube</h1>{error ? <p className="error" role="alert">{error}</p> : <p className="suave">Preparando el vídeo…</p>}</>;
  const tags = lista(etiquetas), otros = m.idiomas.slice(1), short = m.vertical && m.segundos <= 180;
  const falta = !canal ? 'Elige un canal.' : !titulo.trim() ? 'Escribe un título.' : letras(titulo) > 100 || letras(descripcion) > 5000 || largoEtiquetas(tags) > 500 ? 'Hay un texto demasiado largo.'
    : ninos === null || sintetico === null ? 'Responde a las dos preguntas.' : !derechos ? 'Confirma que tienes los derechos.' : '';

  const subirMini = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try {
      await api(`${base}/miniatura`, { method: 'PUT', body: f });
      setM({ ...m, miniaturas: [...m.miniaturas.filter((x) => x !== 'propia'), 'propia'] }); setMini('propia'); setVersion(Date.now()); sonar('ok');
    } catch (e) { setError((e as Error).message); sonar('error'); }
    if (archivo.current) archivo.current.value = '';
  };
  const publicar = async () => {
    setOcupado(true); setError('');
    try {
      await postJson('/api/publisher/publicaciones', { proyecto, formato, canal, titulo, descripcion, etiquetas: tags, miniatura: mini || null, ninos, sintetico, derechos });
      sonar('ok'); location.hash = '#/publisher';
    } catch (e) { setError((e as Error).message); setOcupado(false); sonar('error'); }
  };
  return (
    <>
      <p><a href="#/publisher">← Publisher</a></p>
      <h1>Publicar en YouTube</h1>
      <div className="publicar">
        <div>
          <video controls preload="metadata" src={`${base}/video`} />
          <p className="suave">{short ? 'Short' : 'Vídeo largo'} · {m.vertical ? '9:16' : '16:9'} · {duracion(m.segundos)}</p>
          {formato === 'short' && !short && <p className="aviso">Dura más de 3 minutos: YouTube lo tratará como un vídeo normal, no como un Short.</p>}
          <label>Miniatura</label>
          <div className={`minis ${m.vertical ? 'altas' : ''}`}>
            {m.miniaturas.map((x, i) => (
              <button key={x} type="button" className={`mini ${mini === x ? 'sel' : ''}`} aria-pressed={mini === x} aria-label={x === 'propia' ? 'Mi imagen' : `Miniatura ${i + 1}`} onClick={() => setMini(x)}>
                <img src={`${base}/miniatura/${x}?v=${version}`} alt="" />
              </button>
            ))}
            <button type="button" className="mini zona" onClick={() => archivo.current?.click()}>＋ La mía</button>
          </div>
          <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void subirMini(e.target.files?.[0])} />
        </div>
        <div>
          <label style={{ marginTop: 0 }}>Canal</label>
          {canales.length ? (
            <div className="ops">{canales.map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}</div>
          ) : <p><a href="#/publisher/canales">Conecta un canal</a> para poder publicar.</p>}
          <label htmlFor="p-titulo">Título <Cuenta n={letras(titulo)} max={100} /></label>
          <input id="p-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          <label htmlFor="p-desc">Descripción <Cuenta n={letras(descripcion)} max={5000} /></label>
          <textarea id="p-desc" rows={9} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          <label htmlFor="p-tags">Etiquetas, separadas por comas <Cuenta n={largoEtiquetas(tags)} max={500} /></label>
          <textarea id="p-tags" rows={3} value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} />
          <h3>Idiomas</h3>
          <div className="tabla-scroll">
            <table className="tabla">
              <thead><tr><th>Idioma</th><th>Título y descripción</th><th>Subtítulos</th></tr></thead>
              <tbody>
                {m.idiomas.map((i, n) => (
                  <tr key={i.codigo}>
                    <td>{i.nombre}{n === 0 && ' (original)'}</td>
                    {[n === 0 || !!i.textos, i.srt].map((si, k) => <td key={k} className={si ? 'pc-on' : 'suave'}>{si ? '✔ Se sube solo' : 'No tiene'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {otros.some((i) => i.textos) && <p className="suave">Si cambias el título o la descripción, las traducciones no cambian.</p>}
          {m.doblajes && <p className="aviso">Los audios doblados todavía no se publican desde aquí. Siguen en la entrega del vídeo.</p>}
          <SiNo texto="¿Es contenido para niños?" ayuda="Lo exige YouTube. «Sí» desactiva comentarios y otras funciones." valor={ninos} onValor={setNinos} />
          <SiNo texto="¿Parece real sin serlo (hecho o cambiado con IA)?" ayuda="Por ejemplo, una persona o un hecho realista que no existió. Un dibujo o una animación claramente irreal no cuenta." valor={sintetico} onValor={setSintetico} />
          <label className="permiso"><input type="checkbox" checked={derechos} onChange={(e) => setDerechos(e.target.checked)} />Tengo los derechos para publicar este vídeo en este canal</label>
          <p className="suave">Se sube en privado: solo lo ves tú hasta que lo publiques.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="acciones"><button disabled={!!falta || ocupado} onClick={() => void publicar()}>{ocupado ? 'Preparando…' : 'Subir a YouTube'}</button>{falta && <span className="suave">{falta}</span>}</div>
        </div>
      </div>
    </>
  );
}
