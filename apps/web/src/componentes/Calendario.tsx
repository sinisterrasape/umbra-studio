// Publisher → Calendario: el mes entero, o la semana con una fila por canal. Los vídeos sin publicar se arrastran a un día,
// o se pulsa el día; los ya programados se arrastran para cambiarlos de día.
import { useState, type DragEvent, type ReactNode } from 'react';
import { bonita, dia, hora, juntar, lunes, propuesta, sumarDias } from '../fechas';
import type { Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';
import { Dialogo } from './Dialogo';
import { Repartir } from './Repartir';
import { cambiable, cambiarFecha, colorDe, DialogoSubida, FORMATO, NombreCanal, usarSubidas, type Listo, type Subida } from './Subidas';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const clave = (l: Listo) => `${l.proyecto}/${l.formato}`;
const guardada = () => { try { return localStorage.getItem('umbra-calendario') === 'semana'; } catch { return false; } };

export function Calendario() {
  const { d, error, pedir } = usarSubidas();
  const [semana, setSemana] = useState(guardada);
  const [ancla, setAncla] = useState(() => new Date());
  const [canal, setCanal] = useState('');
  const [formato, setFormato] = useState<'' | 'largo' | 'short'>('');
  const [abierta, setAbierta] = useState('');
  const [hueco, setHueco] = useState<{ dia: string; canal: string } | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [repartir, setRepartir] = useState(false);
  const [sobre, setSobre] = useState('');
  const [aviso, setAviso] = useState('');
  if (!d) return error ? <p className="error" role="alert">{error}</p> : <p className="suave">Cargando…</p>;

  const hoy = dia(new Date());
  const pendientes = d.listos.filter((l) => !l.canales.length && (!formato || l.formato === formato));
  const visibles = d.publicaciones.filter((s) => s.modo === 'fecha' && s.cuando && s.privacidad !== 'borrado' && (!canal || s.canal === canal) && (!formato || s.formato === formato)).sort((a, b) => a.cuando! - b.cuando!);
  const elegidos = pendientes.filter((l) => marcados.includes(clave(l)));
  const ver = (x: boolean) => { setSemana(x); try { localStorage.setItem('umbra-calendario', x ? 'semana' : 'mes'); } catch { /* sin almacenamiento */ } };
  const mover = (n: number) => setAncla(semana ? sumarDias(ancla, 7 * n) : new Date(ancla.getFullYear(), ancla.getMonth() + n, 1));
  const ir = (l: Listo, en: string, c: string) => { location.hash = `#/publisher/publicar/${encodeURIComponent(l.proyecto)}/${l.formato}/${en}${c ? `/${c}` : ''}`; };

  const soltar = async (e: DragEvent, en: string, c: string) => {
    e.preventDefault(); setSobre(''); setAviso('');
    const [tipo, id] = e.dataTransfer.getData('text/plain').split('|');
    if (tipo === 'listo') { const l = pendientes.find((x) => clave(x) === id); if (l) ir(l, en, c || canal); return; }
    const s = d.publicaciones.find((x) => tipo === 'subida' && x.id === id);
    if (!s || dia(s.cuando!) === en && (!c || c === s.canal)) return;
    const mueve = c && c !== s.canal;
    if (mueve && s.video) { setAviso('Ese vídeo ya está en YouTube: no se puede pasar a otro canal.'); sonar('error'); return; }
    try { const cuando = juntar(en, hora(s.cuando!)); await cambiarFecha(s.id, { modo: 'fecha', cuando, canal: c || s.canal }); setAviso(`«${s.titulo}» se publicará: ${bonita(cuando)}`); sonar('ok'); } catch (x) { setAviso((x as Error).message); sonar('error'); }
    void pedir();
  };
  const ficha = (s: Subida) => {
    const c = d.canales.find((x) => x.id === s.canal), mal = s.estado === 'error';
    return (
      <button key={s.id} type="button" className="ev" style={{ borderLeftColor: colorDe(c) }} draggable={cambiable(s)} onDragStart={(e) => e.dataTransfer.setData('text/plain', `subida|${s.id}`)} onClick={(e) => { e.stopPropagation(); setAbierta(s.id); }}>
        {s.miniatura && <img src={`/api/publisher/publicaciones/${s.id}/miniatura`} alt="" draggable={false} />}
        <span className="nombre"><b>{hora(s.cuando!)}</b> {s.titulo}</span>
        {mal ? <span className="error">Revisar</span> : s.privacidad === 'public' ? <span className="pc-on">✔ Publicado</span> : s.estado !== 'lista' && <span className="suave">{s.estado === 'subiendo' ? `${s.progreso} %` : s.estado === 'cola' ? 'En cola' : 'Procesando'}</span>}
      </button>
    );
  };
  const celda = (t: Date, c: string, contenido: Subida[], extra?: ReactNode, clase = '') => {
    const en = dia(t), k = en + c, abre = en >= hoy && pendientes.length > 0 && d.canales.length > 0;
    return (
      <div key={k} className={`dia ${clase} ${en < hoy ? 'pasado' : ''} ${en === hoy ? 'hoy' : ''} ${sobre === k ? 'sobre' : ''}`}
        onDragOver={en >= hoy ? (e) => { e.preventDefault(); if (sobre !== k) setSobre(k); } : undefined} onDragLeave={() => setSobre('')} onDrop={en >= hoy ? (e) => void soltar(e, en, c) : undefined}>
        {extra}
        {contenido.map(ficha)}
        {abre && <button type="button" className="mas" aria-label={`Publicar el ${t.toLocaleDateString('es', { day: 'numeric', month: 'long' })}`} onClick={() => setHueco({ dia: en, canal: c || canal })}>＋</button>}
      </div>
    );
  };
  const inicio = lunes(semana ? ancla : new Date(ancla.getFullYear(), ancla.getMonth(), 1)), dias = (n: number) => Array.from({ length: n }, (_, i) => sumarDias(inicio, i));
  const filas = Math.ceil((lunes(new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0)).getTime() - inicio.getTime()) / (7 * 86_400_000) + 0.5);
  const elegida = d.publicaciones.find((s) => s.id === abierta);
  const canalesVistos: Canal[] = d.canales.filter((c) => !canal || c.id === canal);
  const titulo = semana ? `Semana del ${inicio.toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : ancla.toLocaleDateString('es', { month: 'long', year: 'numeric' }).replace(' de ', ' ');

  const bandeja = (
    <aside className={`bandeja ${semana ? 'ancha' : ''}`}>
      <h3>Por publicar</h3>
      {!pendientes.length && <p className="suave">No hay vídeos pendientes.</p>}
      <div className="lista">
        {pendientes.map((l) => (
          <label key={clave(l)} className="bj" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', `listo|${clave(l)}`)}>
            <input type="checkbox" checked={marcados.includes(clave(l))} onChange={(e) => setMarcados(e.target.checked ? [...marcados, clave(l)] : marcados.filter((x) => x !== clave(l)))} />
            <span>{l.titulo}<small>{FORMATO[l.formato]}</small></span>
          </label>
        ))}
      </div>
      {pendientes.length > 0 && <><p className="suave">Arrastra un vídeo a un día, pulsa ＋, o marca varios y repártelos.</p><button className="secundario" disabled={!elegidos.length || !d.canales.length} onClick={() => setRepartir(true)}>Repartir{elegidos.length ? ` ${elegidos.length}` : ''}</button></>}
    </aside>
  );
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      {!d.canales.length && <div className="panel"><p>Para publicar, primero <a href="#/publisher/canales">conecta un canal de YouTube</a>.</p></div>}
      <div className="ops" style={{ margin: '14px 0' }}>
        <button type="button" className="op" aria-pressed={!canal} onClick={() => setCanal('')}>Todos los canales</button>
        {d.canales.map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}
        <select aria-label="Formato" value={formato} onChange={(e) => setFormato(e.target.value as typeof formato)}><option value="">Largos y Shorts</option><option value="largo">Solo largos</option><option value="short">Solo Shorts</option></select>
      </div>
      <div className="mandos">
        <button className="secundario" aria-label="Anterior" onClick={() => mover(-1)}>◀</button>
        <h2>{titulo}</h2>
        <button className="secundario" aria-label="Siguiente" onClick={() => mover(1)}>▶</button>
        <button className="secundario" onClick={() => setAncla(new Date())}>Hoy</button>
        <div className="ops" role="group" aria-label="Vista"><button type="button" className="op" aria-pressed={!semana} onClick={() => ver(false)}>Mes</button><button type="button" className="op" aria-pressed={semana} onClick={() => ver(true)}>Semana</button></div>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className={semana ? '' : 'cal'}>
        {!semana && bandeja}
        <div className="tabla-scroll">
          {semana ? (
            <div className="semana">
              <div />{dias(7).map((t, i) => <div key={i} className="cab">{DIAS[i]} {t.getDate()}</div>)}
              {canalesVistos.map((c) => [<div key={c.id} className="quien"><span><NombreCanal c={c} /></span></div>, ...dias(7).map((t) => celda(t, c.id, visibles.filter((s) => s.canal === c.id && dia(s.cuando!) === dia(t))))])}
            </div>
          ) : (
            <div className="mes">
              {DIAS.map((x) => <div key={x} className="cab">{x}</div>)}
              {dias(filas * 7).map((t) => celda(t, '', visibles.filter((s) => dia(s.cuando!) === dia(t)), <i>{t.getDate()}</i>, t.getMonth() === ancla.getMonth() ? '' : 'fuera'))}
            </div>
          )}
        </div>
      </div>
      {semana && bandeja}
      <p className="suave">Las horas son las de este equipo.</p>
      {elegida && <DialogoSubida s={elegida} canales={d.canales} onCerrar={() => { setAbierta(''); void pedir(); }} />}
      {hueco && (
        <Dialogo titulo="¿Qué vídeo?" onCerrar={() => setHueco(null)}>
          <p className="suave">{bonita(propuesta(hueco.dia))}. Podrás cambiar la hora.</p>
          <div className="lista">{pendientes.map((l) => <button key={clave(l)} type="button" className="op" onClick={() => ir(l, hueco.dia, hueco.canal)}>{l.titulo} · {FORMATO[l.formato]}</button>)}</div>
          <div className="acciones"><button className="secundario" onClick={() => setHueco(null)}>Cerrar</button></div>
        </Dialogo>
      )}
      {repartir && <Repartir videos={elegidos} canales={d.canales} canal={canal} onCerrar={(hechos) => { setRepartir(false); setMarcados(marcados.filter((k) => !hechos.includes(k))); void pedir(); }} />}
    </>
  );
}
