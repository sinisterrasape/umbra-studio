import { useEffect, useState } from 'react';
import { Ajustes } from './paginas/Ajustes';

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
  let pagina = <p>Página no encontrada.</p>;
  if (ruta === '/' || ruta === '/ajustes') pagina = <Ajustes />;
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
