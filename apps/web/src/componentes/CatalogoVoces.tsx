// Catálogo de voces con filtros. Se usa en la página Voces y, con «onElegir», para escoger el narrador de un vídeo
// (entonces el idioma lo fija el vídeo y cada tarjeta se puede elegir).
import { useMemo, useState } from 'react';
import { api } from '../api';
import type { Clon, Idioma, RespuestaVoces, VozCatalogo } from '../tipos';
import { useReproductor } from './reproductor';
import { Fallo } from './Fallo';

let pedido: Promise<RespuestaVoces> | null = null;
export const cargarVoces = (otraVez = false) => {
  if (otraVez) pedido = null;
  return (pedido ??= api<RespuestaVoces>('/api/voces').catch((e) => { pedido = null; throw e; }));
};
/** Una voz recién clonada se puede elegir ya como narrador. */
export const recordarVoces = (d: RespuestaVoces) => { pedido = Promise.resolve(d); };
export const urlMuestra = (id: string, idioma: string, frase = '') =>
  `/api/voces/${encodeURIComponent(id)}/muestra?${new URLSearchParams({ idioma, ...(frase.trim() ? { frase: frase.trim() } : {}) })}`;

type Ficha = VozCatalogo & { clonada?: boolean };
const deClon = (c: Clon, idiomas: string[]): Ficha => ({ id: c.id, nombre: c.nombre, genero: c.genero, acento: 'Voz clonada', idiomas, tono: '', ritmo: '', entonacion: '', rasgos: [], hz: 0, clonada: true });
const GENERO: Record<string, string> = { hombre: 'Masculina', mujer: 'Femenina' };
const CLAVE = 'umbra.voces.favoritas';
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VACIO = { texto: '', idioma: '', acento: '', genero: '', tono: '', ritmo: '', entonacion: '', rasgo: '', tipo: '' };
const leerFavoritas = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(CLAVE) ?? '[]')); } catch { return new Set<string>(); } };

export function CatalogoVoces({ datos, idiomas, idiomaFijo, elegida, onElegir }: {
  datos: RespuestaVoces; idiomas: Idioma[]; idiomaFijo?: string; elegida?: string; onElegir?: (id: string) => void;
}) {
  const [f, setF] = useState({ ...VACIO, idioma: idiomaFijo ?? 'es' });
  const [orden, setOrden] = useState('nombre');
  const [frase, setFrase] = useState('');
  const [favoritas, setFavoritas] = useState(leerFavoritas);
  const r = useReproductor();
  const nombre = (c: string) => idiomas.find((i) => i.codigo === c)?.nombre ?? c;
  const todas = useMemo<Ficha[]>(() => [...datos.clones.map((c) => deClon(c, idiomas.map((i) => i.codigo))), ...datos.voces], [datos, idiomas]);
  const enIdioma = todas.filter((v) => !f.idioma || v.idiomas.includes(f.idioma));
  const unicos = (xs: string[]) => [...new Set(xs)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));
  const q = plano(f.texto.trim());
  const visibles = enIdioma.filter((v) =>
    (!q || plano([v.nombre, v.acento, GENERO[v.genero], v.tono, v.ritmo, v.entonacion, ...v.rasgos].join(' ')).includes(q))
    && (!f.acento || v.acento === f.acento) && (!f.genero || v.genero === f.genero) && (!f.tono || v.tono === f.tono)
    && (!f.ritmo || v.ritmo === f.ritmo) && (!f.entonacion || v.entonacion === f.entonacion) && (!f.rasgo || v.rasgos.includes(f.rasgo))
    && (!f.tipo || (f.tipo === 'fav' ? favoritas.has(v.id) : f.tipo === 'mias' ? !!v.clonada : v.idiomas.length > 1)));
  visibles.sort((a, b) => Number(!!b.clonada) - Number(!!a.clonada) || (orden === 'grave' ? a.hz - b.hz : orden === 'aguda' ? b.hz - a.hz : 0) || a.nombre.localeCompare(b.nombre, 'es'));

  const poner = (c: keyof typeof VACIO, v: string) => { r.parar(); setF((x) => ({ ...x, [c]: v, ...(c === 'idioma' ? { acento: '' } : {}) })); };
  const alternar = (id: string) => setFavoritas((x) => {
    const n = new Set(x);
    if (!n.delete(id)) n.add(id);
    localStorage.setItem(CLAVE, JSON.stringify([...n]));
    return n;
  });
  const lista = (c: keyof typeof VACIO, titulo: string, opciones: (string | [string, string])[], todos = 'Todos') => (
    <label>{titulo}
      <select value={f[c]} onChange={(e) => poner(c, e.target.value)}>
        <option value="">{todos}</option>
        {opciones.map((o) => (typeof o === 'string' ? [o, o] as const : o)).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="panel">
        <div className="filtros-voces">
          <label>Buscar<input value={f.texto} onChange={(e) => poner('texto', e.target.value)} placeholder="Nombre o país" /></label>
          {!idiomaFijo && lista('idioma', 'Idioma', idiomas.map((i) => [i.codigo, i.nombre]))}
          {lista('acento', 'Acento', unicos(enIdioma.map((v) => v.acento)))}
          {lista('genero', 'Género', [['hombre', 'Masculina'], ['mujer', 'Femenina']])}
          {lista('tono', 'Tono', ['grave', 'tono medio', 'aguda'])}
          {lista('ritmo', 'Ritmo', ['pausada', 'ritmo medio', 'ágil'])}
          {lista('entonacion', 'Entonación', ['serena', 'entonación media', 'muy entonada'], 'Todas')}
          {lista('rasgo', 'Personalidad', unicos(enIdioma.flatMap((v) => v.rasgos)), 'Todas')}
          {lista('tipo', 'Mostrar', [['fav', 'Mis favoritas'], ['mias', 'Mis voces clonadas'], ['multi', 'Hablan varios idiomas']], 'Todas')}
          <label>Ordenar
            <select value={orden} onChange={(e) => setOrden(e.target.value)}>
              <option value="nombre">Por nombre</option><option value="grave">De grave a aguda</option><option value="aguda">De aguda a grave</option>
            </select>
          </label>
        </div>
        <label>Escúchalas con tu propia frase (opcional)
          <input value={frase} maxLength={300} onChange={(e) => { r.parar(); setFrase(e.target.value); }} placeholder="Pega aquí una línea de tu guion" />
        </label>
      </div>
      <div className="cuenta-voces">
        <span aria-live="polite">{visibles.length} de {enIdioma.length} voces{f.idioma ? ` en ${nombre(f.idioma).toLowerCase()}` : ''}</span>
        <button type="button" className="secundario" onClick={() => { r.parar(); setF({ ...VACIO, idioma: idiomaFijo ?? '' }); }}>Quitar filtros</button>
      </div>
      {r.error && <Fallo texto={r.error} />}
      <div className="catalogo-voces">
        {visibles.map((v) => (
          <article key={v.id} className={`voz ficha ${elegida === v.id ? 'sel' : ''} ${r.sonando === v.id ? 'sonando' : ''}`}>
            <div className="ficha-cab">
              <span className="voz-nombre">{v.nombre}</span>
              <button type="button" className="favorita" aria-pressed={favoritas.has(v.id)} aria-label={`Favorita: ${v.nombre}`} onClick={() => alternar(v.id)}>★</button>
            </div>
            <span>{GENERO[v.genero]} · {v.acento}</span>
            <small className="suave">{v.idiomas.length > 1 ? `Habla ${v.idiomas.length} idiomas` : nombre(v.idiomas[0])}</small>
            <div className="rasgos">
              {[v.tono, v.ritmo, v.entonacion].filter(Boolean).map((x) => <span key={x} className="medido">{x}</span>)}
              {v.rasgos.map((x) => <span key={x}>{x}</span>)}
            </div>
            <div className="ficha-pie">
              <button type="button" className={onElegir ? 'secundario' : ''} aria-label={`Escuchar a ${v.nombre}`}
                onClick={() => r.escuchar(v.id, urlMuestra(v.id, f.idioma || (v.idiomas.includes('es') ? 'es' : v.idiomas[0]), frase))}>{r.texto(v.id)}</button>
              {onElegir && <button type="button" aria-pressed={elegida === v.id} onClick={() => onElegir(v.id)}>{elegida === v.id ? '✔ Elegida' : 'Elegir'}</button>}
            </div>
          </article>
        ))}
        {!visibles.length && <p className="suave">Ninguna voz cumple todo eso. Quita algún filtro.</p>}
      </div>
    </>
  );
}
