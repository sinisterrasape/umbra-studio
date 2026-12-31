// Las imágenes de un libro: la lista que propone la IA, para decidirlas una a una, y el aspecto de los dibujos.
import { useState, type ReactNode } from 'react';
import { api, postJson } from '../api';
import type { AspectoDibujo, DetalleProducto, ImagenesLibro, ImagenPropuesta, Indice } from '../tipos';
import { SelectorIA } from './ComunTendencias';
import { ASPECTOS, ConseguirImagen } from './ConseguirImagen';
import { Gasto } from './Escritura';
import { useIA } from './FichaProducto';

interface Comun { ruta: string; x: ImagenesLibro; ocupado: boolean; onCambio: (d: DetalleProducto) => void; hacer: (a: () => Promise<unknown>) => Promise<void> }
const TIPOS = { dibujo: ['Dibujo', 'Dibujar'], foto: ['Foto', 'Buscar foto'], flow: ['Google Flow', 'Hacerla'], propia: ['Tuya', 'Ponerla'] } as const;

export function ListaImagenes({ ruta, editor, indice, x, ocupado, onCambio, hacer }: Comun & { editor: string; indice: Indice }) {
  const [abierta, setAbierta] = useState<ImagenPropuesta | null>(null), faltan = x.lista.filter((p) => !p.puesta).length;
  if (!x.lista.length) return <div className="panel"><h2>Imágenes del libro</h2><p>Todavía no hay ninguna propuesta. Tu IA lee lo escrito y dice dónde ayuda una imagen. Tú decides cada una.</p></div>;
  return <div className="panel">
    <h2>Imágenes del libro</h2>
    <p className="suave">{faltan ? `${faltan === 1 ? 'Queda 1' : `Quedan ${faltan}`} por decidir.` : 'Ya están todas decididas.'}</p>
    {indice.capitulos.map((c, n) => { const suyas = x.lista.filter((p) => p.capitulo === c.id); return !!suyas.length && <section key={c.id} className="de-capitulo">
      <h3>{n + 1}. {c.titulo}</h3>
      <ul className="propuestas">{suyas.map((p) => <li key={p.id}>
        {p.puesta && p.material && <img className={x.imagenes.find((m) => m.id === p.material)?.dibujo ? 'entera' : ''} src={`${ruta}/material/${p.material}?v=${x.v}`} alt="" loading="lazy" />}
        <div><span className={`chapa ${p.puesta ? 'lista' : ''}`}>{p.puesta ? 'En el libro' : TIPOS[p.tipo][0]}</span><p>{p.que}</p>{p.pie && <small className="suave">Pie: {p.pie}</small>}</div>
        <div className="ops">
          {p.puesta ? <><a className="boton secundario" href={`${editor}/${c.id}`}>Ver</a><button type="button" className="secundario" disabled={ocupado} onClick={() => setAbierta(p)}>Cambiar</button></>
            : <><button type="button" disabled={ocupado} onClick={() => setAbierta(p)}>{TIPOS[p.tipo][1]}</button><button type="button" className="borrar" disabled={ocupado} aria-label={`Quitar de la lista: ${p.que.slice(0, 60)}`} onClick={() => void hacer(async () => onCambio(await api(`${ruta}/imagenes/${p.id}`, { method: 'DELETE' })))}>Quitar</button></>}
        </div>
      </li>)}</ul>
    </section>; })}
    {abierta && <ConseguirImagen ruta={ruta} inicial={{ ...abierta, material: x.imagenes.find((m) => m.id === abierta.material)?.dibujo ? abierta.material : '' }}
      onCerrar={() => { setAbierta(null); void hacer(async () => onCambio(await api(ruta))); }} onElegida={async (material) => { onCambio(await postJson(`${ruta}/imagenes/${abierta.id}/poner`, { material })); setAbierta(null); }} />}
  </div>;
}

const caja = { fill: 'var(--relleno)', stroke: 'var(--azul)', strokeWidth: 2 }, linea = { fill: 'none', stroke: 'var(--azul)', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const MUESTRAS: Record<AspectoDibujo, ReactNode> = {
  esquema: <><rect x="6" y="14" width="42" height="26" rx="4" {...caja} /><rect x="92" y="14" width="42" height="26" rx="4" fill="var(--azul)" /><path d="M56 27h26m-6-6 6 6-6 6" {...linea} /></>,
  plano: <><circle cx="27" cy="27" r="21" fill="#fdeccb" /><path d="M27 12a11 11 0 0 0-6 20c2 1 2 3 2 5h8c0-2 0-4 2-5a11 11 0 0 0-6-20z" fill="#f5b431" /><rect x="23" y="38" width="8" height="3" rx="1.5" fill="#7a8696" /><circle cx="113" cy="27" r="21" fill="#dff1e6" /><rect x="98" y="16" width="30" height="20" rx="3" fill="#2f9e68" /><path d="M110 21l8 5-8 5z" fill="#fff" /><path d="M60 24h12v-5l9 8-9 8v-5H60z" fill="#b4bfcc" /></>,
  mano: <><path d="M7 15c14-2 27-1 41 0 1 8 1 17 0 25-13 1-27 1-41-1-1-8-1-16 0-24M9 16c12-2 27 0 38-1M93 14c13-1 27-1 41 1 0 8 1 16-1 25-13 0-27 1-40 0-1-9-1-17 0-26M57 28c8-4 15 3 25-1M75 21c3 2 5 4 8 6-3 2-6 4-8 7" {...linea} /></>,
};
export function PanelImagenes({ ruta, x, hayTexto, ocupado, onCambio, hacer }: Comun & { hayTexto: boolean }) {
  const [ia, setIa] = useIA(), hechos = x.imagenes.some((m) => m.dibujo);
  return <>
    <div className="panel">
      <h2>{x.lista.length ? 'Otra propuesta' : 'Que las proponga tu IA'}</h2>
      <p>{!hayTexto ? 'Primero hace falta algún capítulo escrito.' : x.lista.length ? 'Lee el libro como está ahora. Lo que ya está puesto se queda; lo que falta por decidir se cambia por lo nuevo.' : 'Lee el libro y propone dibujos, fotos o capturas donde ayuden a entenderlo.'}</p>
      <SelectorIA texto="IA que propone" valor={ia} onChange={setIa} />
      <button type="button" className={`ancho-entero ${x.lista.length ? 'secundario' : ''}`} disabled={ocupado || !hayTexto} onClick={() => void hacer(async () => onCambio(await postJson(`${ruta}/imagenes/proponer`, { ia })))}>{x.tarea?.estado === 'en_curso' ? 'Trabajando…' : x.lista.length ? 'Proponer otra lista' : 'Proponer imágenes'}</button>
      <Gasto g={x.gasto} />
    </div>
    <div className="panel">
      <h2>Aspecto de los dibujos</h2>
      <div className="elige aspectos" role="group" aria-label="Aspecto de los dibujos">{(Object.keys(ASPECTOS) as AspectoDibujo[]).map((a) => <button key={a} type="button" aria-pressed={x.aspecto === a} disabled={ocupado} onClick={() => void hacer(async () => onCambio(await api(`${ruta}/imagenes/aspecto`, { method: 'PUT', body: JSON.stringify({ aspecto: a }) })))}><svg viewBox="0 0 140 54" aria-hidden="true">{MUESTRAS[a]}</svg><b>{ASPECTOS[a]}</b></button>)}</div>
      {hechos && <p className="suave">«Esquema limpio» y «Trazo a mano» se cambian al momento. Pasar a «Ilustración plana», o salir de ella, vale para los dibujos nuevos.</p>}
    </div>
  </>;
}
