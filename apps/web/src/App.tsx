import { useEffect, useRef, useState } from 'react';
import { esCanal, esVideo } from './ids';
import { sonar } from './sonido';
import { Barra, Icono } from './componentes/Barra';
import { Compas } from './componentes/Logo';
import { actualizando, useVersion } from './componentes/Version';
import { Ajustes } from './paginas/Ajustes';
import { Bienvenida } from './paginas/Bienvenida';
import { PaginaEditor } from './paginas/Editor';
import { Casting } from './paginas/Casting';
import { Dora, PocoSitio } from './paginas/Dora';
import { DisenoLibro } from './paginas/DisenoLibro';
import { EditorLibro } from './paginas/EditorLibro';
import { PaginaOficina, useOficina, usePendientes } from './oficina/encendida';
import { Inicio } from './paginas/Inicio';
import { Nuevo } from './paginas/Nuevo';
import { PaginaPersonaje } from './paginas/Personaje';
import { Personas, useEsperan } from './paginas/Personas';
import { PaginaProducto } from './paginas/Producto';
import { Productos } from './paginas/Productos';
import { PaginaProyecto } from './paginas/Proyecto';
import { Proyectos } from './paginas/Proyectos';
import { RutaPublisher } from './paginas/RutaPublisher';
import { EstudioCanal } from './paginas/EstudioCanal';
import { RehacerVideo } from './paginas/RehacerVideo';
import { Tendencias } from './paginas/Tendencias';
import { Voces } from './paginas/Voces';

function useRuta() {
  const [ruta, setRuta] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => setRuta(location.hash.slice(1) || '/');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return ruta;
}

/** Comprueba cada 4 s que el servidor local sigue vivo; al volver, avisa a las páginas para que se pongan al día. */
function useConexion() {
  const [viva, setViva] = useState(true);
  useEffect(() => {
    let antes = true;
    const t = setInterval(async () => {
      let ok = false;
      try { ok = (await fetch('/api/salud', { cache: 'no-store' })).ok; } catch { ok = false; }
      if (ok && !antes) { window.dispatchEvent(new Event('plataforma-reconectada')); sonar('ok'); }
      if (!ok && antes) sonar('error');
      antes = ok;
      setViva(ok);
    }, 4000);
    return () => clearInterval(t);
  }, []);
  return viva;
}

export function App() {
  const ruta = useRuta();
  const viva = useConexion();
  const esperan = useEsperan();
  const version = useVersion();
  const oficina = useOficina(), pendientes = usePendientes(oficina);
  // Al volver de una actualización, esta página sigue siendo la vieja: se recarga.
  const primera = useRef('');
  const cambiando = version?.estado === 'reiniciando' || (!viva && actualizando(version));
  const reinicio = useRef(false);
  useEffect(() => {
    if (cambiando) reinicio.current = true;
    if (!version) return;
    primera.current ||= version.version;
    if (version.version !== primera.current || (reinicio.current && viva && !cambiando)) location.reload();
  }, [version, viva, cambiando]);
  // Un golpe suave en cualquier botón.
  useEffect(() => {
    const f = (e: PointerEvent) => { if ((e.target as Element).closest?.('button:not(:disabled):not(.start), .boton, .flotante a, input[type=checkbox]:not(:disabled)')) sonar('clic'); };
    document.addEventListener('pointerdown', f);
    return () => document.removeEventListener('pointerdown', f);
  }, []);
  const [, seccion, param, ...resto] = ruta.split('/');
  let pagina = <p>Página no encontrada. <a href="#/">Volver al inicio</a></p>;
  if (!seccion) pagina = <Bienvenida />;
  else if (seccion === 'oficina') pagina = <PaginaOficina />;
  else if (seccion === 'dora') pagina = <Dora />;
  else if (seccion === 'proyectos') pagina = <Proyectos />;
  else if (seccion === 'estilos') pagina = <Inicio />;
  else if (seccion === 'grupo' && param) pagina = <Inicio key={param} grupoId={decodeURIComponent(param)} />;
  else if (seccion === 'casting' && param === 'p' && resto[0]) pagina = <PaginaPersonaje key={resto[0]} id={resto[0]} />;
  else if (seccion === 'casting' && (param === 'nuevo' || param === 'azar')) pagina = <PaginaPersonaje key={param} azar={param === 'azar'} />;
  else if (seccion === 'casting') pagina = <Casting />;
  else if (seccion === 'voces') pagina = <Voces key={param ?? ''} mias={param === 'mias'} />;
  else if (seccion === 'personas') pagina = <Personas />;
  else if (seccion === 'tendencias' && param === 'canal' && esCanal(resto[0])) pagina = <EstudioCanal key={resto[0]} id={resto[0]} />;
  else if (seccion === 'tendencias' && param === 'video' && esVideo(resto[0]) && (!resto[1] || esCanal(resto[1]))) pagina = <RehacerVideo key={ruta} id={resto[0]} canal={resto[1]} idea={resto[2]} />;
  else if (seccion === 'tendencias') pagina = <Tendencias pestana={param} />;
  else if (seccion === 'productos' && param === 'p' && resto[0] && resto[1] === 'editor') pagina = <EditorLibro key={`l${resto[0]}`} id={resto[0]} capitulo={resto[2]} bloque={resto[3]} />;
  else if (seccion === 'productos' && param === 'p' && resto[0] && resto[1] === 'diseno') pagina = <DisenoLibro key={`d${resto[0]}`} id={resto[0]} />;
  else if (seccion === 'productos' && param === 'p' && resto[0]) pagina = <PaginaProducto key={resto[0]} id={resto[0]} abrir={resto[1]} />;
  else if (seccion === 'productos') pagina = <Productos pestana={param} />;
  else if (seccion === 'publisher') pagina = <RutaPublisher partes={[param, ...resto]} />;
  else if (seccion === 'ajustes') pagina = <Ajustes />;
  else if (seccion === 'nuevo' && param) pagina = <><PocoSitio /><Nuevo key={param} estiloId={decodeURIComponent(param)} /></>;
  else if (seccion === 'p' && param && resto[0] === 'editor') pagina = <PaginaEditor key={`e${param}`} id={decodeURIComponent(param)} />;
  else if (seccion === 'p' && param) pagina = <PaginaProyecto key={param} id={decodeURIComponent(param)} />;
  return (
    <>
      {seccion && <header className="barra">
        <a href="#/" className="logo" aria-label="Umbra Studio by ShadowYield Networks"><Compas className="logo-simbolo" /><span className="logo-nombre">Umbra Studio</span></a>
      </header>}
      {cambiando && <div className="caida">Umbra se está actualizando y se vuelve a abrir sola. Puede tardar unos minutos: no cierres su ventana.</div>}
      {!viva && !cambiando && (
        <div className="caida">
          La plataforma está cerrada. Ábrela con <b>iniciar.cmd</b> en Windows o <b>Umbra Studio</b> en Mac: esta página se
          reconecta sola y tus proyectos siguen donde estaban.
        </div>
      )}
      <main><div className="pagina" key={seccion}>{pagina}</div></main>
      <footer className="pie"><Compas className="logo-simbolo" /><span>Umbra Studio · © {new Date().getFullYear()} ShadowYield Networks</span></footer>
      <Barra destinos={[
        { ruta: '/', nombre: 'Inicio', icono: <Icono de="inicio" />, aqui: !seccion },
        ...(oficina ? [{ ruta: '/oficina', nombre: 'Oficina', icono: <Icono de="oficina" />, aqui: seccion === 'oficina', extra: pendientes > 0 && <b className="cuantos" title="Te esperan">{pendientes}</b> }] : []),
        { ruta: '/proyectos', nombre: 'Proyectos', icono: <Icono de="proyectos" />, aqui: ['proyectos', 'p'].includes(seccion) },
        { ruta: '/estilos', nombre: 'Estilos', icono: <Icono de="estilos" />, aqui: ['estilos', 'grupo', 'nuevo'].includes(seccion) },
        { ruta: '/casting', nombre: 'Casting', icono: <Icono de="casting" />, aqui: seccion === 'casting' },
        { ruta: '/productos', nombre: 'Productos', icono: <Icono de="productos" />, aqui: seccion === 'productos' },
        { ruta: '/tendencias', nombre: 'Tendencias', icono: <Icono de="tendencias" />, aqui: seccion === 'tendencias' },
        { ruta: '/publisher', nombre: 'Publisher', icono: <Icono de="publisher" />, aqui: seccion === 'publisher' },
        { ruta: '/voces', nombre: 'Voces', icono: <Icono de="voces" />, aqui: seccion === 'voces' },
        ...(esperan !== null ? [{ ruta: '/personas', nombre: 'Personas', icono: <Icono de="personas" />, aqui: seccion === 'personas', extra: esperan > 0 && <b className="cuantos" title="Solicitudes por contestar">{esperan}</b> }] : []),
        { ruta: '/ajustes', nombre: 'Ajustes', icono: <Icono de="ajustes" />, aqui: ['ajustes', 'dora'].includes(seccion), extra: version?.nueva && !actualizando(version) && <b className="cuantos" title="Hay una versión nueva de Umbra">Nueva</b> },
      ]} />
    </>
  );
}
