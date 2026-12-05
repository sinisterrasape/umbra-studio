import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { sonar } from '../sonido';
import type { EstiloResumen, Proyecto } from '../tipos';

const cifra = (n: number, ancho: number) => String(n).padStart(ancho, '0');

/** Pantalla de título: logo, lema, PRESS START y marcador. PRESS START (o Enter / Espacio) lleva a elegir estilo. */
export function Bienvenida() {
  const [proyectos, setProyectos] = useState<Proyecto[] | null>(null);
  const [estilos, setEstilos] = useState<EstiloResumen[] | null>(null);
  const [arrancando, setArrancando] = useState(false);
  const yaArranco = useRef(false);

  useEffect(() => {
    api<Proyecto[]>('/api/proyectos').then(setProyectos, () => {});
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, () => {});
  }, []);

  const empezar = () => {
    if (yaArranco.current) return;
    yaArranco.current = true;
    setArrancando(true);
    sonar('moneda');
    window.setTimeout(() => (location.hash = '#/estilos'), 550);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat || t.closest('input, textarea, select, button, a')) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); empezar(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  return (
    <section className="bienvenida" aria-label="Umbra Studio by ShadowYield Networks">
      <img src="/marca/logo.webp" alt="ShadowYield Networks" />
      <h1 className="bienvenida-titulo">Umbra Studio</h1>
      <p className="lema">Vídeos por estilos a partir de una referencia</p>
      <button className={`start ${arrancando ? 'destello' : 'parpadeo'}`} onClick={empezar} autoFocus>▶ Press start ◀</button>
      <p className="pista">Pulsa el botón, Enter o Espacio</p>
      <div className="marcador">
        <a href="#/estilos">Partidas<b>{cifra(proyectos?.length ?? 0, 3)}</b></a>
        <span>Hi-score<b>{cifra(proyectos?.filter((p) => p.estado === 'terminado').length ?? 0, 3)}</b></span>
        <span>Estilos<b>{cifra(estilos?.length ?? 0, 2)}</b></span>
      </div>
    </section>
  );
}
