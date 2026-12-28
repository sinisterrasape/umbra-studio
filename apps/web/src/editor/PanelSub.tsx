import { aspecto, cambiarSub, conAspecto, reloj, subsDe, type Base, type EstiloSub, type Montaje } from './modelo';
import type { Uso } from './usarEdicion';

/** Color con su botón de «el del estilo». */
export function Color({ nombre, valor, alCambiar, sin, porDefecto = '#ffffff' }: { nombre: string; valor?: string; alCambiar: (c: string | undefined) => void; sin?: string; porDefecto?: string }) {
  return (
    <div className="ed-color"><span>{nombre}</span>
      <input type="color" aria-label={nombre} value={valor?.startsWith('#') ? valor.slice(0, 7) : porDefecto} onChange={(e) => alCambiar(e.target.value)} />
      {sin && <button className="enlace" disabled={valor === undefined} onClick={() => alCambiar(undefined)}>{sin}</button>}
    </div>
  );
}
export function Deslizador({ nombre, valor, min, max, paso, alCambiar, texto }: { nombre: string; valor: number; min: number; max: number; paso: number; alCambiar: (v: number) => void; texto?: string }) {
  return <label className="ed-desliza"><span>{nombre}<b>{texto ?? valor}</b></span><input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => alCambiar(Number(e.target.value))} /></label>;
}

export function PanelSub({ u, b, m, n, todos, setTodos, alQuitar }: { u: Uso; b: Base; m: Montaje; n: number; todos: boolean; setTodos: (x: boolean) => void; alQuitar: () => void }) {
  const s = subsDe(m, b)[n];
  if (!s) return null;
  const e = conAspecto(m, s).estilo ?? {}, poner = (x: EstiloSub) => u.cambiar((q) => aspecto(q, b, n, x, todos), `aspecto-${Object.keys(x)}-${n}`);
  return (
    <>
      <h3>Subtítulo <small className="suave">{reloj(s.inicio)} – {reloj(s.fin)}</small></h3>
      <textarea rows={3} aria-label="Texto del subtítulo" value={s.texto} onChange={(x) => u.cambiar((q) => cambiarSub(q, b, n, { texto: x.target.value }), `texto-${n}`)} />
      <p className="suave ed-nota">Cambia lo que se lee, no lo que dice la voz.</p>
      {b.separables ? <>
        <label className="fila-ajuste">A todos los subtítulos<input type="checkbox" checked={todos} onChange={(x) => setTodos(x.target.checked)} /></label>
        <Deslizador nombre="Tamaño" valor={Math.round((e.escala ?? 1) * 100)} min={50} max={220} paso={5} texto={`${Math.round((e.escala ?? 1) * 100)} %`} alCambiar={(v) => poner({ escala: v / 100 })} />
        <Color nombre="Letra" valor={e.color} sin="La del estilo" alCambiar={(color) => poner({ color })} />
        <Color nombre="Fondo" valor={e.fondo} sin="El del estilo" porDefecto="#000000" alCambiar={(fondo) => poner({ fondo })} />
        <label className="fila-ajuste">Sin fondo<input type="checkbox" checked={e.fondo === 'no'} onChange={(x) => poner({ fondo: x.target.checked ? 'no' : undefined })} /></label>
        <p className="suave ed-nota">Para moverlo, arrástralo en el vídeo.</p>
        <button className="secundario" disabled={!e.dx && !e.dy && !e.escala && !e.color && !e.fondo} onClick={() => poner({ dx: undefined, dy: undefined, escala: undefined, color: undefined, fondo: undefined })}>Aspecto original</button>
      </> : <>
        <p className="aviso ed-nota">En este estilo el subtítulo va dibujado dentro de la imagen: se cambia el texto y el momento, pero no el sitio ni el color.</p>
        <button className="secundario" disabled={u.ocupado} onClick={async () => { await u.guardar(); await u.pedir('montar', { formato: b.formato }); }}>Ver el cambio en la imagen</button>
      </>}
      <button className="borrar" onClick={alQuitar}>Quitar subtítulo</button>
    </>
  );
}
