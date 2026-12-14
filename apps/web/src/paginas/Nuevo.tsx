import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { PasoSesion, useSesionClaude } from '../componentes/SesionClaude';
import { OpcionesEntregaEditor, useCatalogo } from '../componentes/OpcionesEntrega';
import type { EstiloResumen, OpcionesEntrega, Proyecto } from '../tipos';

const PLATAFORMAS = [/youtube\.com|youtu\.be/, /instagram\.com/, /facebook\.com|fb\.watch/, /tiktok\.com/];

export function Nuevo({ estiloId }: { estiloId: string }) {
  const [estilo, setEstilo] = useState<EstiloResumen | null>(null);
  const [origen, setOrigen] = useState('');
  const [titulo, setTitulo] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [enviando, setEnviando] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const catalogo = useCatalogo();
  const [opciones, setOpciones] = useState<OpcionesEntrega | null>(null);
  useEffect(() => { if (catalogo && !opciones) setOpciones(catalogo.porDefecto); }, [catalogo]);
  const opcionesOk = !!opciones && (opciones.horizontal || opciones.vertical);
  const sesion = useSesionClaude();
  const conectado = !!sesion.estado?.sesion;

  useEffect(() => {
    api<EstiloResumen[]>('/api/estilos').then((es) => setEstilo(es.find((e) => e.id === estiloId) ?? null));
  }, [estiloId]);

  const esLink = /^https?:\/\//i.test(origen.trim());
  const aviso = esLink && !PLATAFORMAS.some((r) => r.test(origen)) ? 'No es YouTube, Instagram, Facebook ni TikTok: se intentará igualmente con yt-dlp.' : '';

  async function crear() {
    setError('');
    try {
      if (archivo) {
        setEnviando('Creando el proyecto…');
        const p = await postJson<Proyecto>('/api/proyectos', { estilo: estiloId, titulo: titulo || archivo.name.replace(/\.[^.]+$/, ''), subida: true, opciones });
        setEnviando(`Subiendo ${archivo.name} (${(archivo.size / 1e6).toFixed(1)} MB)…`);
        const r = await fetch(`/api/proyectos/${p.id}/archivo`, { method: 'PUT', body: archivo, headers: { 'x-nombre': encodeURIComponent(archivo.name) } });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Error al subir');
        location.hash = `#/p/${p.id}`;
      } else {
        setEnviando('Creando el proyecto…');
        const p = await postJson<Proyecto>('/api/proyectos', { estilo: estiloId, titulo, origen, opciones });
        location.hash = `#/p/${p.id}`;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEnviando('');
    }
  }

  return (
    <section className="estrecho">
      <p><a href="#/estilos">← Estilos</a></p>
      <h1>Nuevo vídeo · {estilo?.nombre ?? estiloId}</h1>
      {estilo && <p className="suave">{estilo.descripcion}</p>}
      <PasoSesion sesion={sesion} siempre />
      <label>Link del vídeo de referencia o ruta de un archivo local</label>
      <input value={origen} disabled={!!archivo} placeholder="https://www.youtube.com/watch?v=…  ·  C:\Videos\referencia.mp4" onChange={(e) => setOrigen(e.target.value)} />
      {aviso && <p className="aviso">{aviso}</p>}
      <div
        className={`zona ${arrastrando ? 'activa' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastrando(false); const f = e.dataTransfer.files[0]; if (f) { setArchivo(f); setOrigen(''); } }}
        onClick={() => input.current?.click()}
      >
        {archivo ? <>🎬 <b>{archivo.name}</b> · {(archivo.size / 1e6).toFixed(1)} MB <button className="secundario" onClick={(e) => { e.stopPropagation(); setArchivo(null); }}>Quitar</button></>
          : <>…o arrastra aquí un vídeo (o haz clic para elegirlo)</>}
        <input ref={input} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setArchivo(f); setOrigen(''); } }} />
      </div>
      <label>Título (opcional)</label>
      <input value={titulo} placeholder="Se toma del vídeo si lo dejas vacío" onChange={(e) => setTitulo(e.target.value)} />
      <h2>Qué quieres que fabrique</h2>
      <p className="suave">Solo se hace lo que marques. Puedes cambiarlo hasta que apruebes la prueba.</p>
      {opciones && <OpcionesEntregaEditor valor={opciones} onChange={setOpciones} formatos={estilo?.entrega?.formatos} />}
      {error && <p className="error">{error}</p>}
      <p>
        <button disabled={!!enviando || (!archivo && !origen.trim()) || !estilo || !conectado || !opcionesOk} title={conectado ? '' : 'Primero conecta tu cuenta de Claude'} onClick={crear}>{enviando || 'Crear proyecto y empezar'}</button>
      </p>
      {estilo && (
        <p className="suave">Fases: {['Entrada (local)', ...estilo.fases.map((f) => `${f.titulo} (${f.modelo}${f.pausa ? ', con pausa' : ''})`)].join(' → ')}</p>
      )}
    </section>
  );
}
