// Mis voces: leer un texto (o adjuntar un audio), revisar la calidad, guardar la voz clonada y hacerle decir cosas.
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { clonarVoz, decirVoz, EN_PC, useAudio } from '../lugar';
import { sonar } from '../sonido';
import type { Clon, Idioma, RespuestaVoces } from '../tipos';
import { Fallo } from './Fallo';

const LECTURA = [
  'Hola, esta es mi voz, tal y como suena cuando cuento una historia.',
  'Hace muchos años, un viajero cruzó el desierto con una vieja brújula, un poco de agua y ninguna prisa.',
  '¿Qué buscaba? Nadie lo sabía, ni siquiera él.',
  'Hasta que una noche, de pronto, ¡el cielo entero se encendió!',
  'Guardó silencio, respiró hondo y sonrió: por fin había llegado a casa.',
];
const LETRAS = LECTURA.join('').length;
const GUIA_S = 28;
const MAXIMO_S = 45;
const EJEMPLO = '¿Sabías que el pulpo tiene tres corazones? Dos bombean la sangre hacia las branquias, y el tercero la reparte por todo el cuerpo.';
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Segundos desde que algo empezó, para que una espera larga no parezca colgada. */
function useSegundos(activo: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    setS(0);
    if (!activo) return;
    const t0 = Date.now();
    const t = setInterval(() => setS(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(t);
  }, [activo]);
  return s;
}

function Grabadora({ onAudio, ocupado }: { onAudio: (b: Blob) => void; ocupado: boolean }) {
  const [cuenta, setCuenta] = useState(0);
  const [seg, setSeg] = useState<number | null>(null);
  const [nivel, setNivel] = useState(0);
  const [error, setError] = useState('');
  const parar = useRef<((descartar?: boolean) => void) | null>(null);
  const montada = useRef(true);
  useEffect(() => { montada.current = true; return () => { montada.current = false; parar.current?.(true); }; }, []);

  async function grabar() {
    if (parar.current) { parar.current(); return; }
    setError('');
    let flujo: MediaStream;
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) {
      setError((e as Error).name === 'NotFoundError' ? 'No encuentro ningún micrófono. Conéctalo o adjunta un audio.' : 'El navegador no me deja usar el micrófono. Dale permiso en la barra de direcciones o adjunta un audio.');
      return;
    }
    const soltar = () => flujo.getTracks().forEach((t) => t.stop());
    for (const n of [3, 2, 1]) { if (!montada.current) return soltar(); setCuenta(n); await espera(800); }
    setCuenta(0);
    if (!montada.current) return soltar();
    const ctx = new AudioContext();
    void ctx.resume();
    const an = ctx.createAnalyser();
    ctx.createMediaStreamSource(flujo).connect(an);
    const d = new Float32Array(an.fftSize);
    const trozos: Blob[] = [];
    const rec = new MediaRecorder(flujo, { audioBitsPerSecond: 192000 });
    let descartada = false;
    rec.ondataavailable = (e) => trozos.push(e.data);
    const t0 = performance.now();
    const reloj = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      an.getFloatTimeDomainData(d);
      setSeg(s);
      setNivel(d.reduce((m, x) => Math.max(m, Math.abs(x)), 0));
      if (s >= MAXIMO_S) parar.current?.();
    }, 80);
    rec.onstop = () => {
      clearInterval(reloj);
      soltar();
      void ctx.close();
      parar.current = null;
      if (descartada) return;
      setSeg(null);
      setNivel(0);
      onAudio(new Blob(trozos, { type: rec.mimeType }));
    };
    parar.current = (descartar = false) => { descartada = descartar; if (rec.state === 'recording') rec.stop(); };
    rec.start();
    setSeg(0);
  }

  let letras = 0;
  return (
    <>
      <p className="lectura">
        {LECTURA.map((t, i) => {
          const a = (letras / LETRAS) * GUIA_S;
          letras += t.length;
          const z = (letras / LETRAS) * GUIA_S;
          return <span key={t} className={seg === null ? '' : seg >= z && i < LECTURA.length - 1 ? 'ya' : seg >= a ? 'ahora' : ''}>{t} </span>;
        })}
      </p>
      <div className="grabadora">
        <button type="button" disabled={ocupado || cuenta > 0} onClick={grabar}>{cuenta ? `Empieza en ${cuenta}` : seg !== null ? '■ Terminar' : '● Grabar'}</button>
        <span>00:{String(Math.floor(seg ?? 0)).padStart(2, '0')}</span>
        <div className="nivel" aria-hidden="true"><i className={nivel > 0.97 ? 'alto' : ''} style={{ width: `${Math.min(100, Math.max(0, (20 * Math.log10(nivel + 1e-6) + 50) * 2))}%` }} /></div>
      </div>
      {error && <Fallo texto={error} />}
    </>
  );
}

/** El audio está en el ordenador: desde el celular tarda un momento en llegar. */
function Sonido({ ruta, solo, etiqueta, descarga }: { ruta: string; solo?: boolean; etiqueta: string; descarga?: string }) {
  const { url, error } = useAudio(ruta);
  if (error) return <Fallo texto={error} />;
  if (!url) return <p className="suave" role="status">Trayendo el audio de tu ordenador…</p>;
  return <>
    <audio controls autoPlay={solo} src={url} aria-label={etiqueta} />
    {descarga && <p><a className="boton" href={EN_PC ? `${url}?descargar=1` : url} download={`${descarga}.${EN_PC ? 'wav' : 'mp3'}`}>Descargar {EN_PC ? 'WAV' : 'MP3'}</a></p>}
  </>;
}

function Nueva({ onGuardada }: { onGuardada: (c: Clon) => void }) {
  const [b, setB] = useState<Clon | null>(null);
  const [nombre, setNombre] = useState('');
  const [genero, setGenero] = useState('');
  const [permiso, setPermiso] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState('');
  const s = useSegundos(revisando);

  async function subir(audio: Blob) {
    setError('');
    setRevisando(true);
    try {
      const anterior = b;
      setB(await clonarVoz(audio));
      if (anterior) void api(`/api/clones/${anterior.id}`, { method: 'DELETE' }).catch(() => {});
    } catch (e) { setError(mensaje(e)); sonar('error'); }
    setRevisando(false);
  }
  async function guardar() {
    setError('');
    try {
      const c = await api<Clon>(`/api/clones/${b!.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre, genero, permiso }) });
      setB(null); setNombre(''); setGenero(''); setPermiso(false);
      sonar('ok');
      onGuardada(c);
    } catch (e) { setError(mensaje(e)); sonar('error'); }
  }

  return (
    <div className="panel">
      <h2>Clona una voz nueva</h2>
      <p className="suave">Lee este texto en un sitio silencioso, a un palmo del micrófono y como si narraras un vídeo. Son unos 30 segundos.</p>
      <Grabadora onAudio={subir} ocupado={revisando} />
      <label>{EN_PC ? 'O adjunta un audio limpio, sin música' : 'O elige una nota de voz o un audio limpio, sin música'}
        <input type="file" accept="audio/*,video/mp4,.m4a,.opus,.ogg,.aac,.mp3,.wav" disabled={revisando} onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) void subir(a); }} />
      </label>
      {revisando && <p role="status">{EN_PC ? 'Revisando la grabación' : 'Tu ordenador está revisando la grabación'}… {s} s</p>}
      {b && !revisando && (
        <>
          <Sonido ruta={`/api/clones/${b.id}/audio/ref.wav`} etiqueta="Grabación que se usará" />
          <p>Grabación de {b.duracion} s: se usan los mejores {b.usado} s.</p>
          {b.avisos.length ? b.avisos.map((a) => <p key={a} className="aviso">▲ {a}</p>) : <p className="sesion-ok">✔ Se oye bien: sirve para clonar.</p>}
          <p className="suave">Se ha entendido: «{b.texto}». Si no coincide con lo que se dice, repite la grabación.</p>
          <div className="filtros-voces">
            <label>Nombre de la voz<input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Mi voz" /></label>
            <label>Género<select value={genero} onChange={(e) => setGenero(e.target.value)}><option value="">Elige…</option><option value="hombre">Masculina</option><option value="mujer">Femenina</option></select></label>
          </div>
          <label className="permiso"><input type="checkbox" checked={permiso} onChange={(e) => setPermiso(e.target.checked)} /> La voz es mía o tengo permiso de su dueño</label>
          <button type="button" onClick={guardar}>Guardar voz</button>
        </>
      )}
      {error && <Fallo texto={error} />}
    </div>
  );
}

function MiVoz({ c, idiomas, onBorrada }: { c: Clon; idiomas: Idioma[]; onBorrada: () => void }) {
  const [texto, setTexto] = useState(EJEMPLO);
  const [idioma, setIdioma] = useState('es');
  const [audio, setAudio] = useState('');
  const [hablando, setHablando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');
  const s = useSegundos(hablando);
  async function decir() {
    setError('');
    setAudio('');
    setHablando(true);
    try { setAudio(`/api/clones/${c.id}/audio/${(await decirVoz(c.id, { texto, idioma })).archivo}`); sonar('ok'); } catch (e) { setError(mensaje(e)); sonar('error'); }
    setHablando(false);
  }
  async function borrar() {
    setError('');
    try { await api(`/api/clones/${c.id}`, { method: 'DELETE' }); onBorrada(); } catch (e) { setError(mensaje(e)); setConfirmar(false); sonar('error'); }
  }
  return (
    <article className="panel">
      <div className="ficha-cab">
        <h2>{c.nombre}</h2>
        {confirmar
          ? <span className="ficha-pie">¿Borrar la voz y sus audios? <button type="button" className="peligro" onClick={borrar}>Sí, borrar</button><button type="button" className="secundario" onClick={() => setConfirmar(false)}>No</button></span>
          : <button type="button" className="borrar" disabled={hablando} onClick={() => setConfirmar(true)} aria-label={`Borrar la voz ${c.nombre}`}>✖ Borrar</button>}
      </div>
      <label>Qué debe decir<textarea rows={3} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <label>Idioma del texto<select value={idioma} onChange={(e) => setIdioma(e.target.value)}>{idiomas.map((i) => <option key={i.codigo} value={i.codigo}>{i.nombre}</option>)}</select></label>
      <p><button type="button" disabled={hablando || !texto.trim()} onClick={decir}>{hablando ? 'Generando…' : 'Generar audio'}</button></p>
      {hablando && <p role="status">{s} s · la primera vez tarda alrededor de un minuto; después, unos segundos por frase.</p>}
      {audio && <Sonido ruta={audio} solo etiqueta={`${c.nombre} dice el texto`} descarga={c.nombre} />}
      {error && <Fallo texto={error} />}
    </article>
  );
}

export function MisVoces({ datos, idiomas, recargar }: { datos: RespuestaVoces; idiomas: Idioma[]; recargar: () => void }) {
  if (!datos.clonacion.instalada) {
    return (
      <div className="panel">
        <h2>Falta el motor de clonación</h2>
        <p>Es gratuito y trabaja en {EN_PC ? 'este PC' : 'tu ordenador'}, pero ocupa unos 10 GB y necesita una tarjeta NVIDIA de 8 GB. {EN_PC ? 'Abre' : 'En tu ordenador, abre'} una terminal en la carpeta de Umbra, ejecuta este comando y recarga la página:</p>
        <pre><code>{datos.clonacion.comando}</code></pre>
      </div>
    );
  }
  return (
    <>
      <p className="suave">{EN_PC ? 'Tu voz se queda en este PC.' : 'Tu voz se clona y se guarda en tu ordenador: la web solo la lleva hasta él.'} Las que guardes aquí también aparecen al elegir el narrador de un vídeo.</p>
      {datos.clones.map((c) => <MiVoz key={c.id} c={c} idiomas={idiomas} onBorrada={recargar} />)}
      <Nueva onGuardada={recargar} />
    </>
  );
}
