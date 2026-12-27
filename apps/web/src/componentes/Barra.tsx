// Barra flotante de abajo, la misma en el PC y en la web. La píldora azul se desliza hasta la sección abierta.
import { useLayoutEffect, useRef, type ReactNode } from 'react';

const TRAZOS = {
  inicio: 'M3 11.5 12 4l9 7.5M5.5 9.7V19a1 1 0 0 0 1 1H10v-5.5h4V20h3.5a1 1 0 0 0 1-1V9.7',
  estilos: 'M5.5 4H9a1.5 1.5 0 0 1 1.5 1.5V9A1.5 1.5 0 0 1 9 10.5H5.5A1.5 1.5 0 0 1 4 9V5.5A1.5 1.5 0 0 1 5.5 4ZM15 4h3.5A1.5 1.5 0 0 1 20 5.5V9a1.5 1.5 0 0 1-1.5 1.5H15A1.5 1.5 0 0 1 13.5 9V5.5A1.5 1.5 0 0 1 15 4ZM5.5 13.5H9a1.5 1.5 0 0 1 1.5 1.5v3.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5V15a1.5 1.5 0 0 1 1.5-1.5ZM15 13.5h3.5A1.5 1.5 0 0 1 20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5Z',
  tendencias: 'M3.5 17 9 11l4 4 7.5-8.5M15 6.5h5.5V12',
  publisher: 'M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM10 9v6l5-3Z',
  voces: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 10.5V11a6.5 6.5 0 0 0 13 0v-.5M12 17.5V21M8.5 21h7',
  personas: 'M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM2.5 20v-1.5a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4V20M16 4.7a3.5 3.5 0 0 1 0 6.6M21.5 20v-1.5a4 4 0 0 0-3-3.85',
  ajustes: 'M4 7h9M17 7h3M15 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM4 17h3M11 17h9M9 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  videos: 'M5 4h14a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5 4ZM8 4v16M16 4v16M3.5 12h17M3.5 8H8M3.5 16H8M16 8h4.5M16 16h4.5',
  nuevo: 'M12 5v14M5 12h14',
  pc: 'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 20h8M12 16v4',
};
export const Icono = ({ de }: { de: keyof typeof TRAZOS }) => (
  <svg className="icono-barra" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAZOS[de]} /></svg>
);

export interface Destino { ruta: string; nombre: string; icono: ReactNode; aqui: boolean; extra?: ReactNode }
export function Barra({ destinos }: { destinos: Destino[] }) {
  const nav = useRef<HTMLElement>(null);
  const actual = destinos.find((d) => d.aqui)?.ruta;
  useLayoutEffect(() => {
    const n = nav.current!;
    const poner = () => {
      const a = n.querySelector<HTMLElement>('[aria-current]');
      n.style.setProperty('--x', `${a?.offsetLeft ?? 0}px`);
      n.style.setProperty('--ancho', `${a?.offsetWidth ?? 0}px`);
    };
    poner();
    const o = new ResizeObserver(poner);
    o.observe(n);
    return () => o.disconnect();
  }, [actual, destinos.length]);
  return (
    <nav className="flotante cristal" aria-label="Secciones" ref={nav}>
      <span className="pildora" aria-hidden="true" />
      {destinos.map((d) => <a key={d.ruta} href={`#${d.ruta}`} aria-current={d.aqui ? 'page' : undefined}>{d.icono}<span>{d.nombre}</span>{d.extra}</a>)}
    </nav>
  );
}
