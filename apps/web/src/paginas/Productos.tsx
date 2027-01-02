// Productos digitales de este equipo: ebooks y guías.
import { useEffect, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import { CamposFicha, ElegirCanal, EXTENSIONES, FICHA_VACIA, Punto } from '../componentes/FichaProducto';
import { Ideas } from '../componentes/IdeasProducto';
import type { Producto } from '../tipos';
import { Fallo } from '../componentes/Fallo';

function Lista() {
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [archivados, setArchivados] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const pedir = () => api<Producto[]>('/api/productos').then((x) => { setProductos(x); setError(''); }, (e: Error) => setError(e.message));
    void pedir();
    window.addEventListener('plataforma-reconectada', pedir);
    return () => window.removeEventListener('plataforma-reconectada', pedir);
  }, []);
  if (error) return <Fallo texto={error} />;
  if (!productos) return <p>Cargando…</p>;
  const hayArchivados = productos.some((p) => p.archivado), visibles = productos.filter((p) => !!p.archivado === archivados);
  return (
    <>
      {hayArchivados && <div className="mandos"><div className="segmentos" role="group" aria-label="Mostrar">
        <button type="button" aria-pressed={!archivados} onClick={() => setArchivados(false)}>Activos</button>
        <button type="button" aria-pressed={archivados} onClick={() => setArchivados(true)}>Archivados</button>
      </div></div>}
      {archivados && !visibles.length && <p className="suave">No hay productos archivados.</p>}
      <div className="productos">
        {visibles.map((p) => (
          <a className="producto" key={p.id} href={`#/productos/p/${p.id}`}>
            <span className="portada" aria-hidden="true">{p.titulo}</span>
            <div className="dato">
              <h3>{p.titulo}</h3>
              <Punto p={p} />
              <span>{EXTENSIONES.find(([id]) => id === p.extension)![1]} páginas{p.indice && `, ${p.indice.capitulos.length} ${p.indice.capitulos.length === 1 ? 'capítulo' : 'capítulos'}`}</span>
              {p.publico && <span className="suave publico">Para: {p.publico}</span>}
              <span className="suave cuando">Último cambio: {new Date(p.actualizado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
          </a>
        ))}
        {!archivados && <a className="producto nuevo-producto" href="#/productos/crear">+ Crear producto</a>}
      </div>
      <p className="suave">Todo se guarda en {EN_PC ? 'este' : 'tu'} ordenador. Nadie más ve tus productos.</p>
    </>
  );
}

type Origen = 'idea' | 'canal' | 'umbra';
const ORIGENES: [Origen, string, string][] = [['idea', 'Una idea mía', 'La escribes tú'], ['canal', 'Un canal mío', 'Su tema y su público'], ['umbra', 'Que Umbra proponga', '5 ideas para elegir']];

function Crear() {
  const [origen, setOrigen] = useState<Origen>('idea');
  const [f, setF] = useState(FICHA_VACIA);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (origen === 'canal' && !f.canal) { setError('Elige el canal del que parte'); return; }
    setOcupado(true); setError('');
    try { location.hash = `#/productos/p/${(await postJson<Producto>('/api/productos', f)).id}`; } catch (x) { setError((x as Error).message); setOcupado(false); }
  };
  const elegir = (o: Origen) => { setOrigen(o); setError(''); if (o === 'idea') setF((x) => ({ ...x, canal: null })); };
  return (
    <>
      <div className="panel">
        <h2 id="origen">De dónde parte</h2>
        <div className="elige" role="group" aria-labelledby="origen">
          {ORIGENES.map(([id, texto, sub]) => <button key={id} type="button" aria-pressed={origen === id} onClick={() => elegir(id)}>{texto}<small>{sub}</small></button>)}
        </div>
      </div>
      {origen === 'umbra' ? <Ideas onElegir={(x) => { setF({ ...f, ...x }); setOrigen(x.canal ? 'canal' : 'idea'); window.scrollTo(0, 0); }} /> : (
        <form className="panel" onSubmit={crear}>
          <h2>Ebook o guía</h2>
          {origen === 'canal' && <>
            <ElegirCanal valor={f.canal} onCambio={(canal) => setF({ ...f, canal })} texto="Canal" />
            <p className="suave">La IA lee los títulos y las vistas de sus últimos vídeos. Lo que quieres crear puede quedar vacío: lo deduce del canal.</p>
          </>}
          <CamposFicha f={f} onCambio={setF} conCanal={false} />
          {error && <Fallo texto={error} />}
          <p className="suave">Después subes tu material y tu IA propone el índice.</p>
          <div className="acciones"><button disabled={ocupado}>{ocupado ? 'Creando…' : 'Crear producto'}</button></div>
        </form>
      )}
    </>
  );
}

export function Productos({ pestana }: { pestana?: string }) {
  const crear = pestana === 'crear';
  return (
    <section>
      <h1>Productos <small>Umbra Digital Products</small></h1>
      <nav className="pestanas" aria-label="Productos">
        <a href="#/productos" aria-current={crear ? undefined : 'page'}>Mis productos</a>
        <a href="#/productos/crear" aria-current={crear ? 'page' : undefined}>Crear</a>
      </nav>
      {crear ? <Crear /> : <Lista />}
    </section>
  );
}
