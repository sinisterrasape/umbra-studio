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
import { Barra, Icono } from '../../../web/src/componentes/Barra';
import { Compas } from '../../../web/src/componentes/Logo';
import { RutaPublisher } from '../../../web/src/paginas/RutaPublisher';

const leer = () => location.hash.replace(/^#/, '') || '/';
const Logo = () => (
  <a className="logo" href="#/" aria-label="Umbra Studio by ShadowYield Networks"><Compas className="logo-simbolo" /><span className="logo-nombre">Umbra Studio</span></a>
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
  const pendientes = c.espera ? <b className="cuantos" aria-label={`${c.espera} solicitudes de acceso`}>{c.espera}</b> : null;
  return (
    <>
      <header className="barra">
        <Logo />
        {e && <div className="n-cab">
          <a href="#/pc" className={e.pc.encendido ? 'n-on' : ''}>{e.pc.encendido ? '● PC encendido' : e.pc.conectado ? '○ PC apagado' : 'Conectar mi PC'}</a>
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
      {e && <Barra destinos={[
        { ruta: '/', nombre: 'Vídeos', icono: <Icono de="videos" />, aqui: ruta === '/' || !!video },
        { ruta: '/nuevo', nombre: 'Nuevo', icono: <Icono de="nuevo" />, aqui: ruta === '/nuevo' },
        { ruta: '/publisher', nombre: 'Publisher', icono: <Icono de="publisher" />, aqui: pub },
        { ruta: '/pc', nombre: 'Mi PC', icono: <Icono de="pc" />, aqui: ruta === '/pc' },
        { ruta: '/cuenta', nombre: 'Cuenta', icono: <Avatar correo={c.correo} color={c.color} lado={23} />, aqui: deCuenta, extra: pendientes },
      ]} />}
    </>
  );
}
