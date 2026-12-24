import { useState } from 'react';
import { Bloques } from '../../../web/src/componentes/Bloques';
import { api, quedan, tamano, type Estado, type Video } from './api';

const FASE: Record<string, string> = { en_curso: 'trabajando', esperando: 'te toca revisar', error: 'falló', limite: 'IA sin cuota por ahora', sin_sesion: 'IA sin conectar', interrumpida: 'interrumpido', pendiente: 'en cola', hecha: 'siguiente fase' };
export function textoEstado(v: Video, pc: boolean) {
  if (v.estado === 'en_espera') return 'esperando a que se conecte un PC';
  if (v.estado === 'enviada') return pc ? 'enviado al PC' : 'en cola: el PC está apagado';
  if (v.estado === 'anulada') return 'anulado';
  if (v.estado === 'error') return 'no se pudo empezar';
  if (v.estado === 'terminada') return 'terminado';
  const f = v.detalle?.fases.find((x) => x.nombre === v.detalle!.fase);
  return `${f?.titulo ?? 'Empezando'} · ${FASE[v.detalle?.estado ?? 'pendiente']}`;
}

export function Lista({ estado: e, alCambiar }: { estado: Estado; alCambiar: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState('');
  const hacer = async (id: string, f: () => Promise<unknown>) => {
    setOcupado(id); setError('');
    try { await f(); await alCambiar(); } catch (x) { setError((x as Error).message); }
    setOcupado('');
  };
  const { admin } = e.usuario;
  const de = (...s: Video['estado'][]) => e.solicitudes.filter((v) => s.includes(v.estado));
  const grupos: [string, Video[]][] = [
    ['En marcha', de('enviada', 'en_marcha')],
    ['En espera', de('en_espera')], ['Terminados', de('terminada')], ['Anulados', de('anulada', 'error')],
  ];
  return (
    <>
      <p><a className="boton" href="#/nuevo">+ Nuevo vídeo</a></p>
      {error && <p className="error" role="alert">{error}</p>}
      {!admin && !e.pc.conectado && <p className="aviso">Para hacer vídeos necesitas conectar tu PC, con tu cuenta de IA. <a href="#/pc">Ver cómo</a></p>}
      {!e.solicitudes.length && <p>Todavía no hay vídeos. Pulsa «Nuevo vídeo» para pedir el primero.</p>}
      {grupos.filter(([, l]) => l.length).map(([titulo, lista]) => (
        <section key={titulo}>
          <h2>{titulo} <small className="suave">{lista.length}</small></h2>
          {titulo === 'En espera' && <p className="suave">{admin ? 'Cada persona hace sus vídeos en su PC y con su cuenta de IA. Empezarán solos cuando conecte el suyo.' : <>Empezarán solos cuando <a href="#/pc">conectes tu PC</a>.</>}</p>}
          <ul className="n-lista">
            {lista.map((v) => {
              const archivos = e.archivos.filter((a) => a.solicitud === v.id && a.estado === 'listo');
              const toca = v.mia && v.estado === 'en_marcha' && v.detalle?.estado !== 'en_curso' && v.detalle?.estado !== 'pendiente' && v.detalle?.estado !== 'hecha';
              return (
                <li key={v.id} className={toca ? 'toca' : ''}>
                  <div className="n-info">
                    <a href={`#/v/${v.id}`}>{v.titulo}</a>
                    <span className="suave">{v.mia ? 'Tú' : v.persona ?? v.correo} · {v.estilo_nombre}</span>
                  </div>
                  <div className="n-marcha">
                    {v.detalle && v.estado === 'en_marcha' && <Bloques estados={v.detalle.fases.map((f) => f.estado)} />}
                    <span className={toca ? 'aviso' : 'suave'}>{e.ordenes.includes(v.id) && v.estado === 'en_marcha' ? (v.pc ? 'enviando al PC…' : 'orden en cola: PC apagado') : textoEstado(v, !!v.pc)}</span>
                    {archivos.length > 0 && <span className="suave">{tamano(archivos.reduce((n, a) => n + a.tam, 0))}, {quedan(archivos[0].caduca)}</span>}
                    {v.sin_espacio && <span className="error">Sin espacio para subirlo</span>}
                  </div>
                  <div className="n-acciones">
                    {['en_espera', 'enviada'].includes(v.estado) && <button className="secundario" disabled={!!ocupado} onClick={() => hacer(v.id, () => api(`/solicitudes/${v.id}/anular`, 'POST'))}>Anular</button>}
                    {['anulada', 'error'].includes(v.estado) && <button className="borrar" disabled={!!ocupado} onClick={() => hacer(v.id, () => api(`/solicitudes/${v.id}`, 'DELETE'))}>Quitar</button>}
                    {toca && <a className="boton" href={`#/v/${v.id}`}>Revisar</a>}
                    {((v.estado === 'en_marcha' && !toca) || v.estado === 'terminada') && <a className="boton" href={`#/v/${v.id}`}>Ver</a>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
