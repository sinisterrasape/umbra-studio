import { useEffect, useState } from 'react';
import { CADUCADA, useSondeo, type Estado } from './api';
import { Lista } from './Lista';
import { Nuevo } from './Nuevo';
import { Detalle } from './Detalle';
import { Almacen } from './Almacen';
import { MiPC } from './MiPC';
import { Celular, Invitacion } from './Celular';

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
          <a className="n-ancho" href="#/app">App y avisos</a>
          <a className="n-ancho" href="/cdn-cgi/access/logout">Salir</a>
        </div>}
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {error === CADUCADA && <button onClick={() => location.reload()}>Volver a entrar</button>}
        {!e && !error && <p className="suave">Cargando…</p>}
        {e && <>
          {ruta === '/' && <Invitacion />}
          {(ruta === '/' || ruta === '/nuevo' || e.espacio.lleno) && <Almacen espacio={e.espacio} />}
          {ruta === '/nuevo' ? <Nuevo estado={e} /> : ruta === '/pc' ? <MiPC estado={e} alCambiar={pedir} /> : ruta === '/app' ? <Celular /> : video ? <Detalle key={video} id={video} estado={e} alCambiar={pedir} /> : <Lista estado={e} alCambiar={pedir} />}
        </>}
      </main>
      {e && <nav className="n-pie" aria-label="Secciones">
        {([['/', '▤', 'Vídeos'], ['/nuevo', '+', 'Nuevo'], ['/pc', '▣', 'Mi PC'], ['/app', '⚙', 'App']] as const).map(([r, i, n]) => {
          const aqui = ruta === r || (r === '/' && !!video);
          return <a key={r} href={`#${r}`} className={aqui ? 'aqui' : ''} aria-current={aqui ? 'page' : undefined}><span aria-hidden="true">{i}</span>{n}</a>;
        })}
      </nav>}
    </>
  );
}
