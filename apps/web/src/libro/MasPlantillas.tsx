// «Buscar más plantillas»: el catálogo libre de Typst, y lo que se puede hacer con las que ya son de la persona.
import { useEffect, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { Marcha, SelectorIA } from '../componentes/ComunTendencias';
import { Dialogo } from '../componentes/Dialogo';
import { useIA } from '../componentes/FichaProducto';
import type { CatalogoLibro, PlantillaLibro, PlantillaLibre } from '../tipos';

const RUTA = '/api/productos/plantillas';
const TIPOS = [['', 'Todas'], ['libro', 'Libros'], ['guia', 'Guías e informes']];
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** El buscador. Al elegir una, la IA empieza a adaptarla y se cierra. */
export function Buscador({ onEmpieza, onCerrar }: { onEmpieza: (c: CatalogoLibro) => void; onCerrar: () => void }) {
  const [todas, setTodas] = useState<PlantillaLibre[] | null>(null), [error, setError] = useState(''), [busca, setBusca] = useState(''), [tipo, setTipo] = useState('');
  const [pidiendo, setPidiendo] = useState(''), [ia, setIa] = useIA();
  const traer = () => { setError(''); api<PlantillaLibre[]>(`${RUTA}/catalogo`).then(setTodas, (e: Error) => setError(e.message)); };
  useEffect(traer, []);
  const lista = todas?.filter((p) => (!tipo || p.tipo === tipo) && sinTildes(`${p.nombre} ${p.texto} ${p.autores}`).includes(sinTildes(busca.trim())));
  const adaptar = async (paquete: string) => {
    setPidiendo(paquete); setError('');
    try { onEmpieza(await postJson<CatalogoLibro>(RUTA, { paquete, ia })); onCerrar(); } catch (e) { setError((e as Error).message); setPidiendo(''); }
  };
  return (
    <Dialogo titulo="Buscar más plantillas" ancho ocupado={!!pidiendo} onCerrar={onCerrar}>
      <p className="suave">Son gratis y su licencia permite vender el libro. Elige una y tu IA la adapta a Umbra: tarda alrededor de un minuto y gasta un poco de su uso.</p>
      <div className="busca-plantillas">
        <input type="search" value={busca} aria-label="Buscar por nombre o descripción" placeholder="Buscar (las descripciones están en inglés)" onChange={(e) => setBusca(e.target.value)} />
        <div className="segmentos" role="group" aria-label="Tipo">{TIPOS.map(([t, nombre]) => <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}>{nombre}</button>)}</div>
      </div>
      <SelectorIA texto="IA que la adapta" valor={ia} onChange={setIa} />
      {error && <div role="alert"><p className="error">{error}</p>{!todas && <button type="button" className="secundario" onClick={traer}>Reintentar</button>}</div>}
      {!todas && !error && <p>Buscando en el catálogo…</p>}
      {lista && <p className="suave cuantas" role="status">{lista.length === 0 ? 'Ninguna coincide. Prueba con otra palabra.' : lista.length === 1 ? '1 plantilla' : `${lista.length} plantillas`}</p>}
      {lista && <ul className="muestras libres">
        {lista.map((p) => <li key={p.paquete}>
          <img src={p.mini} alt="" loading="lazy" referrerPolicy="no-referrer" />
          <b>{p.nombre}</b><small>{p.texto}</small><small>{p.autores && `${p.autores} · `}{p.licencia} · <a href={`https://typst.app/universe/package/${p.paquete}`} target="_blank" rel="noreferrer">Ver más</a></small>
          <button type="button" className="secundario" disabled={!!pidiendo || p.puesta} aria-label={p.puesta ? `${p.nombre} ya la tienes` : `Adaptar ${p.nombre}`} onClick={() => void adaptar(p.paquete)}>{p.puesta ? 'Ya la tienes' : pidiendo === p.paquete ? 'Empezando…' : 'Adaptar'}</button>
        </li>)}
      </ul>}
      <div className="acciones al-pie"><button type="button" className="secundario" disabled={!!pidiendo} onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}

/** Cómo va lo que hace la IA con una plantilla, y cómo terminó. */
export function MarchaPlantilla({ c, enUso, onUsar, onCambio }: { c: CatalogoLibro; enUso: string; onUsar: (id: string) => void; onCambio: (c: CatalogoLibro) => void }) {
  const t = c.tarea;
  if (!t) return null;
  const olvidar = () => void api<CatalogoLibro>(`${RUTA}/tarea`, { method: 'DELETE' }).then(onCambio, () => {});
  const usable = t.estado === 'lista' && t.plantilla !== enUso && c.plantillas.some((p) => p.id === t.plantilla);
  return (
    <div className="marcha-plantilla">
      <Marcha t={t.estado === 'en_curso' ? { ...t, paso: `${t.nombre}: ${t.paso}` } : t.estado === 'error' ? { ...t, paso: `${t.nombre}: ${t.paso}` } : t} cancelada={t.pide ? `Cambio cancelado. «${t.nombre}» sigue igual.` : `Cancelado. «${t.nombre}» no se ha añadido.`} cancelar="/api/productos/cancelar" />
      {t.estado === 'lista' && <p role="status">{t.pide ? `«${t.nombre}» ya tiene el cambio. Si no te convence, pulsa «Deshacer el cambio».` : `«${t.nombre}» ya está entre tus plantillas.`}</p>}
      {t.estado !== 'en_curso' && <div className="acciones">{usable && <button type="button" onClick={() => { onUsar(t.plantilla); olvidar(); }}>Usarla en este libro</button>}<button type="button" className="secundario" onClick={olvidar}>Entendido</button></div>}
    </div>
  );
}

/** Lo que se puede hacer con una plantilla añadida: pedir un cambio, deshacerlo o quitarla. */
export function SuPlantilla({ p, libro, ocupado, onCambio, onQuitada }: { p: PlantillaLibro; libro: string; ocupado: boolean; onCambio: (c: CatalogoLibro) => void; onQuitada: (c: CatalogoLibro) => void }) {
  const [pide, setPide] = useState(''), [ia, setIa] = useIA(), [error, setError] = useState(''), [quitar, setQuitar] = useState(false), [yendo, setYendo] = useState(false);
  const hacer = async (que: () => Promise<CatalogoLibro>, luego: (c: CatalogoLibro) => void) => { setYendo(true); setError(''); try { luego(await que()); } catch (e) { setError((e as Error).message); } finally { setYendo(false); } };
  const quieto = ocupado || yendo, enviar = (e: FormEvent) => { e.preventDefault(); if (pide.trim()) void hacer(() => postJson<CatalogoLibro>(`${RUTA}/${p.id}/cambio`, { pide, ia }), (c) => { setPide(''); onCambio(c); }); };
  return (
    <form className="con-ia" onSubmit={enviar} aria-label={`Tu plantilla ${p.nombre}`}>
      <p><b>{p.nombre}</b> <small className="suave">De {p.de!.autores || p.de!.paquete}, con licencia {p.de!.licencia}{p.por && `. Adaptada por ${p.por}`}.</small></p>
      <div className="pide">
        <input value={pide} maxLength={1000} disabled={quieto} aria-label="Pedir un cambio en esta plantilla" placeholder="Pide un cambio: títulos más pequeños…" onChange={(e) => setPide(e.target.value)} />
        <button disabled={quieto || !pide.trim()}>Pedir</button>
      </div>
      <SelectorIA texto="IA que la cambia" valor={ia} onChange={setIa} />
      <p className="suave">El cambio se verá en todos los libros que usen esta plantilla.</p>
      {error && !quitar && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        {p.antes && <button type="button" className="secundario" disabled={quieto} onClick={() => void hacer(() => postJson<CatalogoLibro>(`${RUTA}/${p.id}/volver`, {}), onCambio)}>{p.deshecho ? 'Rehacer el cambio' : 'Deshacer el cambio'}</button>}
        <button type="button" className="secundario" disabled={quieto} onClick={() => { setError(''); setQuitar(true); }}>Quitar</button>
      </div>
      {quitar && <Dialogo titulo={`¿Quitar «${p.nombre}»?`} peligro ocupado={yendo} onCerrar={() => setQuitar(false)}>
        <p>Este libro pasará a la primera plantilla de Umbra. Para recuperar «{p.nombre}», tu IA tendrá que adaptarla otra vez, sin los cambios que le hayas pedido.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button type="button" className="secundario" disabled={yendo} onClick={() => setQuitar(false)}>Cancelar</button><button type="button" className="peligro" disabled={yendo} onClick={() => void hacer(() => api<CatalogoLibro>(`${RUTA}/${p.id}?libro=${encodeURIComponent(libro)}`, { method: 'DELETE' }), onQuitada)}>Quitar</button></div>
      </Dialogo>}
    </form>
  );
}
