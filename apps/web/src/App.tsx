import { useEffect, useState } from 'react';
import { sonar, useSonidoActivo } from './sonido';
import { Ajustes } from './paginas/Ajustes';
import { Bienvenida } from './paginas/Bienvenida';
import { Inicio } from './paginas/Inicio';
import { Nuevo } from './paginas/Nuevo';
import { Personas, useEsperan } from './paginas/Personas';
import { PaginaProyecto } from './paginas/Proyecto';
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
  const [sonido, alternarSonido] = useSonidoActivo();
  // Clic de máquina recreativa en cualquier botón.
  useEffect(() => {
    const f = (e: PointerEvent) => { if ((e.target as Element).closest?.('button:not(:disabled):not(.start), .boton')) sonar('clic'); };
    document.addEventListener('pointerdown', f);
    return () => document.removeEventListener('pointerdown', f);
  }, []);
  const [, seccion, param] = ruta.split('/');
  let pagina = <p>Página no encontrada. <a href="#/">Volver al inicio</a></p>;
  if (!seccion) pagina = <Bienvenida />;
  else if (seccion === 'estilos') pagina = <Inicio />;
  else if (seccion === 'grupo' && param) pagina = <Inicio key={param} grupoId={decodeURIComponent(param)} />;
  else if (seccion === 'voces') pagina = <Voces key={param ?? ''} mias={param === 'mias'} />;
  else if (seccion === 'personas') pagina = <Personas />;
  else if (seccion === 'ajustes') pagina = <Ajustes />;
  else if (seccion === 'nuevo' && param) pagina = <Nuevo estiloId={decodeURIComponent(param)} />;
  else if (seccion === 'p' && param) pagina = <PaginaProyecto key={param} id={decodeURIComponent(param)} />;
  return (
    <>
      <header className="barra">
        <a href="#/" className="logo" aria-label="Umbra Studio by ShadowYield Networks">
          <span className="logo-nombre">▶ Umbra Studio</span>
          <span className="logo-firma"><img src="/marca/simbolo.png?v=2" alt="" className="logo-simbolo" />by ShadowYield Networks</span>
        </a>
        <nav>
          <a href="#/">Inicio</a>
          <a href="#/estilos">Estilos</a>
          <a href="#/voces">Voces</a>
          {esperan !== null && <a href="#/personas">Personas{esperan > 0 && <b className="cuantos" title="Solicitudes por contestar">{esperan}</b>}</a>}
          <a href="#/ajustes">Ajustes</a>
          <button className="sonido" onClick={alternarSonido} aria-pressed={sonido} title={sonido ? 'Silenciar sonidos' : 'Activar sonidos'}>{sonido ? '♪ Sonido on' : '♪ Sonido off'}</button>
        </nav>
      </header>
      {!viva && (
        <div className="caida">
          La plataforma está cerrada. Ábrela con <b>iniciar.cmd</b> en Windows o <b>Umbra Studio</b> en Mac: esta página se
          reconecta sola y tus proyectos siguen donde estaban.
        </div>
      )}
      <main>{pagina}</main>
      <footer className="pie">
        <img src="/marca/logo.webp" alt="ShadowYield Networks" className="pie-logo" />
        <span>Umbra Studio · © {new Date().getFullYear()} ShadowYield Networks</span>
      </footer>
    </>
  );
}
