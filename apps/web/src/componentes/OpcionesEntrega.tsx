// Qué se fabrica en cada vídeo: formatos (vídeo largo 16:9 / Short 9:16), idioma y voz del narrador (con
// muestras de ~10 s) e idiomas adicionales para el ZIP, eligiendo en cada uno qué lleva. Un estilo sin narrador
// (estilo.json → "narrador": false) no muestra idioma ni voces; sus opciones propias («opciones») van al final.
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { CampoOpcion, Catalogo, EstiloResumen, Extra, Idioma, OpcionesEntrega, RespuestaVoces } from '../tipos';
import { CatalogoVoces, cargarVoces, urlMuestra } from './CatalogoVoces';
import { ElegirPersonajes } from '../casting/ElegirPersonajes';
import { EN_PC } from '../lugar';
import { useReproductor } from './reproductor';
import { Fallo } from './Fallo';

let catalogo: Promise<Catalogo> | null = null;
export const cargarCatalogo = () => (catalogo ??= api<Catalogo>('/api/idiomas'));
export function useCatalogo() {
  const [c, setC] = useState<Catalogo | null>(null);
  useEffect(() => { cargarCatalogo().then(setC, () => (catalogo = null)); }, []);
  return c;
}

/** Catálogo completo y voces clonadas (se vuelve a pedir al montar: puede haber un clon nuevo). */
function useVoces() {
  const [d, setD] = useState<RespuestaVoces | null>(null);
  useEffect(() => { cargarVoces(true).then(setD, () => {}); }, []);
  return d;
}

const COLUMNAS: { clave: keyof Extra; titulo: string; ayuda: string; formato?: 'horizontal' | 'vertical' }[] = [
  { clave: 'horizontal', titulo: 'Audio vídeo largo', ayuda: 'Pista de audio doblada del vídeo largo (16:9)', formato: 'horizontal' },
  { clave: 'vertical', titulo: 'Audio Short', ayuda: 'Pista de audio doblada del Short (9:16)', formato: 'vertical' },
  { clave: 'subtitulos', titulo: 'Subtítulos', ayuda: 'Subtítulos .srt de los formatos elegidos' },
  { clave: 'metadatos', titulo: 'Metadatos', ayuda: 'Título, descripción, capítulos, hashtags y tags' },
];
const NADA: Extra = { horizontal: false, vertical: false, subtitulos: false, metadatos: false };

/** Texto de un valor de una opción propia del estilo. */
export const textoValor = (c: CampoOpcion, v: string | number | undefined) =>
  c.tipo === 'enlace' ? String(v || 'ninguna')
    : c.tipo === 'seleccion' ? c.valores?.find((x) => x.valor === v)?.texto ?? String(v ?? '—')
    : c.tipo === 'reparto' ? `${Math.round(Number(v ?? 0))} % ${(c.partes?.[0] ?? '').toLowerCase()} · ${100 - Math.round(Number(v ?? 0))} % ${(c.partes?.[1] ?? '').toLowerCase()}`
    : c.sugerencias?.find((x) => x.valor === v)?.texto ?? `${v ?? '—'}${c.unidad ? ` ${c.unidad}` : ''}`;

/** Cuántas unidades salen con un campo «segundos por unidad» (igual que totalDe en el servidor). */
function totalDe(c: CampoOpcion, o: OpcionesEntrega): number | null {
  if (!c.total) return null;
  const seg = (['horizontal', 'vertical'] as const).reduce((n, f) => n + (o[f] && c.total!.de[f] ? Number(o.estilo?.[c.total!.de[f]!] ?? 0) : 0), 0);
  const cada = Number(o.estilo?.[c.id]);
  return cada > 0 && seg > 0 ? Math.max(1, Math.round(seg / cada)) : null;
}

/** Opciones por defecto para un estilo: las del catálogo más los valores por defecto de sus campos. */
export function porDefectoDe(cat: Catalogo, e?: Pick<EstiloResumen, 'entrega' | 'opciones'> | null): OpcionesEntrega {
  const formatos = e?.entrega?.formatos ?? ['horizontal', 'vertical'];
  const o = { ...cat.porDefecto, horizontal: cat.porDefecto.horizontal && formatos.includes('horizontal'), vertical: formatos.includes('vertical') && (cat.porDefecto.vertical || !formatos.includes('horizontal')) };
  return e?.opciones?.length ? { ...o, estilo: Object.fromEntries(e.opciones.map((c) => [c.id, c.por_defecto])) } : o;
}

/** Texto corto de lo que se va a fabricar (para la cabecera del proyecto y la confirmación). */
export function resumen(o: OpcionesEntrega, cat: Catalogo | null, narrador = true, campos: CampoOpcion[] = []): string {
  const nombre = (c: string) => cat?.idiomas.find((i) => i.codigo === c)?.nombre ?? c;
  const nombreVoz = cat?.idiomas.flatMap((i) => i.voces).find((v) => v.id === o.voz)?.nombre ?? (o.voz.startsWith('clon-') ? 'clonada' : o.voz.replace(/^\w+-\w+-|(Multilingual|Expressive)?Neural$/g, ''));
  const formatos = [o.horizontal && 'vídeo largo 16:9', o.vertical && 'Short 9:16'].filter(Boolean).join(' + ');
  const extras = Object.keys(o.extras).map(nombre);
  const propias = campos.map((c) => { const n = totalDe(c, o); return n ? `${n} ${c.total!.nombre}` : textoValor(c, o.estilo?.[c.id]); });
  const partes = narrador ? [formatos, `${nombre(o.idioma)}, voz ${nombreVoz}`, extras.length ? `+ ${extras.join(', ')}` : 'sin idiomas adicionales'] : [formatos, 'sin narrador'];
  return [...partes, ...propias, ...(o.personajes?.length ? [`con ${o.personajes.map((p) => p.nombre).join(', ')}`] : [])].join(' · ');
}

export function OpcionesEntregaEditor({ valor, onChange, formatos = ['horizontal', 'vertical'], desactivado, narrador = true, campos = [], personajes = false }: {
  valor: OpcionesEntrega; onChange: (o: OpcionesEntrega) => void; formatos?: string[]; desactivado?: boolean;
  narrador?: boolean; campos?: CampoOpcion[]; personajes?: false | 'figura' | 'texto';
}) {
  const cat = useCatalogo();
  if (!cat) return <p className="suave">Cargando idiomas y voces…</p>;
  const principal = cat.idiomas.find((i) => i.codigo === valor.idioma) ?? cat.idiomas[0];
  const otros = cat.idiomas.filter((i) => i.codigo !== principal.codigo);
  const conGente = EN_PC && !!personajes, ultimo = campos.length + (narrador ? 4 : 2);
  const cambiar = (o: Partial<OpcionesEntrega>) => onChange(limpiar({ ...valor, ...o }));

  const ponerIdioma = (codigo: string) => {
    const i = cat.idiomas.find((x) => x.codigo === codigo)!;
    const { [codigo]: _, ...extras } = valor.extras;
    cambiar({ idioma: codigo, voz: valor.voz.startsWith('clon-') ? valor.voz : i.voces[0].id, extras });
  };
  const ponerExtra = (codigo: string, clave: keyof Extra, v: boolean) =>
    cambiar({ extras: { ...valor.extras, [codigo]: { ...(valor.extras[codigo] ?? NADA), [clave]: v } } });
  const todoUno = (codigo: string, v: boolean) =>
    cambiar({ extras: { ...valor.extras, [codigo]: { horizontal: v && valor.horizontal, vertical: v && valor.vertical, subtitulos: v, metadatos: v } } });
  const todo = (v: boolean) =>
    cambiar({ extras: v ? Object.fromEntries(otros.map((i) => [i.codigo, { horizontal: valor.horizontal, vertical: valor.vertical, subtitulos: true, metadatos: true }])) : {} });
  const lleno = (e?: Extra) => !!e && e.subtitulos && e.metadatos && (!valor.horizontal || e.horizontal) && (!valor.vertical || e.vertical);
  const todoMarcado = otros.every((i) => lleno(valor.extras[i.codigo]));

  return (
    <fieldset className="opciones" disabled={desactivado}>
      <h3>1 · Formatos a fabricar</h3>
      <div className="formatos">
        {formatos.includes('horizontal') && (
          <button type="button" className={`formato ${valor.horizontal ? 'sel' : ''}`} aria-pressed={valor.horizontal} onClick={() => cambiar({ horizontal: !valor.horizontal })}>
            <span className="marco h" /> <span>Vídeo largo<br /><small>horizontal 16:9</small></span>
          </button>
        )}
        {formatos.includes('vertical') && (
          <button type="button" className={`formato ${valor.vertical ? 'sel' : ''}`} aria-pressed={valor.vertical} onClick={() => cambiar({ vertical: !valor.vertical })}>
            <span className="marco v" /> <span>Short<br /><small>vertical 9:16</small></span>
          </button>
        )}
      </div>
      {!valor.horizontal && !valor.vertical && <p className="error">Elige al menos un formato.</p>}

      {narrador ? <>
      <h3>2 · Idioma y voz del narrador</h3>
      <select value={principal.codigo} onChange={(e) => ponerIdioma(e.target.value)}>
        {cat.idiomas.map((i) => <option key={i.codigo} value={i.codigo}>{i.nombre}</option>)}
      </select>
      <Voces idioma={principal} idiomas={cat.idiomas} voz={valor.voz} onVoz={(voz) => cambiar({ voz })} />

      <h3>3 · Idiomas adicionales en el ZIP</h3>
      <p className="suave">Marca solo lo que necesites: cada doblaje suma tiempo de trabajo. Los textos dentro del vídeo quedan en el idioma principal.</p>
      <p>
        <button type="button" className="secundario" onClick={() => todo(!todoMarcado)}>{todoMarcado ? 'Quitar todo' : 'Escoger todo'}</button>
      </p>
      <div className="tabla-scroll">
        <table className="tabla extras">
          <thead>
            <tr><th>Idioma</th>{COLUMNAS.map((c) => <th key={c.clave} title={c.ayuda}>{c.titulo}</th>)}<th>Todo</th></tr>
          </thead>
          <tbody>
            {otros.map((i) => {
              const e = valor.extras[i.codigo] ?? NADA;
              return (
                <tr key={i.codigo} className={valor.extras[i.codigo] ? 'activo' : ''}>
                  <td>{i.nombre}</td>
                  {COLUMNAS.map((c) => {
                    const off = !!c.formato && !valor[c.formato];
                    return (
                      <td key={c.clave} title={off ? `No eliges ${c.formato === 'horizontal' ? 'vídeo largo' : 'Short'}` : c.ayuda}>
                        <input type="checkbox" aria-label={`${i.nombre}: ${c.titulo}`} disabled={off} checked={!off && e[c.clave]} onChange={(x) => ponerExtra(i.codigo, c.clave, x.target.checked)} />
                      </td>
                    );
                  })}
                  <td><input type="checkbox" aria-label={`${i.nombre}: todo`} checked={lleno(valor.extras[i.codigo])} onChange={(x) => todoUno(i.codigo, x.target.checked)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </> : null}
      {campos.map((c, n) => (
        <Campo key={c.id} n={n + (narrador ? 4 : 2)} campo={c} valor={valor.estilo?.[c.id] ?? c.por_defecto} total={totalDe(c, valor)}
          onChange={(v) => onChange({ ...valor, estilo: { ...(valor.estilo ?? {}), [c.id]: v } })} />
      ))}
      {conGente && <><h3>{ultimo} · Personajes (opcional)</h3><ElegirPersonajes valor={valor.personajes ?? []} onChange={(x) => onChange({ ...valor, personajes: x })} tipo={personajes} /></>}
      <h3>{ultimo + (conGente ? 1 : 0)} · Recomendaciones (opcional)</h3>
      <p className="suave">Cuéntale a Umbra cómo lo quieres: tono, público, colores, qué destacar o qué evitar. Se tendrá en cuenta en todas las fases.</p>
      <textarea rows={4} maxLength={3000} aria-label="Recomendaciones" value={valor.recomendaciones ?? ''}
        placeholder="Ej.: Empieza con una pregunta, usa ejemplos de Colombia y que el final invite a comentar."
        onChange={(e) => onChange({ ...valor, recomendaciones: e.target.value })} />
      <p className="suave">Se fabricará: <b>{resumen(valor, cat, narrador, campos)}</b></p>
    </fieldset>
  );
}

/** Una opción propia del estilo: botones para una selección; número con botones rápidos para un número. */
function Campo({ n, campo: c, valor, total, onChange }: { n: number; campo: CampoOpcion; valor: string | number; total: number | null; onChange: (v: string | number) => void }) {
  if (c.tipo === 'enlace') return (
    <>
      <h3>{n} · {c.titulo}</h3>
      {c.ayuda && <p className="suave">{c.ayuda}</p>}
      <input id={`campo-${c.id}`} type="url" aria-label={c.titulo} value={valor} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => onChange(e.target.value)} />
      {!enlaceOk(valor) && <p className="error">Usa el enlace de un vídeo de YouTube o déjalo vacío.</p>}
    </>
  );
  if (c.tipo === 'reparto') return <Reparto n={n} campo={c} valor={Number(valor)} onChange={onChange} />;
  const fuera = c.tipo === 'numero' && (!Number.isFinite(Number(valor)) || (c.min !== undefined && Number(valor) < c.min) || (c.max !== undefined && Number(valor) > c.max));
  return (
    <>
      <h3>{n} · {c.titulo}</h3>
      {c.ayuda && <p className="suave">{c.ayuda}</p>}
      <div className="formatos" role={c.tipo === 'seleccion' ? 'radiogroup' : undefined} aria-label={c.titulo}>
        {(c.tipo === 'seleccion' ? c.valores ?? [] : c.sugerencias ?? []).map((x) => (
          <button key={x.valor} type="button" className={`formato ${valor === x.valor ? 'sel' : ''}`} aria-pressed={valor === x.valor} onClick={() => onChange(x.valor)}>
            {x.texto}
          </button>
        ))}
      </div>
      {c.tipo === 'numero' && (
        <p>
          <label>A medida{c.unidad ? ` (${c.unidad})` : ''}{' '}
            <input type="number" className="numero" min={c.min} max={c.max} value={valor} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
          </label>
          {fuera && <span className="error"> Entre {c.min ?? '—'} y {c.max ?? '—'}{c.unidad ? ` ${c.unidad}` : ''}.</span>}
        </p>
      )}
      {c.total && total !== null && !fuera && (
        <p><b>Total: {total} {c.total.nombre}</b>
          <span className="suave"> · {Math.round(600 / Number(valor)) / 10} por minuto, unos {valor} s cada una
            {c.total.al_dia ? ` · gratis: ${total <= c.total.al_dia ? 'caben en un día' : `unos ${Math.ceil(total / c.total.al_dia)} días (${c.total.al_dia} al día)`}` : ''}</span></p>
      )}
    </>
  );
}

/**
 * Reparto: un deslizador 0–100 % y una barra partida en dos colores que se mueve en vivo (p. ej. 25 % música ·
 * 75 % naturaleza), con una frase que explica el valor elegido. A 0 % o 100 % una de las partes desaparece.
 */
function Reparto({ n, campo: c, valor, onChange }: { n: number; campo: CampoOpcion; valor: number; onChange: (v: number) => void }) {
  const v = Number.isFinite(valor) ? Math.max(0, Math.min(100, Math.round(valor))) : 0;
  const [a, b] = c.partes ?? ['A', 'B'];
  const frase = c.frases?.find((f) => v <= f.hasta)?.texto;
  return (
    <>
      <h3>{n} · {c.titulo}</h3>
      {c.ayuda && <p className="suave">{c.ayuda}</p>}
      <div className="reparto">
        <input type="range" min={0} max={100} step={1} value={v} aria-label={`${c.titulo}: ${a}`} aria-valuetext={`${v} % ${a}, ${100 - v} % ${b}`}
          onChange={(e) => onChange(Number(e.target.value))} />
        <div className="barra-reparto" aria-hidden="true">
          <div className="parte-a" style={{ width: `${v}%` }}>{v >= 12 && <span>♪ {v} %</span>}</div>
          <div className="parte-b" style={{ width: `${100 - v}%` }}>{100 - v >= 12 && <span>{100 - v} % {b.toLowerCase()}</span>}</div>
        </div>
        <p className="suave">{v} % {a.toLowerCase()} · {100 - v} % {b.toLowerCase()}{frase ? ` — ${frase}` : ''}</p>
      </div>
    </>
  );
}

const enlaceOk = (v: string | number) => !String(v).trim() || /(youtu\.be\/|youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/|embed\/))[\w-]{11}/i.test(String(v));
/** ¿Los valores de las opciones propias son válidos? (para desactivar el botón de crear o guardar) */
export const camposOk = (o: OpcionesEntrega, campos: CampoOpcion[] = []) => campos.every((c) => {
  const v = o.estilo?.[c.id] ?? c.por_defecto;
  if (c.tipo === 'enlace') return enlaceOk(v);
  if (c.tipo === 'seleccion') return !!c.valores?.some((x) => x.valor === v);
  const x = Number(v);
  if (c.tipo === 'reparto') return Number.isFinite(x) && x >= 0 && x <= 100;
  return v !== '' && Number.isFinite(x) && (c.min === undefined || x >= c.min) && (c.max === undefined || x <= c.max);
});

/** Quita lo que ya no aplica (audio de un formato no elegido, idiomas sin nada marcado). */
function limpiar(o: OpcionesEntrega): OpcionesEntrega {
  const extras: Record<string, Extra> = {};
  for (const [c, e] of Object.entries(o.extras)) {
    if (c === o.idioma) continue;
    const x = { ...e, horizontal: e.horizontal && o.horizontal, vertical: e.vertical && o.vertical };
    if (x.horizontal || x.vertical || x.subtitulos || x.metadatos) extras[c] = x;
  }
  return { ...o, extras };
}

/** Las voces recomendadas del idioma, las clonadas y la elegida; el catálogo entero, con sus filtros, a un clic. */
function Voces({ idioma, idiomas, voz, onVoz }: { idioma: Idioma; idiomas: Idioma[]; voz: string; onVoz: (v: string) => void }) {
  const datos = useVoces();
  const [todas, setTodas] = useState(false);
  const r = useReproductor();
  const cortas = [...idioma.voces];
  for (const c of datos?.clones ?? []) cortas.push({ id: c.id, nombre: c.nombre, genero: c.genero, acento: 'voz clonada' });
  const elegida = datos?.voces.find((v) => v.id === voz);
  if (elegida && !cortas.some((v) => v.id === voz)) cortas.unshift(elegida);
  const enIdioma = (datos?.voces.filter((v) => v.idiomas.includes(idioma.codigo)).length ?? 0) + (datos?.clones.length ?? 0);

  return (
    <>
      <div className="voces" role="radiogroup" aria-label={`Voces en ${idioma.nombre}`}>
        {cortas.map((v) => (
          <div key={v.id} className={`voz ${voz === v.id ? 'sel' : ''}`} role="radio" aria-checked={voz === v.id} tabIndex={0}
            onClick={() => onVoz(v.id)} onKeyDown={(e) => e.target === e.currentTarget && (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), onVoz(v.id))}>
            <span className="voz-nombre">{v.nombre}</span>
            <small className="suave">{v.genero} · {v.acento}</small>
            <button type="button" className="secundario" onClick={(e) => { e.stopPropagation(); void r.escuchar(v.id, urlMuestra(v.id, idioma.codigo)); }}>{r.texto(v.id)}</button>
          </div>
        ))}
      </div>
      {r.error && <Fallo texto={r.error} />}
      {voz.startsWith('clon-') && <p className="suave">Tu voz clonada se genera en este PC: calcula unos 3 minutos por cada minuto de narración. Los doblajes a otros idiomas usan las voces de Microsoft.</p>}
      {datos && <p><button type="button" className="secundario" aria-expanded={todas} onClick={() => { r.parar(); setTodas(!todas); }}>{todas ? 'Cerrar el catálogo' : `Ver las ${enIdioma} voces`}</button></p>}
      {datos && todas && <CatalogoVoces key={idioma.codigo} datos={datos} idiomas={idiomas} idiomaFijo={idioma.codigo} elegida={voz} onElegir={onVoz} />}
    </>
  );
}
