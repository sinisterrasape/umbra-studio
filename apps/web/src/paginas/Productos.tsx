// Productos digitales de este equipo: ebooks y guías.
import { useEffect, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { CamposFicha, EXTENSIONES, FICHA_VACIA } from '../componentes/FichaProducto';
import type { Producto } from '../tipos';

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
  if (error) return <p className="error" role="alert">{error}</p>;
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
              <span>{EXTENSIONES.find(([id]) => id === p.extension)![1]} páginas</span>
              {p.publico && <span className="suave publico">Para: {p.publico}</span>}
              <span className="suave cuando">Último cambio: {new Date(p.actualizado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
          </a>
        ))}
        {!archivados && <a className="producto nuevo-producto" href="#/productos/crear">+ Crear producto</a>}
      </div>
      <p className="suave">Todo se guarda en este ordenador. Nadie más ve tus productos.</p>
    </>
  );
}

function Crear() {
  const [f, setF] = useState(FICHA_VACIA);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const crear = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true); setError('');
    try { location.hash = `#/productos/p/${(await postJson<Producto>('/api/productos', f)).id}`; } catch (x) { setError((x as Error).message); setOcupado(false); }
  };
  return (
    <form className="panel" onSubmit={crear}>
      <h2>Ebook o guía</h2>
      <CamposFicha f={f} onCambio={setF} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones"><button disabled={ocupado}>{ocupado ? 'Creando…' : 'Crear producto'}</button></div>
    </form>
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
