import { useEffect, useState } from 'react';
import { esCanal, esVideo } from '../../../web/src/ids';
import { CADUCADA, useSondeo, type Cuenta as Datos, type Estado } from './api';
import { copiasDe } from './lugar';
import { AbrirProyecto, Proyectos, soloEnPC } from './Proyectos';
import { Detalle } from './Detalle';
import { Almacen } from './Almacen';
import { MiPC } from './MiPC';
import { Celular, Invitacion } from './Celular';
import { Cuenta, Puerta, Usuarios } from './Cuenta';
import { Barra, Icono } from '../../../web/src/componentes/Barra';
import { Compas } from '../../../web/src/componentes/Logo';
import { Bienvenida } from '../../../web/src/paginas/Bienvenida';
import { PaginaEditor } from '../../../web/src/paginas/Editor';
import { EstudioCanal } from '../../../web/src/paginas/EstudioCanal';
import { Inicio } from '../../../web/src/paginas/Inicio';
import { Nuevo } from '../../../web/src/paginas/Nuevo';
import { RehacerVideo } from '../../../web/src/paginas/RehacerVideo';
import { RutaPublisher } from '../../../web/src/paginas/RutaPublisher';
import { Tendencias } from '../../../web/src/paginas/Tendencias';
import { Voces } from '../../../web/src/paginas/Voces';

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
  if (c) copiasDe(c.correo);
  if (c?.estado === 'activo') return <Dentro cuenta={c} alCambiar={pedir} />;
  return <><header className="barra"><Logo /></header><main><Fallo error={error} />{c ? <Puerta cuenta={c} alCambiar={pedir} /> : !error && <p className="suave">Cargando…</p>}</main></>;
}

function Dentro({ cuenta: c, alCambiar }: { cuenta: Datos; alCambiar: () => Promise<void> }) {
  const [ruta, setRuta] = useState(leer);
  useEffect(() => { const f = () => { setRuta(leer()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const { dato: e, error, pedir } = useSondeo<Estado>('/estado');
  const pendientes = c.espera ? <b className="cuantos" aria-label={`${c.espera} solicitudes de acceso`}>{c.espera}</b> : null;
  const vieja = ['vieja', 'manual', 'error'].includes(e?.pc.umbra?.estado ?? '');
  const [, seccion, param = '', ...resto] = ruta.split('/'), dato = decodeURIComponent(param);
  // Las mismas pantallas, las mismas direcciones y el mismo orden que en el PC.
  const pagina = (e: Estado) => {
    if (!seccion) return <><Invitacion /><Bienvenida conocidos={[...e.solicitudes.filter((v) => v.mia).map((v) => ({ estado: v.estado === 'terminada' ? 'terminado' : v.estado })), ...soloEnPC(e)]} /></>;
    if (seccion === 'proyectos') return <><Almacen espacio={e.espacio} /><Proyectos estado={e} alCambiar={pedir} /></>;
    if (seccion === 'v' && /^[\w-]+$/.test(param)) return <Detalle key={param} id={param} estado={e} alCambiar={pedir} />;
    if (seccion === 'p' && param && resto[0] === 'editor') return e.pc.encendido ? <PaginaEditor key={`e${param}`} id={dato} /> : <p className="aviso">Para editar, tu ordenador tiene que estar encendido con Umbra abierta. <a href={`#/p/${param}`}>Volver al vídeo</a></p>;
    if (seccion === 'p' && param) return <AbrirProyecto key={param} id={dato} estado={e} alCambiar={pedir} />;
    if (seccion === 'estilos' || (seccion === 'nuevo' && !param)) return <Inicio />;
    if (seccion === 'grupo') return <Inicio key={param} grupoId={dato} />;
    if (seccion === 'nuevo') return <Nuevo key={param} estiloId={dato} />;
    if (seccion === 'tendencias' && param === 'canal' && esCanal(resto[0])) return <EstudioCanal key={resto[0]} id={resto[0]} />;
    if (seccion === 'tendencias' && param === 'video' && esVideo(resto[0]) && (!resto[1] || esCanal(resto[1]))) return <RehacerVideo key={ruta} id={resto[0]} canal={resto[1]} idea={resto[2]} />;
    if (seccion === 'tendencias') return <Tendencias pestana={param} />;
    if (seccion === 'publisher') return <RutaPublisher partes={[param, ...resto]} />;
    if (seccion === 'voces') return <Voces key={param} mias={param === 'mias'} />;
    if (seccion === 'usuarios' && c.admin) return <Usuarios alCambiar={alCambiar} />;
    if (seccion === 'cuenta' || seccion === 'ajustes') return <Cuenta cuenta={c} estado={e} alCambiar={() => Promise.all([alCambiar(), pedir()]).then(() => {})} />;
    if (seccion === 'pc') return <MiPC estado={e} alCambiar={pedir} />;
    if (seccion === 'app') return <Celular />;
    return <p>Página no encontrada. <a href="#/">Volver al inicio</a></p>;
  };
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
          {['', 'proyectos', 'tendencias'].includes(seccion) && vieja && <p className="aviso">Hay una versión nueva de Umbra para tu ordenador. <a href="#/cuenta">Actualizar</a></p>}
          {['', 'estilos', 'grupo', 'nuevo'].includes(seccion) && !e.pc.conectado && !c.admin && <p className="aviso">Para hacer vídeos necesitas conectar tu ordenador, con tu cuenta de IA. <a href="#/pc">Ver cómo</a></p>}
          {e.espacio.lleno && seccion !== 'proyectos' && <Almacen espacio={e.espacio} />}
          <div className="pagina" key={seccion}>{pagina(e)}</div>
        </>}
      </main>
      {e && <Barra destinos={[
        { ruta: '/', nombre: 'Inicio', icono: <Icono de="inicio" />, aqui: !seccion },
        { ruta: '/proyectos', nombre: 'Proyectos', icono: <Icono de="proyectos" />, aqui: ['proyectos', 'v', 'p'].includes(seccion) },
        { ruta: '/estilos', nombre: 'Estilos', icono: <Icono de="estilos" />, aqui: ['estilos', 'grupo', 'nuevo'].includes(seccion) },
        { ruta: '/tendencias', nombre: 'Tendencias', icono: <Icono de="tendencias" />, aqui: seccion === 'tendencias' },
        { ruta: '/publisher', nombre: 'Publisher', icono: <Icono de="publisher" />, aqui: seccion === 'publisher' },
        { ruta: '/voces', nombre: 'Voces', icono: <Icono de="voces" />, aqui: seccion === 'voces' },
        ...(c.admin ? [{ ruta: '/usuarios', nombre: 'Personas', icono: <Icono de="personas" />, aqui: seccion === 'usuarios', extra: pendientes }] : []),
        { ruta: '/cuenta', nombre: 'Ajustes', icono: <Icono de="ajustes" />, aqui: ['cuenta', 'ajustes', 'pc', 'app'].includes(seccion), extra: vieja && <b className="cuantos" title="Hay una versión nueva de Umbra">1</b> },
      ]} />}
    </>
  );
}
