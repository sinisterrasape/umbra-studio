import { useEffect, useMemo, useState } from 'react';
import { api, type Campo, type Catalogo, type Estado, type Estilo, type Opciones } from './api';

const FORMATO = { horizontal: 'Vídeo largo 16:9', vertical: 'Short 9:16' } as const;
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function Nuevo({ estado }: { estado: Estado }) {
  const [cat, setCat] = useState<Catalogo | null>(null);
  const [error, setError] = useState('');
  const [buscar, setBuscar] = useState('');
  const [estilo, setEstilo] = useState<Estilo | null>(null);
  const [origen, setOrigen] = useState('');
  const [titulo, setTitulo] = useState('');
  const [o, setO] = useState<Opciones | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { api<Catalogo>('/catalogo').then(setCat, (e: Error) => setError(e.message)); }, []);

  const grupos = useMemo(() => {
    if (!cat) return [];
    const q = simple(buscar.trim());
    const nombre = (id?: string) => cat.grupos.find((g) => g.id === id)?.nombre ?? 'Otros';
    const m = new Map<string, Estilo[]>();
    for (const e of cat.estilos) {
      const g = nombre(e.grupo);
      if (!q || simple(`${e.nombre} ${e.descripcion} ${g}`).includes(q)) m.set(g, [...(m.get(g) ?? []), e]);
    }
    return [...m].sort(([a], [b]) => Number(a === 'Otros') - Number(b === 'Otros'));
  }, [cat, buscar]);

  if (error && !cat) return <p className="error">{error}</p>;
  if (!cat) return <p className="suave">Cargando…</p>;
  if (!cat.estilos.length) return <p>Todavía no hay estilos. Aparecen la primera vez que el PC se conecta.</p>;

  if (!estilo || !o) return (
    <section>
      <p><a href="#/">← Vídeos</a></p>
      <h1>Elige un estilo</h1>
      <input type="search" aria-label="Buscar estilo" placeholder="Busca: pizarra, mapa, mitología…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      {!grupos.length && <p>Ningún estilo coincide con «{buscar}».</p>}
      {grupos.map(([g, lista]) => (
        <section key={g}>
          <h2>{g}</h2>
          <div className="galeria n-galeria">
            {lista.map((e) => (
              <button key={e.id} className="tarjeta" onClick={() => {
                setEstilo(e); scrollTo(0, 0);
                setO({ idioma: 'es', voz: cat.idiomas.find((i) => i.codigo === 'es')!.voces[0].id, horizontal: e.formatos.includes('horizontal'), vertical: !e.formatos.includes('horizontal'), extras: {},
                  estilo: Object.fromEntries(e.campos.map((c) => [c.id, c.por_defecto])) });
              }}>
                <img src={`/mini/${e.id}.jpg`} alt="" loading="lazy" onError={(x) => { x.currentTarget.style.visibility = 'hidden'; }} />
                <span className="cuerpo"><b>{e.nombre}</b><span className="suave">{e.descripcion}</span></span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </section>
  );

  const idioma = cat.idiomas.find((i) => i.codigo === o.idioma)!;
  const idea = estilo.entrada === 'idea';
  const poner = (c: Partial<Opciones>) => setO({ ...o, ...c });
  const enviar = async () => {
    setEnviando(true); setError('');
    try { const r = await api<{ id: string }>('/solicitudes', 'POST', { estilo: estilo.id, titulo, origen, opciones: o }); location.hash = `#/v/${r.id}`; }
    catch (e) { setError((e as Error).message); setEnviando(false); }
  };
  return (
    <form className="estrecho" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <p><button type="button" className="borrar" onClick={() => setEstilo(null)}>← Cambiar de estilo</button></p>
      <h1>{estilo.nombre}</h1>
      <p className="suave">{estilo.descripcion}</p>
      <label htmlFor="origen">{idea ? 'Tu idea, el guion o un link' : 'Link del vídeo de referencia'}</label>
      {idea ? <textarea id="origen" required rows={7} maxLength={20000} value={origen} onChange={(e) => setOrigen(e.target.value)} placeholder="Ej.: por qué dejamos todo para mañana, y un truco para empezar hoy." />
        : <input id="origen" required type="url" value={origen} onChange={(e) => setOrigen(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />}
      <p className="suave">Los links pueden ser de YouTube, Instagram, Facebook o TikTok.</p>
      <label htmlFor="titulo">Título (opcional)</label>
      <input id="titulo" maxLength={80} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      {estilo.formatos.length > 1 && <fieldset className="n-opciones"><legend>Formatos</legend>
        {estilo.formatos.map((f) => <label key={f} className="n-casilla"><input type="checkbox" checked={o[f]} onChange={(e) => poner({ [f]: e.target.checked })} /> {FORMATO[f]}</label>)}
      </fieldset>}
      {estilo.narrador && <div className="n-dos">
        <div><label htmlFor="idioma">Idioma</label>
          <select id="idioma" value={o.idioma} onChange={(e) => poner({ idioma: e.target.value, voz: cat.idiomas.find((i) => i.codigo === e.target.value)!.voces[0].id })}>{cat.idiomas.map((i) => <option key={i.codigo} value={i.codigo}>{i.nombre}</option>)}</select></div>
        <div><label htmlFor="voz">Voz</label>
          <select id="voz" value={o.voz} onChange={(e) => poner({ voz: e.target.value })}>{idioma.voces.map((v) => <option key={v.id} value={v.id}>{v.nombre} ({v.acento})</option>)}</select></div>
      </div>}
      {estilo.campos.map((c) => <CampoEstilo key={c.id} campo={c} valor={o.estilo?.[c.id] ?? c.por_defecto} onChange={(v) => poner({ estilo: { ...o.estilo, [c.id]: v } })} />)}
      <label htmlFor="notas">Recomendaciones (opcional)</label>
      <textarea id="notas" rows={3} maxLength={3000} value={o.recomendaciones ?? ''} onChange={(e) => poner({ recomendaciones: e.target.value })} placeholder="Tono, colores, qué evitar…" />
      {error && <p className="error" role="alert">{error}</p>}
      <p><button disabled={enviando || estado.espacio.lleno || !origen.trim() || !(o.horizontal || o.vertical)}>{estado.usuario.admin ? 'Crear vídeo' : 'Enviar solicitud'}</button></p>
      <p className="suave">{estado.usuario.admin ? (estado.pc.encendido ? 'Tu PC empieza en unos segundos.' : 'Tu PC está apagado: empezará cuando lo enciendas.') : 'El dueño del PC la aprobará o la anulará. De momento, los vídeos aprobados quedan en espera.'}</p>
    </form>
  );
}

function CampoEstilo({ campo: c, valor, onChange }: { campo: Campo; valor: string | number; onChange: (v: string | number) => void }) {
  const id = `c-${c.id}`;
  return (
    <div>
      <label htmlFor={id}>{c.titulo}{c.tipo === 'numero' && c.unidad ? ` (${c.unidad})` : ''}</label>
      {c.tipo === 'seleccion' ? <select id={id} value={valor} onChange={(e) => onChange(e.target.value)}>{c.valores?.map((v) => <option key={v.valor} value={v.valor}>{v.texto}</option>)}</select>
        : c.tipo === 'numero' ? <input id={id} type="number" step="any" required min={c.min} max={c.max} value={valor} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        : <><input id={id} type="range" min={0} max={100} value={valor} onChange={(e) => onChange(Number(e.target.value))} /><span className="suave">{valor} % {c.partes?.[0]}, {100 - Number(valor)} % {c.partes?.[1]}</span></>}
      {c.ayuda && <p className="suave">{c.ayuda}</p>}
    </div>
  );
}
