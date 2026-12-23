import { tamano, type Espacio } from './api';

/** Lo que queda de los 10 GB que comparten todos. */
export function Almacen({ espacio: s }: { espacio: Espacio }) {
  const parte = Math.min(1, 1 - s.libre / s.total);
  const n = s.usado ? Math.max(1, Math.round(parte * 20)) : 0;
  return (
    <section className={`n-almacen ${s.lleno ? 'lleno' : ''}`}>
      <div className="n-almacen-fila">
        <span>Quedan <b>{tamano(s.libre)}</b> de {tamano(s.total)} para vídeos</span>
        <span className="bloques" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < n ? (s.lleno ? 'mal' : parte > 0.75 ? 'espera' : 'lleno') : ''} />)}</span>
      </div>
      {s.lleno && <p role="alert"><b>Almacén lleno.</b> Descarga y borra vídeos para continuar. Los originales siguen en el PC.</p>}
    </section>
  );
}
