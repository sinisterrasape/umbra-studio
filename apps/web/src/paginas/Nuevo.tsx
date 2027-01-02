import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { PasoSesion, useSesionIA } from '../componentes/MotorIA';
import { OpcionesEntregaEditor, camposOk, porDefectoDe, useCatalogo } from '../componentes/OpcionesEntrega';
import { AvisoReferencia, quitarReferencia, referencia } from '../componentes/Referencia';
import { VistaArchivo, esMedio } from '../componentes/Medio';
import { copia, crearVideo, EN_PC } from '../lugar';
import type { EstiloResumen, OpcionesEntrega, Proyecto } from '../tipos';
import { Fallo } from '../componentes/Fallo';

const PLATAFORMAS = [/youtube\.com|youtu\.be/, /instagram\.com/, /facebook\.com|fb\.watch/, /tiktok\.com/];

export function Nuevo({ estiloId }: { estiloId: string }) {
  const [estilo, setEstilo] = useState<EstiloResumen | null>(() => copia<EstiloResumen[]>('/api/estilos')?.find((e) => e.id === estiloId) ?? null);
  const [origen, setOrigen] = useState(() => referencia()?.link ?? '');
  const [titulo, setTitulo] = useState(() => referencia()?.propio ?? '');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [medioOk, setMedioOk] = useState(true);
  const [arrastrando, setArrastrando] = useState(false);
  const [enviando, setEnviando] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const catalogo = useCatalogo();
  const [opciones, setOpciones] = useState<OpcionesEntrega | null>(null);
  useEffect(() => { if (catalogo && estilo && !opciones) setOpciones(porDefectoDe(catalogo, estilo)); }, [catalogo, estilo]);
  const opcionesOk = !!opciones && (opciones.horizontal || opciones.vertical) && camposOk(opciones, estilo?.opciones);
  const sesion = useSesionIA();
  // Un estilo sin ninguna fase con IA no necesita la sesión.
  // Desde el celular se puede pedir aunque el PC esté apagado: allí se comprueba.
  const conectado = !EN_PC || !!sesion.estado?.sesion || (!!estilo && !estilo.fases.some((f) => f.modelo));
  const medio = estilo?.entrada === 'medio';
  const idea = estilo?.entrada === 'idea';

  useEffect(() => {
    api<EstiloResumen[]>('/api/estilos').then((es) => setEstilo(es.find((e) => e.id === estiloId) ?? null));
  }, [estiloId]);

  const esLink = idea ? /^https?:\/\/\S+$/i.test(origen.trim()) : /^https?:\/\//i.test(origen.trim());
  // Un estilo que parte de una imagen o un clip no puede usar el enlace.
  useEffect(() => { if (medio && referencia()?.link === origen) setOrigen(''); }, [medio]);
  // Un estilo que parte de una idea recibe el análisis escrito, a la vista y para retocarlo; los que parten de un vídeo, el enlace y el análisis aparte.
  useEffect(() => { const r = referencia(); if (idea && r?.plan && r.link === origen) setOrigen(r.plan); }, [idea]);
  const elegir = (f: File) => {
    if (medio && !esMedio(f)) { setError('Usa una imagen JPG, PNG o WebP, o un clip MP4, MOV o WebM'); return; }
    setError(''); setArchivo(f); setOrigen(''); setMedioOk(true);
  };
  const aviso = esLink && !PLATAFORMAS.some((r) => r.test(origen)) ? '' + (EN_PC ? 'No es YouTube, Instagram, Facebook ni TikTok: se intentará igualmente con yt-dlp.' : 'Usa un link de YouTube, Instagram, Facebook o TikTok.') : '';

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
        const pagina = await crearVideo({ estilo: estiloId, titulo, origen, plan: referencia()?.link === origen ? referencia()?.plan : undefined, opciones });
        quitarReferencia();
        location.hash = pagina;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEnviando('');
    }
  }

  return (
    <section className="estrecho">
      <p><a href={estilo?.grupo ? `#/grupo/${encodeURIComponent(estilo.grupo)}` : '#/estilos'}>← Estilos</a></p>
      <h1>Nuevo vídeo · {estilo?.nombre ?? estiloId}</h1>
      {estilo && <p className="suave">{estilo.descripcion}</p>}
      <PasoSesion sesion={sesion} siempre />
      <AvisoReferencia onQuitar={(r) => { if (origen === r.link || origen === r.plan) setOrigen(''); if (titulo === r.propio) setTitulo(''); }} sinUso={medio} />
      <div className="panel">
      <label htmlFor="origen">{idea ? 'Tu idea, unas notas o el guion completo (también vale un link)' : medio ? 'Ruta de la imagen o del clip del bucle (máx. 10 s)' : EN_PC ? 'Link del vídeo de referencia o ruta de un archivo local' : 'Link del vídeo de referencia (YouTube, Instagram, Facebook o TikTok)'}</label>
      {idea ? (
        <textarea id="origen" rows={7} maxLength={20000} value={origen} disabled={!!archivo} onChange={(e) => setOrigen(e.target.value)}
          placeholder={'Ej.: Por qué dejamos todo para mañana, y un truco para empezar hoy.\n\nSi pegas un guion ya escrito, dilo: «usa este texto tal cual».'} />
      ) : <input id="origen" value={origen} disabled={!!archivo} placeholder={medio ? 'C:\\Imagenes\\fuente.jpg  ·  C:\\Videos\\bucle.mp4' : EN_PC ? 'https://www.youtube.com/watch?v=…  ·  C:\\Videos\\referencia.mp4' : 'https://www.youtube.com/watch?v=…'} inputMode={EN_PC ? undefined : 'url'} onChange={(e) => setOrigen(e.target.value)} />}
      {medio && esLink && <p className="error">Este estilo no usa links: sube la imagen o el clip.</p>}
      {!medio && aviso && <p className="aviso">{aviso}</p>}
      {!medio && (archivo || (origen.trim() && !/youtu\.?be/i.test(origen) && (!idea || esLink))) && <p className="suave">Para analizarlo, Umbra sube una copia ligera a tu cuenta de Google y la borra al acabar. Con la clave gratis, Google puede usar lo que recibe y puede verlo una persona de su equipo: no uses vídeos privados o confidenciales.</p>}
      {EN_PC && <div
        className={`zona ${arrastrando ? 'activa' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastrando(false); const f = e.dataTransfer.files[0]; if (f) elegir(f); }}
        onClick={() => input.current?.click()}
      >
        {archivo ? <>{archivo.type.startsWith('image/') ? '🖼' : '🎬'} <b>{archivo.name}</b> · {(archivo.size / 1e6).toFixed(1)} MB <button className="secundario" onClick={(e) => { e.stopPropagation(); setArchivo(null); }}>Quitar</button></>
          : medio ? <>…o arrastra aquí la imagen o el clip (o haz clic para elegirlo)</> : <>…o arrastra aquí un vídeo{idea ? ' de referencia' : ''} (o haz clic para elegirlo)</>}
        <input ref={input} type="file" accept={medio ? 'image/jpeg,image/png,image/webp,video/*' : 'video/*'} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) elegir(f); }} />
      </div>}
      {medio && archivo && <VistaArchivo archivo={archivo} onValido={setMedioOk} />}
      {medio && !archivo && origen.trim() && !esLink && <p className="suave">Con una ruta no hay vista previa aquí: la verás en el proyecto. Para verla antes, arrastra el archivo.</p>}
      <label>Título (opcional)</label>
      <input value={titulo} placeholder={idea ? 'Se toma de tu idea si lo dejas vacío' : medio ? 'Se toma del nombre del archivo si lo dejas vacío' : 'Se toma del vídeo si lo dejas vacío'} onChange={(e) => setTitulo(e.target.value)} />
      </div>
      <div className="panel">
      <h2>Qué quieres que fabrique</h2>
      <p className="suave">Solo se hace lo que marques. Puedes cambiarlo hasta que apruebes la prueba.</p>
      {opciones && <OpcionesEntregaEditor valor={opciones} onChange={setOpciones} formatos={estilo?.entrega?.formatos} narrador={estilo?.narrador !== false} campos={estilo?.opciones} personajes={estilo ? estilo.personajes ?? 'texto' : false} />}
      </div>
      {error && <Fallo texto={error} />}
      <p>
        <button disabled={!!enviando || !!estilo?.soloPC || (!archivo && !origen.trim()) || (medio && (esLink || !medioOk)) || !estilo || !conectado || !opcionesOk} title={conectado ? '' : 'Primero conecta tu motor de IA'} onClick={crear}>{enviando || 'Crear proyecto y empezar'}</button>
      </p>
      {!EN_PC && <p className="suave">Lo hace tu ordenador. Si está apagado o tiene Umbra cerrada, empezará cuando la abras.</p>}
      {!!estilo?.fases.length && (
        <p className="suave">Fases: {['Entrada (local)', ...estilo.fases.map((f) => `${f.titulo} (${f.modelo ?? 'local'}${f.pausa ? ', con pausa' : ''})`)].join(' → ')}</p>
      )}
    </section>
  );
}
