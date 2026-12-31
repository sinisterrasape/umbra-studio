// Publicar un vídeo terminado en YouTube, todo en una página. Los textos llegan escritos desde la entrega y se pueden cambiar.
import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { EN_PC, prepararImagen } from '../lugar';
import { CampoFecha, Cuando, faltaFecha, type Fecha } from '../componentes/Cuando';
import { primeraMiniatura } from '../componentes/Repartir';
import { NombreCanal, type Subida } from '../componentes/Subidas';
import { bonita, propuesta, recordarHora } from '../fechas';
import { siguiente } from '../huecos';
import { sonar } from '../sonido';
import type { Canal } from './Publisher';
import { Fallo } from '../componentes/Fallo';

interface Textos { titulo: string; descripcion: string; etiquetas: string[] }
export interface Material { segundos: number; vertical: boolean; miniaturas: string[]; idiomas: { codigo: string; nombre: string; textos: Textos | null; srt: boolean; audio: boolean; video: boolean }[] }
/** Un vídeo por idioma. canal: '' = sin elegir, 'no' = no se sube. cuando: null = a la vez que el original. */
interface Aparte { canal: string; cuando: number | null; titulo: string; descripcion: string }

const leerPuestos = () => api<{ publicaciones: Subida[] }>('/api/publisher/publicaciones').then((x) => x.publicaciones);
const lista = (s: string) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))];
const letras = (s: string) => [...s].length;
const largoEtiquetas = (xs: string[]) => xs.reduce((n, x) => n + letras(x) + (/\s/.test(x) ? 2 : 0), Math.max(0, xs.length - 1));
const duracion = (s: number) => { const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

const Cuenta = ({ n, max }: { n: number; max: number }) => <span className={`cuenta ${n > max ? 'error' : ''}`}>{n} / {max}</span>;
export function SiNo({ texto, ayuda, valor, onValor }: { texto: string; ayuda: string; valor: boolean | null; onValor: (v: boolean) => void }) {
  return (
    <div className="pregunta" role="group" aria-label={texto}>
      <span>{texto}</span>
      <button type="button" className="op" aria-pressed={valor === true} onClick={() => onValor(true)}>Sí</button>
      <button type="button" className="op" aria-pressed={valor === false} onClick={() => onValor(false)}>No</button>
      <span className="suave" style={{ flexBasis: '100%' }}>{ayuda}</span>
    </div>
  );
}

export function Publicar({ proyecto, formato, dia, canal: pedido }: { proyecto: string; formato: string; dia?: string; canal?: string }) {
  const base = `/api/publisher/material/${encodeURIComponent(proyecto)}/${formato}`;
  const [m, setM] = useState<Material | null>(null);
  const [canales, setCanales] = useState<Canal[]>([]);
  const [canal, setCanal] = useState('');
  const [puestos, setPuestos] = useState<Subida[] | null>(null);
  // «dia» puede traer la hora: es un hueco elegido en el calendario.
  const [elegida, setFecha] = useState<Fecha>(() => (dia && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(dia) ? { modo: 'fecha', cuando: new Date(dia).getTime() } : dia && /^\d{4}-\d\d-\d\d$/.test(dia) ? { modo: 'fecha', cuando: propuesta(dia) } : { modo: null, cuando: null }));
  const [porIdioma, setPorIdioma] = useState(false);
  const [aparte, setAparte] = useState<Record<string, Aparte>>({});
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [etiquetas, setEtiquetas] = useState('');
  const [mini, setMini] = useState('');
  const [version, setVersion] = useState(0);
  const [ninos, setNinos] = useState<boolean | null>(null);
  const [sintetico, setSintetico] = useState<boolean | null>(null);
  const [derechos, setDerechos] = useState(false);
  /** En el celular, los textos ya preparados están plegados. */
  const [detalles, setDetalles] = useState(EN_PC);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const archivo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    api<Material>(base).then((x) => {
      const t = x.idiomas[0].textos;
      setM(x); setTitulo(t?.titulo ?? ''); setDescripcion(t?.descripcion ?? ''); setEtiquetas(t?.etiquetas.join(', ') ?? ''); setMini(primeraMiniatura(x.miniaturas));
      if (!t?.titulo || letras(t.titulo) > 100 || letras(t.descripcion) > 5000 || largoEtiquetas(t.etiquetas) > 500) setDetalles(true);
      setAparte(Object.fromEntries(x.idiomas.slice(1).filter((i) => i.audio || i.video).map((i) => [i.codigo, { canal: '', cuando: null, titulo: i.textos?.titulo ?? '', descripcion: i.textos?.descripcion ?? '' }])));
    }, (e: Error) => setError(e.message));
    leerPuestos().then(setPuestos, () => {}); // sin la lista no se ofrecen huecos
    api<{ canales: Canal[] }>('/api/publisher/canales').then((d) => {
      const ok = d.canales.filter((c) => c.estado === 'conectado');
      setCanales(ok); if (ok.some((c) => c.id === pedido)) setCanal(pedido!); else if (ok.length === 1) setCanal(ok[0].id);
    }, () => {});
  }, [base, pedido]);

  if (!m) return <><p><a href="#/publisher">← Publisher</a></p><h1>Publicar en YouTube</h1>{error ? <Fallo texto={error} /> : <p className="suave">{EN_PC ? 'Preparando el vídeo…' : 'Preguntando a tu ordenador… Puede tardar unos segundos.'}</p>}</>;
  const mio = canales.find((c) => c.id === canal), hueco = puestos && siguiente(mio, formato, puestos);
  // Si el canal tiene horario y no se ha elegido otra cosa, va al siguiente hueco.
  const fecha: Fecha = elegida.hueco || !elegida.modo ? { modo: hueco ? 'fecha' : null, cuando: hueco, hueco: !!hueco } : elegida;
  const tags = lista(etiquetas), otros = m.idiomas.slice(1), short = m.vertical && m.segundos <= 180;
  const doblados = m.idiomas.slice(1).filter((i) => i.audio || i.video), suben = porIdioma ? doblados.filter((i) => aparte[i.codigo].canal && aparte[i.codigo].canal !== 'no') : [];
  const poner = (c: string, x: Partial<Aparte>) => setAparte({ ...aparte, [c]: { ...aparte[c], ...x } });
  const faltaAparte = () => {
    const sin = doblados.find((i) => !aparte[i.codigo].canal);
    if (sin) return `Elige el canal en ${sin.nombre.toLowerCase()}, o «No subir».`;
    if (!suben.length) return 'Elige al menos un idioma, o un solo vídeo.';
    for (const i of suben) {
      const x = aparte[i.codigo];
      if (!x.titulo.trim()) return `Escribe el título en ${i.nombre.toLowerCase()}.`;
      if (letras(x.titulo) > 100 || letras(x.descripcion) > 5000) return `Hay un texto demasiado largo en ${i.nombre.toLowerCase()}.`;
      if (fecha.modo === 'fecha' && x.cuando && faltaFecha({ modo: 'fecha', cuando: x.cuando })) return `Revisa la fecha en ${i.nombre.toLowerCase()}.`;
    }
    return '';
  };
  const falta = !canal ? 'Elige un canal.' : faltaFecha(fecha) ? faltaFecha(fecha) : !titulo.trim() ? 'Escribe un título.' : letras(titulo) > 100 || letras(descripcion) > 5000 || largoEtiquetas(tags) > 500 ? 'Hay un texto demasiado largo.'
    : porIdioma && faltaAparte() ? faltaAparte() : ninos === null || sintetico === null ? 'Responde a las dos preguntas.' : !derechos ? 'Confirma que tienes los derechos.' : '';

  const subirMini = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try {
      await api(`${base}/miniatura`, { method: 'PUT', body: await prepararImagen(f) });
      setM({ ...m, miniaturas: [...m.miniaturas.filter((x) => x !== 'propia'), 'propia'] }); setMini('propia'); setVersion(Date.now()); sonar('ok');
    } catch (e) { setError((e as Error).message); sonar('error'); }
    if (archivo.current) archivo.current.value = '';
  };
  const publicar = async () => {
    setOcupado(true); setError('');
    try {
      if (fecha.hueco) { // pudo ocuparse mientras se escribía, aquí o en otro aparato
        const ya = await leerPuestos(), ahora = siguiente(mio, formato, ya);
        if (ahora !== fecha.cuando) { setPuestos(ya); throw new Error(ahora ? `Ese hueco ya no está libre. El siguiente es ${bonita(ahora)}: revisa la fecha y vuelve a pulsar.` : 'Ya no quedan huecos libres. Elige una fecha.'); }
      }
      await postJson('/api/publisher/publicaciones', { proyecto, formato, canal, titulo, descripcion, etiquetas: tags, miniatura: mini || null, ninos, sintetico, derechos, modo: fecha.modo, cuando: fecha.cuando,
        doblajes: suben.map((i) => ({ idioma: i.codigo, ...aparte[i.codigo] })) });
      if (fecha.modo === 'fecha' && !fecha.hueco) recordarHora(fecha.cuando!);
      sonar('ok'); location.hash = dia ? '#/publisher/calendario' : '#/publisher'; window.scrollTo(0, 0);
    } catch (e) { setError((e as Error).message); setOcupado(false); sonar('error'); }
  };
  return (
    <>
      <p><a href="#/publisher">← Publisher</a></p>
      <h1>Publicar en YouTube</h1>
      <div className="publicar">
        <div>
          {EN_PC ? <video controls preload="metadata" src={`${base}/video`} /> : mini && <img className="grande" src={`${base}/miniatura/${mini}?v=${version}`} alt="Miniatura elegida" />}
          {!detalles && <p><b>{titulo}</b></p>}
          <p className="suave">{short ? 'Short' : 'Vídeo largo'} · {m.vertical ? '9:16' : '16:9'} · {duracion(m.segundos)}</p>
          {formato === 'short' && !short && <p className="aviso">Dura más de 3 minutos: YouTube lo tratará como un vídeo normal, no como un Short.</p>}
          {detalles && <><label>Miniatura</label>
          <div className={`minis ${m.vertical ? 'altas' : ''}`}>
            {m.miniaturas.map((x, i) => (
              <button key={x} type="button" className={`mini ${mini === x ? 'sel' : ''}`} aria-pressed={mini === x} aria-label={x === 'propia' ? 'Mi imagen' : `Miniatura ${i + 1}`} onClick={() => setMini(x)}>
                <img src={`${base}/miniatura/${x}?v=${version}`} alt="" />
              </button>
            ))}
            <button type="button" className="mini zona" onClick={() => archivo.current?.click()}>＋ La mía</button>
          </div></>}
          <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void subirMini(e.target.files?.[0])} />
        </div>
        <div>
          <label style={{ marginTop: 0 }}>Canal</label>
          {canales.length ? (
            <div className="ops">{canales.map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}</div>
          ) : <p><a href="#/publisher/canales">Conecta un canal</a> para poder publicar.</p>}
          <label>Cuándo se publica</label>
          <Cuando valor={fecha} onValor={setFecha} hueco={hueco} />
          {!detalles && <p className="suave">Título, descripción, subtítulos y miniatura, ya preparados. <button type="button" className="enlace" onClick={() => setDetalles(true)}>Cambiar</button></p>}
          {detalles && <><label htmlFor="p-titulo">Título <Cuenta n={letras(titulo)} max={100} /></label>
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
                    {[n === 0 || !!i.textos, i.srt].map((si, k) => <td key={k} className={si ? 'pc-on' : 'suave'}>{si ? suben.includes(i) ? '✔ En su propio vídeo' : '✔ Se sube solo' : 'No tiene'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {otros.some((i) => i.textos) && <p className="suave">Si cambias el título o la descripción, las traducciones no cambian.</p>}</>}
          {doblados.length > 0 && (
            <>
              <h3>Audios en otros idiomas</h3>
              <div className="ops" role="group" aria-label="Audios en otros idiomas">
                <button type="button" className="op" aria-pressed={!porIdioma} onClick={() => setPorIdioma(false)}>Un solo vídeo</button>
                <button type="button" className="op" aria-pressed={porIdioma} onClick={() => setPorIdioma(true)}>Un vídeo por idioma</button>
              </div>
              {!porIdioma ? <p className="suave">{doblados.some((i) => i.audio) ? 'Umbra sube el vídeo y después te ayuda a añadir cada audio en YouTube, que solo deja hacerlo a mano.' : 'Solo se sube el vídeo original, con sus textos traducidos.'}</p> : (
                <>
                  <p className="suave">Umbra une el vídeo con cada audio y lo sube entero, sin que hagas nada más. La imagen es la misma: las letras que lleve seguirán en {m.idiomas[0].nombre.toLowerCase()}.</p>
                  {doblados.map((i) => {
                    const x = aparte[i.codigo];
                    return (
                      <div key={i.codigo} className="aparte">
                        <b>{i.nombre}</b>
                        <select aria-label={`Canal en ${i.nombre.toLowerCase()}`} value={x.canal} onChange={(e) => poner(i.codigo, { canal: e.target.value })}>
                          <option value="">Elegir canal</option>{canales.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}<option value="no">No subir</option>
                        </select>
                        {suben.includes(i) && fecha.modo === 'fecha' && <CampoFecha nombre={`Día y hora en ${i.nombre.toLowerCase()}`} valor={x.cuando ?? fecha.cuando} onValor={(cuando) => poner(i.codigo, { cuando })} />}
                        {suben.includes(i) && (
                          <details open={!x.titulo || undefined}>
                            <summary>Título y descripción</summary>
                            <label htmlFor={`t-${i.codigo}`}>Título <Cuenta n={letras(x.titulo)} max={100} /></label>
                            <input id={`t-${i.codigo}`} value={x.titulo} onChange={(e) => poner(i.codigo, { titulo: e.target.value })} />
                            <label htmlFor={`d-${i.codigo}`}>Descripción <Cuenta n={letras(x.descripcion)} max={5000} /></label>
                            <textarea id={`d-${i.codigo}`} rows={5} value={x.descripcion} onChange={(e) => poner(i.codigo, { descripcion: e.target.value })} />
                          </details>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </>
          )}
          <SiNo texto="¿Es contenido para niños?" ayuda="Lo exige YouTube. «Sí» desactiva comentarios y otras funciones." valor={ninos} onValor={setNinos} />
          <SiNo texto="¿Parece real sin serlo (hecho o cambiado con IA)?" ayuda="Por ejemplo, una persona o un hecho realista que no existió. Un dibujo o una animación claramente irreal no cuenta." valor={sintetico} onValor={setSintetico} />
          <label className="permiso"><input type="checkbox" checked={derechos} onChange={(e) => setDerechos(e.target.checked)} />Tengo los derechos para publicar este vídeo en este canal</label>
          {error && <Fallo texto={error} />}
          <div className="acciones"><button disabled={!!falta || ocupado} onClick={() => void publicar()}>{ocupado ? EN_PC ? 'Preparando…' : 'Enviando a tu ordenador…' : fecha.modo === 'fecha' ? `Programar${suben.length ? ` ${suben.length + 1} vídeos` : ''}` : fecha.modo === 'pronto' ? 'Publicar' : 'Subir a YouTube'}</button>{falta && <span className="suave">{falta}</span>}</div>
        </div>
      </div>
    </>
  );
}
