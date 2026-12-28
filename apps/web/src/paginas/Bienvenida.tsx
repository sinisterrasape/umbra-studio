import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Compas } from '../componentes/Logo';
import { copia, EN_PC } from '../lugar';
import { sonar } from '../sonido';
import type { EstiloResumen, Proyecto } from '../tipos';

/** Portada: nombre, lema, Empezar y tres cifras. Empezar (o Enter / Espacio) lleva a elegir estilo. */
export function Bienvenida({ conocidos }: { /** En la web y el celular, los proyectos ya se saben. */ conocidos?: { estado: string }[] }) {
  const [suyos, setProyectos] = useState<Proyecto[] | null>(null);
  const proyectos = conocidos ?? suyos;
  const [estilos, setEstilos] = useState<EstiloResumen[] | null>(() => copia('/api/estilos'));
  const yaArranco = useRef(false);

  useEffect(() => {
    if (!conocidos) api<Proyecto[]>('/api/proyectos').then(setProyectos, () => {});
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, () => {});
  }, []);

  const empezar = () => {
    if (yaArranco.current) return;
    yaArranco.current = true;
    sonar('moneda');
    window.setTimeout(() => (location.hash = '#/estilos'), 260);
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
      <Compas className="bienvenida-logo" />
      <h1>Umbra Studio</h1>
      <p className="firma">by ShadowYield Networks</p>
      <p className="lema">Vídeos por estilos a partir de una referencia</p>
      <button className="start" onClick={empezar} autoFocus>Empezar</button>
      {EN_PC && <p className="pista">Pulsa el botón, Enter o Espacio</p>}
      <div className="marcador">
        <a href="#/proyectos"><b>{proyectos?.length ?? 0}</b>Proyectos</a>
        <span><b>{proyectos?.filter((p) => p.estado === 'terminado').length ?? 0}</b>Terminados</span>
        <span><b>{estilos?.length ?? 0}</b>Estilos</span>
      </div>
    </section>
  );
}
