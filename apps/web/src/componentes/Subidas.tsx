// Lo que comparten «Por publicar» y el calendario: los datos, el estado de cada subida y la ventana para cambiar su fecha.
import { useCallback, useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { EN_PC, REFRESCO } from '../lugar';
import { bonita, recordarHora, type Modo } from '../fechas';
import { siguiente } from '../huecos';
import { COLORES, type Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';
import { Cuando, faltaFecha, type Fecha } from './Cuando';
import { Dialogo } from './Dialogo';

export interface Subida {
  id: string; proyecto: string; canal: string; formato: 'largo' | 'short'; estado: 'cola' | 'subiendo' | 'procesando' | 'lista' | 'error'; mensaje: string | null; avisos: string[];
  titulo: string; progreso: number; video: string | null; miniatura: boolean; subtitulos: { hechos: number; total: number }; incompleta: boolean;
  idioma: string; doblado: boolean; modo: Modo; cuando: number | null; privacidad: string | null; visto: number | null; empezada: boolean;
  audios: { codigo: string; nombre: string; archivo: string; hecho: boolean }[];
}
export interface Listo { proyecto: string; titulo: string; formato: 'largo' | 'short'; canales: string[]; foto?: boolean }
export interface Datos { publicaciones: Subida[]; listos: Listo[]; canales: Canal[];
  /** Solo en la web: si el PC que hace el trabajo está encendido. */
  pc?: boolean }
export const FORMATO = { largo: 'Vídeo largo', short: 'Short' };
export const colorDe = (c?: Canal) => (c ? COLORES[c.color % COLORES.length] : 'var(--borde)');
export const NombreCanal = ({ c }: { c: Canal }) => <><i className="canal-color" style={{ background: colorDe(c) }} />{c.nombre}</>;

export function usarSubidas() {
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState('');
  const pedir = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([api<Omit<Datos, 'canales'>>('/api/publisher/publicaciones'), api<{ canales: Canal[] }>('/api/publisher/canales')]);
      setD({ ...p, canales: c.canales }); setError('');
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void pedir(); const t = setInterval(() => { if (!document.hidden) void pedir(); }, REFRESCO); return () => clearInterval(t); }, [pedir]);
  return { d, error, pedir };
}

export const PcApagado = ({ d }: { d: Datos }) => (d.pc === false ? <p className="aviso">Tu ordenador está apagado o tiene Umbra cerrada: ves lo último que contó. Para publicar o cambiar algo, enciéndelo. Lo ya programado se publica igual.</p> : null);
export const MiniaturaListo = ({ l }: { l: Listo }) => (EN_PC ? null : l.foto ? <img className="foto" src={`/api/publisher/listos/${encodeURIComponent(l.proyecto)}/${l.formato}/miniatura`} alt="" /> : <span className="foto" />);
const paso = (s: Subida) => !!s.cuando && s.cuando <= Date.now();
export function textoFecha(s: Subida): [string, string] {
  if (s.privacidad === 'borrado') return ['aviso', 'Ya no está en YouTube'];
  if (s.privacidad === 'unlisted') return ['', 'En YouTube, oculto (solo con el enlace)'];
  if (s.privacidad === 'public') return ['pc-on', `✔ Publicado${s.cuando ? `: ${bonita(s.cuando)}` : ''}`];
  if (s.modo === 'oculto') return ['', s.video ? 'En YouTube, oculto (solo con el enlace)' : 'Quedará en oculto (solo con el enlace)'];
  if (s.modo === 'privado') return ['', s.video ? 'En YouTube, en privado' : 'Quedará en privado'];
  if (s.modo === 'pronto') return ['', 'Se publicará una hora después de que YouTube lo procese'];
  if (!paso(s) || !s.video) return [s.video ? 'pc-on' : '', `${s.video ? '✔ Programado' : 'Se publicará'}: ${bonita(s.cuando!)}`];
  return s.visto && s.visto > s.cuando! + 15 * 60_000 ? ['aviso', 'La fecha pasó y sigue en privado. Míralo en YouTube Studio'] : ['', 'YouTube lo está publicando'];
}
export function Estado({ s }: { s: Subida }) {
  const [clase, texto] = textoFecha(s);
  return (
    <>
      <p className={clase}>{texto}</p>
      {s.estado === 'cola' && <p className="suave">En cola</p>}
      {s.estado === 'subiendo' && <><p>Subiendo: {s.progreso} %</p><progress max={100} value={s.progreso} aria-label="Progreso de la subida" /></>}
      {s.estado === 'procesando' && !s.mensaje && <p className="suave">YouTube lo está procesando. Deja {EN_PC ? 'este equipo' : 'tu ordenador'} encendido: faltan la miniatura y los subtítulos.</p>}
      {s.estado === 'lista' && s.subtitulos.total > 0 && <p className="suave">Subtítulos: {s.subtitulos.hechos} de {s.subtitulos.total}</p>}
      {s.mensaje && <p className={s.estado === 'error' ? 'error' : 'aviso'} role={s.estado === 'error' ? 'alert' : undefined}>{s.mensaje}</p>}
      {s.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
    </>
  );
}

/** Aún se le puede cambiar la fecha. */
export const cambiable = (s: Subida) => (s.video ? !['public', 'borrado'].includes(s.privacidad ?? '') && !(s.modo === 'fecha' && paso(s)) : !s.empezada);
export const cambiarFecha = async (id: string, { hueco, ...f }: Fecha & { canal?: string }) => {
  await api(`/api/publisher/publicaciones/${id}/fecha`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
  if (f.modo === 'fecha' && f.cuando && !hueco) recordarHora(f.cuando);
};
export async function quitarSubida(s: Subida) {
  const sigue = s.modo === 'fecha' && !paso(s) ? 'El vídeo sigue en YouTube y se publicará en su fecha. Si no quieres que se publique, déjalo antes en privado.' : 'El vídeo sigue en YouTube: si quieres borrarlo, hazlo en YouTube Studio.';
  if (!confirm(s.video ? `¿Quitar de la lista? ${sigue}` : '¿Cancelar esta subida? El vídeo sigue en tu ordenador.')) return false;
  await api(`/api/publisher/publicaciones/${s.id}`, { method: 'DELETE' });
  return true;
}
export const reintentarSubida = (s: Subida) => postJson(`/api/publisher/publicaciones/${s.id}/reintentar`, {});

export function DialogoSubida({ s, canales, publicaciones, onCerrar }: { s: Subida; canales: Canal[]; publicaciones: Subida[]; onCerrar: () => void }) {
  const [elegida, setF] = useState<Fecha>({ modo: s.modo, cuando: s.cuando });
  const [canal, setCanal] = useState(s.canal);
  const hueco = siguiente(canales.find((c) => c.id === canal), s.formato, publicaciones.filter((x) => x.id !== s.id));
  const f: Fecha = elegida.hueco ? { modo: hueco ? 'fecha' : null, cuando: hueco, hueco: !!hueco } : elegida;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const mio = canales.find((c) => c.id === s.canal), puede = cambiable(s), igual = f.modo === s.modo && (f.modo !== 'fecha' || f.cuando === s.cuando) && canal === s.canal;
  const hacer = async (g: () => Promise<unknown>) => {
    setOcupado(true); setError('');
    try { if (await g() !== false) { sonar('ok'); return onCerrar(); } } catch (e) { setError((e as Error).message); sonar('error'); }
    setOcupado(false);
  };
  return (
    <Dialogo titulo={s.titulo} ocupado={ocupado} onCerrar={onCerrar}>
      <p className="suave">{mio && <NombreCanal c={mio} />} · {FORMATO[s.formato]} · {s.idioma}</p>
      <Estado s={s} />
      {puede ? <><label>Cuándo se publica</label><Cuando valor={f} onValor={setF} hueco={hueco} /></> : s.empezada && !s.video && <p className="suave">Podrás cambiar la fecha en cuanto termine de subir.</p>}
      {puede && !s.video && canales.length > 1 && (
        <><label>Canal</label><div className="ops">{canales.filter((c) => c.estado === 'conectado').map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}</div></>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        {puede && <button disabled={ocupado || igual || !!faltaFecha(f)} onClick={() => void hacer(() => cambiarFecha(s.id, { ...f, canal }))}>{ocupado ? 'Guardando…' : 'Guardar'}</button>}
        <button className="secundario" disabled={ocupado} onClick={onCerrar}>Cerrar</button>
        {s.video && s.privacidad !== 'borrado' && <a href={`https://studio.youtube.com/video/${encodeURIComponent(s.video)}/edit`} target="_blank" rel="noreferrer">Ver en YouTube Studio</a>}
        {(s.estado === 'error' || s.incompleta) && <button className="secundario" disabled={ocupado} onClick={() => void hacer(() => reintentarSubida(s))}>Reintentar</button>}
        <button className="borrar" disabled={ocupado} onClick={() => void hacer(() => quitarSubida(s))}>{s.video ? 'Quitar de la lista' : 'Cancelar la subida'}</button>
      </div>
    </Dialogo>
  );
}
