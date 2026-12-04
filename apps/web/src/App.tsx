import { useEffect, useState } from 'react';
import { Ajustes } from './paginas/Ajustes';
import { Inicio } from './paginas/Inicio';
import { Nuevo } from './paginas/Nuevo';
import { PaginaProyecto } from './paginas/Proyecto';

function useRuta() {
  const [ruta, setRuta] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => setRuta(location.hash.slice(1) || '/');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return ruta;
}

export function App() {
  const ruta = useRuta();
  const [, seccion, param] = ruta.split('/');
  let pagina = <p>Página no encontrada. <a href="#/">Volver al inicio</a></p>;
  if (!seccion) pagina = <Inicio />;
  else if (seccion === 'ajustes') pagina = <Ajustes />;
  else if (seccion === 'nuevo' && param) pagina = <Nuevo estiloId={decodeURIComponent(param)} />;
  else if (seccion === 'p' && param) pagina = <PaginaProyecto key={param} id={decodeURIComponent(param)} />;
  return (
    <>
      <header className="barra">
        <a href="#/" className="logo">▶ Plataforma de vídeos</a>
        <nav>
          <a href="#/">Inicio</a>
          <a href="#/ajustes">Ajustes</a>
        </nav>
      </header>
      <main>{pagina}</main>
    </>
  );
}
