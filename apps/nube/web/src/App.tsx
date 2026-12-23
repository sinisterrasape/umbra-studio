import { useEffect, useState } from 'react';
import { useSondeo, type Estado } from './api';
import { Lista } from './Lista';
import { Nuevo } from './Nuevo';
import { Detalle } from './Detalle';
import { Almacen } from './Almacen';
import { MiPC } from './MiPC';

const leer = () => location.hash.replace(/^#/, '') || '/';

export function App() {
  const [ruta, setRuta] = useState(leer);
  useEffect(() => { const f = () => { setRuta(leer()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const { dato: e, error, pedir } = useSondeo<Estado>('/estado');
  const video = ruta.match(/^\/v\/([\w-]+)$/)?.[1];
  return (
    <>
      <header className="barra">
        <a className="logo" href="#/">
          <span className="logo-nombre mono-pixel">Umbra Studio</span>
          <span className="logo-firma"><img className="logo-simbolo" src="/marca/simbolo.png" alt="" /> ShadowYield Networks</span>
        </a>
        {e && <div className="n-cab">
          <a href="#/pc" className={e.pc.encendido ? 'n-on' : ''}>{e.pc.encendido ? '● PC encendido' : e.pc.conectado ? '○ PC apagado' : 'Conectar mi PC'}</a>
          <span className="n-correo" title={e.usuario.correo}>{e.usuario.correo}</span>
          <a href="/cdn-cgi/access/logout">Salir</a>
        </div>}
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!e && !error && <p className="suave">Cargando…</p>}
        {e && <>
          <Almacen espacio={e.espacio} />
          {ruta === '/nuevo' ? <Nuevo estado={e} /> : ruta === '/pc' ? <MiPC estado={e} alCambiar={pedir} /> : video ? <Detalle key={video} id={video} estado={e} alCambiar={pedir} /> : <Lista estado={e} alCambiar={pedir} />}
        </>}
      </main>
    </>
  );
}
