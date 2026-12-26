import { useEffect, useState } from 'react';
import { CADUCADA, useSondeo, type Cuenta as Datos, type Estado } from './api';
import { Lista } from './Lista';
import { Nuevo } from './Nuevo';
import { Detalle } from './Detalle';
import { Almacen } from './Almacen';
import { MiPC } from './MiPC';
import { Celular, Invitacion } from './Celular';
import { Cuenta, Puerta, Usuarios } from './Cuenta';
import { Avatar } from './Avatar';
import { RutaPublisher } from '../../../web/src/paginas/RutaPublisher';

const leer = () => location.hash.replace(/^#/, '') || '/';
const Logo = () => (
  <a className="logo" href="#/">
    <span className="logo-nombre mono-pixel">Umbra Studio</span>
    <span className="logo-firma"><img className="logo-simbolo" src="/marca/simbolo.png" alt="" /> ShadowYield Networks</span>
  </a>
);
const Fallo = ({ error }: { error: string }) => (error ? <><p className="error" role="alert">{error}</p>{error === CADUCADA && <button onClick={() => location.reload()}>Volver a entrar</button>}</> : null);

/** Primero, quién es: sin la cuenta activa no se pide nada más. */
export function App() {
  const [activa, setActiva] = useState(false);
  const { dato: c, error, pedir } = useSondeo<Datos>('/cuenta', activa ? 60_000 : 8000);
  useEffect(() => { setActiva(c?.estado === 'activo'); }, [c?.estado]);
  if (c?.estado === 'activo') return <Dentro cuenta={c} alCambiar={pedir} />;
  return <><header className="barra"><Logo /></header><main><Fallo error={error} />{c ? <Puerta cuenta={c} alCambiar={pedir} /> : !error && <p className="suave">Cargando…</p>}</main></>;
}

function Dentro({ cuenta: c, alCambiar }: { cuenta: Datos; alCambiar: () => Promise<void> }) {
  const [ruta, setRuta] = useState(leer);
  useEffect(() => { const f = () => { setRuta(leer()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const { dato: e, error, pedir } = useSondeo<Estado>('/estado');
  const pub = ruta === '/publisher' || ruta.startsWith('/publisher/');
  const video = ruta.match(/^\/v\/([\w-]+)$/)?.[1], deCuenta = ['/cuenta', '/app', '/usuarios'].includes(ruta);
  const pendientes = c.espera ? <b className="n-cuantos" aria-label={`${c.espera} solicitudes de acceso`}>{c.espera}</b> : null;
  return (
    <>
      <header className="barra">
        <Logo />
        {e && <div className="n-cab">
          <a className="n-ancho" href="#/publisher">Publisher</a>
          <a href="#/pc" className={e.pc.encendido ? 'n-on' : ''}>{e.pc.encendido ? '● PC encendido' : e.pc.conectado ? '○ PC apagado' : 'Conectar mi PC'}</a>
          <a className="n-ancho n-yo" href="#/cuenta" title={c.correo}><Avatar correo={c.correo} color={c.color} lado={30} /><span className="n-correo">{c.nombre ?? c.correo}</span>{pendientes}</a>
        </div>}
      </header>
      <main>
        <Fallo error={error} />
        {!e && !error && <p className="suave">Cargando…</p>}
        {e && <>
          {ruta === '/' && <Invitacion />}
          {ruta === '/' && ['vieja', 'manual', 'error'].includes(e.pc.umbra?.estado ?? '') && <p className="aviso">Hay una versión nueva de Umbra para tu ordenador. <a href="#/cuenta">Actualizar</a></p>}
          {(ruta === '/' || ruta === '/nuevo' || e.espacio.lleno) && <Almacen espacio={e.espacio} />}
          {ruta === '/nuevo' ? <Nuevo estado={e} /> : ruta === '/pc' ? <MiPC estado={e} alCambiar={pedir} /> : pub ? <RutaPublisher partes={ruta.split('/').slice(2)} /> : ruta === '/app' ? <Celular />
            : ruta === '/cuenta' ? <Cuenta cuenta={c} estado={e} alCambiar={() => Promise.all([alCambiar(), pedir()]).then(() => {})} /> : ruta === '/usuarios' && c.admin ? <Usuarios alCambiar={alCambiar} />
            : video ? <Detalle key={video} id={video} estado={e} alCambiar={pedir} /> : <Lista estado={e} alCambiar={pedir} />}
        </>}
      </main>
      {e && <nav className="n-pie" aria-label="Secciones">
        {([['/', '▤', 'Vídeos'], ['/nuevo', '+', 'Nuevo'], ['/publisher', '▲', 'Publisher'], ['/pc', '▣', 'Mi PC'], ['/cuenta', '', 'Cuenta']] as const).map(([r, i, n]) => {
          const aqui = ruta === r || (r === '/' && !!video) || (r === '/cuenta' && deCuenta) || (r === '/publisher' && pub);
          return <a key={r} href={`#${r}`} className={aqui ? 'aqui' : ''} aria-current={aqui ? 'page' : undefined}>{i ? <span aria-hidden="true">{i}</span> : <Avatar correo={c.correo} color={c.color} lado={26} />}{n}{r === '/cuenta' && pendientes}</a>;
        })}
      </nav>}
    </>
  );
}
