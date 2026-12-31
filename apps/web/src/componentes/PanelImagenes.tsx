import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { sonar } from '../sonido';
import type { DetalleProyecto, Fase, ImagenPedida } from '../tipos';
import { Fallo } from './Fallo';

const FLOW = 'https://labs.google/fx/tools/flow';
const TIPO: Record<string, string> = { fondo: 'Fondo', personaje: 'Personaje', objeto: 'Objeto' };

/** Copia texto aunque el navegador no permita el portapapeles moderno (p. ej. al abrir Umbra por la IP del PC). */
async function copiar(texto: string) {
  try { await navigator.clipboard.writeText(texto); } catch {
    const t = document.createElement('textarea');
    t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.append(t); t.select();
    const bien = document.execCommand('copy'); t.remove();
    if (!bien) throw new Error('No se pudo copiar: abre «Ver prompt» y cópialo a mano');
  }
}

/** Imágenes que el usuario genera a mano: prompt para copiar, referencias para adjuntar y hueco donde soltar el resultado. */
export function PanelImagenes({ d, f, archivo, recargar }: { d: DetalleProyecto; f: Fase; archivo: (ruta: string, descargar?: boolean) => string; recargar: () => Promise<unknown> | void }) {
  const xs = f.imagenes ?? [];
  const listas = xs.filter((x) => x.estado === 'lista').length;
  const [subiendo, setSubiendo] = useState<string[]>([]);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const base = `/api/proyectos/${encodeURIComponent(d.proyecto.id)}/fases/${encodeURIComponent(f.nombre)}/imagenes`;
  const fallo = (id: string, e: unknown) => { setErrores((v) => ({ ...v, [id]: e instanceof Error ? e.message : String(e) })); sonar('error'); };

  // De una en una: se pueden soltar varias seguidas sin esperar.
  const enviar = (x: ImagenPedida, a?: File) => {
    setErrores(({ [x.id]: _, ...v }) => v);
    if (a && !/\.(jpe?g|png|webp)$/i.test(a.name)) return fallo(x.id, new Error('Usa una imagen JPG, PNG o WebP'));
    setSubiendo((v) => [...v, x.id]);
    cola.current = cola.current.then(async () => {
      try {
        await (a ? api(`${base}/${x.id}`, { method: 'PUT', body: a, headers: { 'x-nombre': encodeURIComponent(a.name) } }) : postJson(`${base}/${x.id}`, {}));
        sonar('ok');
        await recargar();
      } catch (e) { fallo(x.id, e); }
      setSubiendo((v) => { const i = v.indexOf(x.id); return v.filter((_, j) => j !== i); });
    });
  };

  const comunes = [...new Map(xs.flatMap((x) => x.referencias).filter((r) => !r.imagen && r.archivo).map((r) => [r.archivo!, r])).values()];
  async function descargarTodas() {
    for (const r of comunes) {
      const a = document.createElement('a');
      a.href = archivo(r.archivo!, true); a.download = r.archivo!.split('/').pop()!; a.click();
      await new Promise((s) => setTimeout(s, 400));
    }
  }
  // Con la prueba ya hecha, cambiar una imagen no la rehace sola: se ofrece repetirla (sin gastar uso de la IA).
  const actual = d.fases.find((x) => x.nombre === d.proyecto.fase_actual);
  const repetible = actual && xs.some((x) => x.subida && x.subida > (actual.actualizado ?? '')) && actual.nombre !== f.nombre && ['esperando', 'error', 'interrumpida'].includes(actual.estado) && !!actual.etapa && actual.etapa !== 'claude';

  return (
    <div className="imagenes">
      <div className="img-cab">
        <b>{listas} de {xs.length} listas</b>
        <a className="boton" href={FLOW} target="_blank" rel="noreferrer">↗ Abrir Google Flow</a>
        {comunes.length > 0 && <button className="secundario" onClick={descargarTodas}>⬇ Descargar referencias</button>}
      </div>
      {f.imagenesEditables && (
        <details className="documento" open={!listas}>
          <summary>? Cómo se hace</summary>
          <ol className="img-pasos">
            <li>Pulsa «Descargar referencias» y abre Google Flow con tu cuenta de Google. Crea un proyecto y elige <b>imagen</b> (Nano Banana), <b>1 resultado</b>.</li>
            <li>En cada imagen de abajo: elige en Flow el <b>formato</b> que indica, adjunta sus <b>referencias</b>, pega el <b>prompt</b> y genera.</li>
            <li>Descárgala (mejor en <b>2K</b>) y suéltala en su hueco. Umbra la revisa, le quita el fondo magenta y te enseña cómo queda.</li>
          </ol>
        </details>
      )}
      {xs.map((x, i) => (
        <Tarjeta key={x.id} n={i + 1} x={x} editable={f.imagenesEditables && (!d.trabajando || subiendo.length > 0)} ocupada={subiendo.includes(x.id)} error={errores[x.id]}
          archivo={archivo} enviar={(a) => enviar(x, a)} fallo={(e) => fallo(x.id, e)} />
      ))}
      {repetible && (
        <p className="acciones">
          <button disabled={d.trabajando || subiendo.length > 0} onClick={() => postJson(`/api/proyectos/${d.proyecto.id}/repetir`, {}).then(() => recargar(), (e) => fallo('', e))}>↻ Rehacer «{actual.titulo}»</button>
        </p>
      )}
      {errores[''] && <p className="error">{errores['']}</p>}
    </div>
  );
}

function Tarjeta({ n, x, editable, ocupada, error, archivo, enviar, fallo }: {
  n: number; x: ImagenPedida; editable: boolean; ocupada: boolean; error?: string;
  archivo: (ruta: string, descargar?: boolean) => string; enviar: (a?: File) => void; fallo: (e: unknown) => void;
}) {
  const [encima, setEncima] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [version, setVersion] = useState(() => Date.now());
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!ocupada) setVersion(Date.now()); }, [ocupada]);
  const soltar = (a?: File | null) => { if (a && editable) enviar(a); };
  return (
    <article className={`img-tarjeta i-${x.estado}`}>
      <header>
        <b>{n}. {x.titulo}</b>
        <span className="img-datos">{TIPO[x.tipo] ?? x.tipo} · formato <b>{x.formato}</b>{x.poses.length > 1 ? ` · ${x.poses.length} poses` : ''}</span>
        <span className="img-estado">{ocupada ? '… revisando' : x.estado === 'lista' ? '✔ lista' : x.estado === 'cambiada' ? '! prompt nuevo' : '□ falta'}</span>
      </header>
      {x.uso && <p className="suave">Se usa en: {x.uso}</p>}
      <div className="img-cuerpo">
        <div>
          {x.referencias.length > 0 && (
            <div className="img-refs">
              <span className="suave">Adjunta en Flow:</span>
              {x.referencias.map((r) => r.archivo
                ? <a key={r.titulo} href={archivo(r.archivo, true)} title={`Descargar ${r.titulo}`}><img src={archivo(r.archivo)} alt="" loading="lazy" /><span>⬇ {r.titulo}</span></a>
                : <span key={r.titulo} className="aviso">Haz antes «{r.titulo}»: es su referencia</span>)}
            </div>
          )}
          <p className="acciones">
            <button className={x.estado === 'lista' ? 'secundario' : ''} onClick={() => copiar(x.prompt).then(() => { setCopiado(true); sonar('ok'); setTimeout(() => setCopiado(false), 1800); }, fallo)}>{copiado ? '✔ Copiado' : '▤ Copiar prompt'}</button>
          </p>
          <details className="img-prompt"><summary className="suave">Ver prompt</summary><pre>{x.prompt}</pre></details>
        </div>
        <div>
          {x.archivos.length > 0 && <div className="img-vista">{x.archivos.map((a) => <img key={a} src={`${archivo(a)}&v=${version}`} alt={x.titulo} />)}</div>}
          {editable && (
            <div className={`zona ${encima ? 'activa' : ''}`} role="button" tabIndex={0} aria-label={`Subir ${x.titulo}`} onClick={() => !ocupada && input.current?.click()}
              onKeyDown={(e) => { if (!ocupada && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
              onDrop={(e) => { e.preventDefault(); setEncima(false); if (!ocupada) soltar(e.dataTransfer.files[0]); }}>
              {ocupada ? 'Revisando la imagen…' : x.archivos.length ? 'Cambiar: arrastra otra o pulsa' : 'Arrastra aquí la imagen o pulsa para elegirla'}
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onClick={(e) => e.stopPropagation()} onChange={(e) => { soltar(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          )}
          {x.estado === 'cambiada' && editable && <p className="aviso">El prompt cambió después de subirla. Genera otra o <button className="secundario" disabled={ocupada} onClick={() => enviar()}>usa la que ya está</button></p>}
        </div>
      </div>
      {x.avisos.map((a) => <p key={a} className="suave">ⓘ {a}</p>)}
      {error && <Fallo texto={error} />}
    </article>
  );
}
