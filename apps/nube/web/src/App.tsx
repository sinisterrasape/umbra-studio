import { useEffect, useState } from 'react';
import { esCanal, esVideo } from '../../../web/src/ids';
import { CADUCADA, useSondeo, type Cuenta as Datos, type Estado } from './api';
import { copiasDe } from './lugar';
import { AbrirProyecto, Proyectos, soloEnPC } from './Proyectos';
import { Detalle } from './Detalle';
import { Almacen } from './Almacen';
import { MiPC } from './MiPC';
import { Celular, Invitacion } from './Celular';
import { ConectarOrdenador, hayOrdenador } from './Conectar';
import { Cuenta, Puerta, Usuarios } from './Cuenta';
import { Barra, Icono } from '../../../web/src/componentes/Barra';
import { Compas } from '../../../web/src/componentes/Logo';
import { Bienvenida } from '../../../web/src/paginas/Bienvenida';
import { PaginaEditor } from '../../../web/src/paginas/Editor';
import { EstudioCanal } from '../../../web/src/paginas/EstudioCanal';
import { Casting } from '../../../web/src/paginas/Casting';
import { DisenoLibro } from '../../../web/src/paginas/DisenoLibro';
import { Dora } from '../../../web/src/paginas/Dora';
import { EditorLibro } from '../../../web/src/paginas/EditorLibro';
import { PaginaPersonaje } from '../../../web/src/paginas/Personaje';
import { PaginaProducto } from '../../../web/src/paginas/Producto';
import { Productos } from '../../../web/src/paginas/Productos';
import { PaginaOficina } from '../../../web/src/oficina/encendida';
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
const NOMBRE: Record<string, string> = { casting: 'Casting', productos: 'Productos', dora: 'Limpieza', oficina: 'Oficina' }, EN_VIVO = Object.keys(NOMBRE);
const Fallo = ({ error }: { error: string }) => (error ? <><p className="error" role="alert">{error}</p>{error === CADUCADA && <button onClick={() => location.reload()}>Volver a entrar</button>}</> : null);

/** Primero, quién es: sin la cuenta activa no se pide nada más. */
export function App() {
  const [activa, setActiva] = useState(false), [ordenador, setOrdenador] = useState(hayOrdenador);
  const { dato: c, error, pedir } = useSondeo<Datos>('/cuenta', activa ? 60_000 : 8000);
  useEffect(() => { setActiva(c?.estado === 'activo'); }, [c?.estado]);
  if (c) copiasDe(c.correo);
  if (c?.estado === 'activo' && ordenador) return <><header className="barra"><Logo /></header><main><ConectarOrdenador admin={c.admin} correo={c.correo} alSalir={() => setOrdenador(false)} /></main></>;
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
    if (EN_VIVO.includes(seccion)) {
      // Estas secciones viven en el ordenador: aquí se manejan, pero no hay copia que enseñar sin él.
      if (!e.pc.encendido) return <section><h1>{NOMBRE[seccion]}</h1><p className="aviso">Para usar esta sección, tu ordenador tiene que estar encendido con Umbra abierta. <a href="#/pc">Ver mi PC</a></p></section>;
      const suyo = param === 'p' && resto[0] ? resto[0] : '';
      if (seccion === 'casting') return suyo ? <PaginaPersonaje key={suyo} id={suyo} /> : ['nuevo', 'azar'].includes(param) ? <PaginaPersonaje key={param} azar={param === 'azar'} /> : <Casting />;
      if (seccion === 'productos') return !suyo ? <Productos pestana={param} /> : resto[1] === 'editor' ? <EditorLibro key={`l${suyo}`} id={suyo} capitulo={resto[2]} bloque={resto[3]} /> : resto[1] === 'diseno' ? <DisenoLibro key={`d${suyo}`} id={suyo} /> : <PaginaProducto key={suyo} id={suyo} abrir={resto[1]} />;
      return seccion === 'dora' ? <Dora /> : <PaginaOficina />;
    }
    if (seccion === 'usuarios' && c.admin) return <Usuarios key={dato} alCambiar={alCambiar} abrir={dato} />;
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
        { ruta: '/oficina', nombre: 'Oficina', icono: <Icono de="oficina" />, aqui: seccion === 'oficina' },
        { ruta: '/proyectos', nombre: 'Proyectos', icono: <Icono de="proyectos" />, aqui: ['proyectos', 'v', 'p'].includes(seccion) },
        { ruta: '/estilos', nombre: 'Estilos', icono: <Icono de="estilos" />, aqui: ['estilos', 'grupo', 'nuevo'].includes(seccion) },
        { ruta: '/casting', nombre: 'Casting', icono: <Icono de="casting" />, aqui: seccion === 'casting' },
        { ruta: '/productos', nombre: 'Productos', icono: <Icono de="productos" />, aqui: seccion === 'productos' },
        { ruta: '/tendencias', nombre: 'Tendencias', icono: <Icono de="tendencias" />, aqui: seccion === 'tendencias' },
        { ruta: '/publisher', nombre: 'Publisher', icono: <Icono de="publisher" />, aqui: seccion === 'publisher' },
        { ruta: '/voces', nombre: 'Voces', icono: <Icono de="voces" />, aqui: seccion === 'voces' },
        ...(c.admin ? [{ ruta: '/usuarios', nombre: 'Personas', icono: <Icono de="personas" />, aqui: seccion === 'usuarios', extra: pendientes }] : []),
        { ruta: '/cuenta', nombre: 'Ajustes', icono: <Icono de="ajustes" />, aqui: ['cuenta', 'ajustes', 'pc', 'app', 'dora'].includes(seccion), extra: vieja && <b className="cuantos" title="Hay una versión nueva de Umbra">1</b> },
      ]} />}
    </>
  );
}
