// La IA escribe el libro: elegir el tono y la muestra, aprobarla, seguir con el resto y dar el visto bueno al final.
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import '../libro/libro.css';
import { Pagina } from '../libro/Pagina';
import type { Vista } from '../libro/usarLibro';
import type { EscrituraLibro, EstadoTypst, Indice, Tono } from '../tipos';
import { SelectorIA } from './ComunTendencias';
import { useIA } from './FichaProducto';
import { Fallo } from './Fallo';

const TONOS: [Tono, string, string][] = [
  ['cercano', 'Cercano', 'Umbra no trae una IA dentro: usa la tuya. Suena raro, pero es una ventaja, porque nadie más ve tu cuenta.'],
  ['profesional', 'Profesional', 'Umbra funciona con la cuenta de IA de cada usuario. La conexión se realiza una sola vez y es privada.'],
  ['directo', 'Directo', 'Abre Ajustes. Busca tu IA. Pulsa «Iniciar sesión» y entra con tu cuenta. Listo.'],
];
const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString('es')} ${n === 1 ? uno : varios}`;
export type PedirEscritura = (que: 'muestra' | 'seguir' | 'cambio' | 'terminar', cuerpo: object) => Promise<boolean>;

/** En qué punto está el libro. */
export function fase(e: EscrituraLibro): 'empezar' | 'escribiendo' | 'muestra' | 'resto' | 'revisar' | 'terminado' {
  if (e.tarea?.estado === 'en_curso') return 'escribiendo';
  const faltan = e.capitulos.some((c) => !c.escrito);
  if (!e.aprobada) return e.capitulos.some((c) => c.id === e.muestra && c.escrito) ? 'muestra' : faltan ? 'empezar' : 'revisar';
  return faltan ? 'resto' : e.terminado ? 'terminado' : 'revisar';
}

/** Los capítulos, con lo que lleva cada uno y, si se está decidiendo sobre la muestra, su página real. */
export function CapitulosEscritos({ ruta, editor, indice, e }: { ruta: string; editor: string; indice: Indice; e: EscrituraLibro }) {
  const f = fase(e), suya = e.capitulos.find((c) => c.id === e.muestra);
  return <>
    {f === 'muestra' && <Muestra key={suya?.palabras} ruta={ruta} capitulo={e.muestra} titulo={indice.capitulos.find((c) => c.id === e.muestra)?.titulo ?? ''} />}
    <div className="panel">
      <h2>Capítulos</h2>
      <ol className="capitulos escritos">
        {indice.capitulos.map((c, n) => {
          const s = e.capitulos.find((x) => x.id === c.id), ahora = f === 'escribiendo' && e.tarea!.capitulo === c.id;
          return <li key={c.id} aria-current={ahora || undefined}>
            <span className="n">{n + 1}</span>
            <div><b>{c.titulo}</b><small className="suave">{ahora ? 'Tu IA lo está escribiendo…' : s?.escrito ? `${plural(s.palabras, 'palabra', 'palabras')}${c.id === e.muestra ? ' · Muestra' : ''}` : 'Sin escribir'}</small>
              {!!s?.huecos && <small className="falta">{s.huecos === 1 ? 'Falta un dato que solo sabes tú: búscalo como [FALTA…]' : `Faltan ${s.huecos} datos que solo sabes tú: búscalos como [FALTA…]`}</small>}</div>
            {s?.escrito && <a className="boton secundario" href={`${editor}/${c.id}`} aria-label={`Leer «${c.titulo}»`}>Leer</a>}
          </li>;
        })}
      </ol>
      <Gasto g={e.gasto} />
    </div>
  </>;
}
export function Gasto({ g }: { g: EscrituraLibro['gasto'] }) {
  if (!g?.respuestas) return null;
  const m = Math.round(g.segundos / 60);
  return <p className="suave gasto">Gastado: {plural(g.respuestas, 'respuesta', 'respuestas')}{g.ias.length > 0 && ` de ${g.ias.join(' y ')}`}, {m < 1 ? `${g.segundos} segundos` : plural(m, 'minuto', 'minutos')}.{g.usd > 0 && ` Por la API costaría unos ${g.usd.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $; con tu suscripción no se cobra aparte, pero cuenta para su límite.`}</p>;
}
/** La muestra ya diseñada, con la plantilla elegida. */
function Muestra({ ruta, capitulo, titulo }: { ruta: string; capitulo: string; titulo: string }) {
  const [vista, setVista] = useState<Vista | null>(null), [typst, setTypst] = useState<EstadoTypst | null>(null), [fallo, setFallo] = useState('');
  const mirar = () => api<EstadoTypst>('/api/productos/typst').then(setTypst);
  useEffect(() => { mirar().catch((e: Error) => setFallo(e.message)); }, []);
  useEffect(() => { if (typst?.instalado) api<Vista>(`${ruta}/vista`).then(setVista, (e: Error) => setFallo(e.message)); }, [ruta, typst?.instalado]);
  return <section className="panel" aria-label="Capítulo de muestra">
    <h2>Muestra: {titulo}</h2>
    {typst ? <Pagina ruta={ruta} vista={vista} fallo={fallo} typst={typst} bloque={null} capitulo={capitulo} alDia onTypst={mirar} /> : fallo ? <Fallo texto={fallo} /> : <p>Cargando…</p>}
  </section>;
}

/** Lo que toca decidir ahora. */
export function DecidirEscritura({ editor, diseno, indice, e, ocupado, onPedir }: { editor: string; diseno: string; indice: Indice; e: EscrituraLibro; ocupado: boolean; onPedir: PedirEscritura }) {
  const [ia, setIa] = useIA(), f = fase(e), faltan = e.capitulos.filter((c) => !c.escrito).length, huecos = e.capitulos.reduce((n, c) => n + c.huecos, 0);
  const elegirIA = <SelectorIA texto="IA que escribe" valor={ia} onChange={setIa} />;
  if (f === 'escribiendo') return <div className="panel"><h2>Tu IA está escribiendo</h2><p>Puedes leer los capítulos según salen. Para cambiarlos, espera a que termine o cancela: lo escrito se queda.</p></div>;
  if (f === 'empezar') return <Empezar indice={indice} e={e} ocupado={ocupado} ia={ia} elegirIA={elegirIA} onPedir={onPedir} />;
  if (f === 'muestra') return <div className="panel">
    <h2>¿Te gusta la muestra?</h2>
    <p>Los demás capítulos seguirán su tono y su forma de explicar.</p>
    <a className="boton secundario ancho-entero" href={`${editor}/${e.muestra}`}>Leerla y retocarla</a>
    {elegirIA}
    <button type="button" className="ancho-entero" disabled={ocupado} onClick={() => void onPedir('seguir', { ia })}>{faltan ? `Aprobar y escribir ${faltan === 1 ? 'el que falta' : `los ${faltan} que faltan`}` : 'Aprobar la muestra'}</button>
    <Cambio indice={indice} e={e} solo={e.muestra} ocupado={ocupado} ia={ia} onPedir={onPedir} />
  </div>;
  if (f === 'resto') return <div className="panel">
    <h2>{faltan === 1 ? 'Falta un capítulo' : `Faltan ${faltan} capítulos`}</h2>
    <p>La IA escribe solo los que están vacíos, uno detrás de otro. Lo que ya tiene texto no se toca.</p>
    {elegirIA}
    <button type="button" className="ancho-entero" disabled={ocupado} onClick={() => void onPedir('seguir', { ia })}>Seguir escribiendo</button>
    <Cambio indice={indice} e={e} ocupado={ocupado} ia={ia} onPedir={onPedir} />
  </div>;
  return <div className="panel">
    <h2>{f === 'terminado' ? 'Libro aprobado' : 'Tu libro está escrito'}</h2>
    <p>{f === 'terminado' ? 'Queda guardado como versión. Puedes seguir retocándolo cuando quieras.' : 'Léelo entero antes de aprobarlo. La IA puede equivocarse: comprueba los datos y los pasos.'}</p>
    {huecos > 0 && <p className="aviso">{huecos === 1 ? 'Queda un dato por rellenar, marcado' : `Quedan ${huecos} datos por rellenar, marcados`} como [FALTA…]. Hasta entonces no se puede descargar.</p>}
    {f === 'revisar' && <button type="button" className="ancho-entero" disabled={ocupado} onClick={() => void onPedir('terminar', {})}>Aprobar el libro</button>}
    <a className={`boton ancho-entero ${f === 'revisar' ? 'secundario' : ''}`} href={diseno}>Diseño y descarga</a>
    <a className="boton secundario ancho-entero" href={editor}>Abrir el editor</a>
    {elegirIA}
    <Cambio indice={indice} e={e} ocupado={ocupado} ia={ia} onPedir={onPedir} />
  </div>;
}

function Empezar({ indice, e, ocupado, ia, elegirIA, onPedir }: { indice: Indice; e: EscrituraLibro; ocupado: boolean; ia: string; elegirIA: React.ReactNode; onPedir: PedirEscritura }) {
  const vacios = e.capitulos.filter((c) => !c.escrito).map((c) => c.id), segundo = e.capitulos[1]?.id;
  const [tono, setTono] = useState(e.tono), [nota, setNota] = useState(e.nota), [cual, setCual] = useState(e.muestra || (segundo && vacios.includes(segundo) ? segundo : vacios[0]));
  const enviar = (x: FormEvent) => { x.preventDefault(); void onPedir('muestra', { tono, nota, capitulo: cual, ia }); };
  return <form className="panel" onSubmit={enviar}>
    <h2>Que lo escriba tu IA</h2>
    <p>Primero escribe un capítulo de muestra. Cuando lo apruebes, escribe el resto.</p>
    <div className="elige" role="group" aria-label="Tono">
      {TONOS.map(([t, nombre, ejemplo]) => <button key={t} type="button" aria-pressed={tono === t} disabled={ocupado} onClick={() => setTono(t)}><b>{nombre}</b><small>«{ejemplo}»</small></button>)}
    </div>
    <label>Algo que deba tener en cuenta<textarea rows={3} value={nota} maxLength={1000} disabled={ocupado} placeholder="Opcional. Ejemplo: sin palabras en inglés" onChange={(x) => setNota(x.target.value)} /></label>
    <label>Capítulo de muestra<select value={cual} disabled={ocupado} onChange={(x) => setCual(x.target.value)}>{indice.capitulos.map((c, n) => <option key={c.id} value={c.id}>{n + 1}. {c.titulo}</option>)}</select></label>
    {!vacios.includes(cual) && <p className="aviso">Ese capítulo ya tiene texto. La IA lo escribirá de nuevo; el de ahora se guarda como versión.</p>}
    {elegirIA}
    <button className="ancho-entero" disabled={ocupado}>Escribir la muestra</button>
  </form>;
}

/** Pedir que se vuelva a escribir un capítulo. «solo»: ese y no otro. */
function Cambio({ indice, e, solo, ocupado, ia, onPedir }: { indice: Indice; e: EscrituraLibro; solo?: string; ocupado: boolean; ia: string; onPedir: PedirEscritura }) {
  const escritos = indice.capitulos.filter((c) => e.capitulos.some((x) => x.id === c.id && x.escrito));
  const [pide, setPide] = useState(''), [elegido, setElegido] = useState(''), cual = solo ?? (escritos.some((c) => c.id === elegido) ? elegido : escritos[0]?.id);
  if (!cual) return null;
  const enviar = async (x: FormEvent) => { x.preventDefault(); if (await onPedir('cambio', { capitulo: cual, pide, ia })) setPide(''); };
  return <form onSubmit={enviar} className="otro-cambio">
    {!solo && <label>Cambiar un capítulo entero<select value={cual} disabled={ocupado} onChange={(x) => setElegido(x.target.value)}>{escritos.map((c) => <option key={c.id} value={c.id}>{indice.capitulos.indexOf(c) + 1}. {c.titulo}</option>)}</select></label>}
    <label>{solo ? 'O pide cambios' : 'Qué quieres cambiar'}<textarea rows={3} value={pide} maxLength={2000} disabled={ocupado} placeholder="Más corto y con un ejemplo" onChange={(x) => setPide(x.target.value)} /></label>
    <button className="secundario ancho-entero" disabled={ocupado || !pide.trim()}>Pedir cambios</button>
  </form>;
}
