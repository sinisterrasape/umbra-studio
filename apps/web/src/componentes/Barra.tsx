// Barra flotante de abajo, la misma en el PC y en la web. En pantallas estrechas solo se ven los iconos: caben todos. La píldora azul se desliza hasta la sección abierta.
import { useLayoutEffect, useRef, type ReactNode } from 'react';

const TRAZOS = {
  inicio: 'M3 11.5 12 4l9 7.5M5.5 9.7V19a1 1 0 0 0 1 1H10v-5.5h4V20h3.5a1 1 0 0 0 1-1V9.7',
  oficina: 'M3 12.5h18M5 12.5V20M19 12.5V20M7.5 4h9a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM12 10.5v2',
  proyectos: 'M3.5 7.5v10A1.5 1.5 0 0 0 5 19h14a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 19 8h-7l-2-2.5H5A1.5 1.5 0 0 0 3.5 7v.5M3.5 11.5h17',
  estilos: 'M5.5 4H9a1.5 1.5 0 0 1 1.5 1.5V9A1.5 1.5 0 0 1 9 10.5H5.5A1.5 1.5 0 0 1 4 9V5.5A1.5 1.5 0 0 1 5.5 4ZM15 4h3.5A1.5 1.5 0 0 1 20 5.5V9a1.5 1.5 0 0 1-1.5 1.5H15A1.5 1.5 0 0 1 13.5 9V5.5A1.5 1.5 0 0 1 15 4ZM5.5 13.5H9a1.5 1.5 0 0 1 1.5 1.5v3.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5V15a1.5 1.5 0 0 1 1.5-1.5ZM15 13.5h3.5A1.5 1.5 0 0 1 20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5Z',
  casting: 'M4 10.5h16V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18ZM4 10.5 3.3 7.3 18.8 3.8l.8 3.3ZM7.7 6.3l2.4 2.7M12.5 5.2l2.4 2.7M4 13.8h16',
  productos: 'M12 6.5C10 5 7.500 4.500 4 4.700v13.500c3.500-.2 6 .3 8 1.800 2-1.500 4.500-2 8-1.800V4.700C16.500 4.500 14 5 12 6.500ZM12 6.500V20',
  tendencias: 'M3.5 17 9 11l4 4 7.5-8.5M15 6.5h5.5V12',
  publisher: 'M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM10 9v6l5-3Z',
  voces: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 10.5V11a6.5 6.5 0 0 0 13 0v-.5M12 17.5V21M8.5 21h7',
  personas: 'M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM2.5 20v-1.5a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4V20M16 4.7a3.5 3.5 0 0 1 0 6.6M21.5 20v-1.5a4 4 0 0 0-3-3.85',
  ajustes: 'M4 7h9M17 7h3M15 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM4 17h3M11 17h9M9 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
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
      {destinos.map((d) => <a key={d.ruta} href={`#${d.ruta}`} aria-label={d.nombre} title={d.nombre} aria-current={d.aqui ? 'page' : undefined}>{d.icono}<span>{d.nombre}</span>{d.extra}</a>)}
    </nav>
  );
}
