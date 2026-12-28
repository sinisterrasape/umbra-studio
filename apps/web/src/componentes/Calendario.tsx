// Publisher → Calendario: el mes entero, o la semana con una fila por canal. Los vídeos sin publicar se arrastran a un día,
// o se pulsa el día; los ya programados se arrastran para cambiarlos de día. Los huecos libres del horario salen con línea de puntos.
import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { EN_PC } from '../lugar';
import { bonita, campo, dia, hora, juntar, lunes, propuesta, sumarDias } from '../fechas';
import { libres, textoHueco, type Hueco } from '../huecos';
import type { Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';
import { Dialogo } from './Dialogo';
import { Repartir } from './Repartir';
import { cambiable, cambiarFecha, colorDe, DialogoSubida, FORMATO, MiniaturaListo, NombreCanal, PcApagado, textoFecha, usarSubidas, type Listo, type Subida } from './Subidas';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const clave = (l: Listo) => `${l.proyecto}/${l.formato}`;
const guardada = () => { try { return localStorage.getItem('umbra-calendario') === 'semana'; } catch { return false; } };

const ESTRECHA = '(max-width: 700px)';
function useEstrecha() {
  const [si, setSi] = useState(() => matchMedia(ESTRECHA).matches);
  useEffect(() => { const m = matchMedia(ESTRECHA), f = () => setSi(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return si;
}

export function Calendario() {
  const estrecha = useEstrecha();
  const { d, error, pedir } = usarSubidas();
  const [semana, setSemana] = useState(guardada);
  const [ancla, setAncla] = useState(() => new Date());
  const [canal, setCanal] = useState('');
  const [formato, setFormato] = useState<'' | 'largo' | 'short'>('');
  const [abierta, setAbierta] = useState('');
  const [hueco, setHueco] = useState<{ dia: string; canal: string; libre?: Hueco } | null>(null);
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
  const huecos = (en: string, c = '') => d.canales.filter((x) => x.estado === 'conectado' && (!canal || x.id === canal) && (!c || x.id === c))
    .flatMap((x) => libres(x, d.publicaciones, en)).filter((h) => !formato || !h.formato || h.formato === formato).sort((a, b) => a.cuando - b.cuando);
  const ir = (l: Listo, en: string, c: string) => { location.hash = `#/publisher/publicar/${encodeURIComponent(l.proyecto)}/${l.formato}/${en}${c ? `/${c}` : ''}`; };

  const soltar = async (e: DragEvent, en: string, c: string, libre?: Hueco) => {
    e.preventDefault(); e.stopPropagation(); setSobre(''); setAviso('');
    const cabe = (f: string) => { if (!libre?.formato || libre.formato === f) return true; setAviso(`Ese hueco es para ${libre.formato === 'short' ? 'Shorts' : 'vídeos largos'}.`); sonar('error'); return false; };
    const [tipo, id] = e.dataTransfer.getData('text/plain').split('|');
    if (tipo === 'listo') { const l = pendientes.find((x) => clave(x) === id); if (l && cabe(l.formato)) ir(l, libre ? campo(libre.cuando) : en, c || canal); return; }
    const s = d.publicaciones.find((x) => tipo === 'subida' && x.id === id);
    if (!s || !libre && dia(s.cuando!) === en && (!c || c === s.canal) || !cabe(s.formato)) return;
    const mueve = c && c !== s.canal;
    if (mueve && s.video) { setAviso('Ese vídeo ya está en YouTube: no se puede pasar a otro canal.'); sonar('error'); return; }
    try { const cuando = libre?.cuando ?? juntar(en, hora(s.cuando!)); await cambiarFecha(s.id, { modo: 'fecha', cuando, canal: c || s.canal, hueco: !!libre }); setAviso(`«${s.titulo}» se publicará: ${bonita(cuando)}`); sonar('ok'); } catch (x) { setAviso((x as Error).message); sonar('error'); }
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
        {huecos(en, c).map((h) => {
          const x = d.canales.find((y) => y.id === h.canal);
          return <button key={`${h.canal}${h.cuando}${h.formato}`} type="button" className="libre" style={{ borderColor: colorDe(x) }} aria-label={`Hueco libre de ${x?.nombre}: ${textoHueco(h)}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => void soltar(e, en, h.canal, h)} onClick={() => setHueco({ dia: campo(h.cuando), canal: h.canal, libre: h })}><b>{hora(h.cuando)}</b> {h.formato === 'short' ? 'Short libre' : 'Libre'}</button>;
        })}
        {abre && <button type="button" className="mas" aria-label={`Publicar el ${t.toLocaleDateString('es', { day: 'numeric', month: 'long' })}`} onClick={() => setHueco({ dia: en, canal: c || canal })}>＋</button>}
      </div>
    );
  };
  // En pantallas estrechas no hay cuadrícula: una lista por días.
  const lista = (xs: Subida[], hs: Hueco[] = []) => [...new Set([...xs, ...hs].map((s) => dia(s.cuando!)))].sort((a, b) => (hs.length ? a.localeCompare(b) : 0)).map((k) => (
    <section key={k}>
      <h3 className="cab">{new Date(`${k}T12:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
      {xs.filter((s) => dia(s.cuando!) === k).map((s) => {
        const c = d.canales.find((x) => x.id === s.canal), [clase, texto] = s.estado === 'error' ? ['error', 'Revisar'] : s.estado === 'subiendo' ? ['', `Subiendo ${s.progreso} %`] : s.estado === 'cola' ? ['', 'En cola'] : s.privacidad === 'public' ? ['pc-on', 'Publicado'] : s.cuando! > Date.now() ? ['pc-on', 'Programado'] : textoFecha(s);
        return (
          <button key={s.id} type="button" className="agenda" onClick={() => setAbierta(s.id)}>
            {s.miniatura ? <img className="foto" src={`/api/publisher/publicaciones/${s.id}/miniatura`} alt="" /> : <span className="foto" />}
            <span><b>{s.titulo}</b><span>{c && <NombreCanal c={c} />}</span><span><span className="suave">{hora(s.cuando!)} · </span><span className={clase}>{texto}</span></span></span>
          </button>
        );
      })}
      {hs.filter((h) => dia(h.cuando) === k).map((h) => {
        const c = d.canales.find((x) => x.id === h.canal);
        return <button key={`${h.canal}${h.cuando}${h.formato}`} type="button" className="libre grande" style={{ borderColor: colorDe(c) }} onClick={() => setHueco({ dia: campo(h.cuando), canal: h.canal, libre: h })}><span><b>{hora(h.cuando)}</b> {h.formato === 'short' ? 'Hueco libre para un Short' : 'Hueco libre'}</span>{c && <span><NombreCanal c={c} /></span>}</button>;
      })}
    </section>
  ));
  const proximas = visibles.filter((s) => dia(s.cuando!) >= hoy), pasadas = visibles.filter((s) => dia(s.cuando!) < hoy).reverse().slice(0, 30);
  const abiertos = estrecha ? Array.from({ length: 14 }, (_, i) => huecos(dia(sumarDias(new Date(), i)))).flat() : [];
  const agenda = (
    <>
      {proximas.length || abiertos.length ? lista(proximas, abiertos) : <p>No hay nada programado.</p>}
      {pasadas.length > 0 && <details className="pasadas"><summary>Anteriores</summary>{lista(pasadas)}</details>}
    </>
  );
  const inicio = lunes(semana ? ancla : new Date(ancla.getFullYear(), ancla.getMonth(), 1)), dias = (n: number) => Array.from({ length: n }, (_, i) => sumarDias(inicio, i));
  const filas = Math.ceil((lunes(new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0)).getTime() - inicio.getTime()) / (7 * 86_400_000) + 0.5);
  const elegida = d.publicaciones.find((s) => s.id === abierta);
  const canalesVistos: Canal[] = d.canales.filter((c) => !canal || c.id === canal);
  const paraHueco = pendientes.filter((l) => !hueco?.libre?.formato || l.formato === hueco.libre.formato);
  const titulo = semana ? `Semana del ${inicio.toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : ancla.toLocaleDateString('es', { month: 'long', year: 'numeric' }).replace(' de ', ' ');

  const bandeja = (
    <aside className={`bandeja ${semana ? 'ancha' : ''}`}>
      <h3>Por publicar</h3>
      {!pendientes.length && <p className="suave">No hay vídeos pendientes.</p>}
      <div className="lista">
        {pendientes.map((l) => (
          <label key={clave(l)} className="bj" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', `listo|${clave(l)}`)}>
            <input type="checkbox" checked={marcados.includes(clave(l))} onChange={(e) => setMarcados(e.target.checked ? [...marcados, clave(l)] : marcados.filter((x) => x !== clave(l)))} />
            <MiniaturaListo l={l} />
            <span>{l.titulo}<small>{FORMATO[l.formato]}</small></span>
          </label>
        ))}
      </div>
      {pendientes.length > 0 && <><p className="suave">{estrecha ? 'Marca uno o varios para programarlos de una vez.' : 'Arrastra un vídeo a un día, pulsa ＋, o marca varios y repártelos.'}</p><button className="secundario" disabled={!elegidos.length || !d.canales.length} onClick={() => setRepartir(true)}>Repartir{elegidos.length ? ` ${elegidos.length}` : ''}</button></>}
    </aside>
  );
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <PcApagado d={d} />
      {!d.canales.length && <div className="panel"><p>Para publicar, primero <a href="#/publisher/canales">conecta un canal de YouTube</a>.</p></div>}
      <div className="ops" style={{ margin: '14px 0' }}>
        <button type="button" className="op" aria-pressed={!canal} onClick={() => setCanal('')}>Todos los canales</button>
        {d.canales.map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}
        <select aria-label="Formato" value={formato} onChange={(e) => setFormato(e.target.value as typeof formato)}><option value="">Largos y Shorts</option><option value="largo">Solo largos</option><option value="short">Solo Shorts</option></select>
      </div>
      {!estrecha && <div className="mandos">
        <button className="secundario" aria-label="Anterior" onClick={() => mover(-1)}>‹</button>
        <h2>{titulo}</h2>
        <button className="secundario" aria-label="Siguiente" onClick={() => mover(1)}>›</button>
        <button className="secundario" onClick={() => setAncla(new Date())}>Hoy</button>
        <div className="ops" role="group" aria-label="Vista"><button type="button" className="op" aria-pressed={!semana} onClick={() => ver(false)}>Mes</button><button type="button" className="op" aria-pressed={semana} onClick={() => ver(true)}>Semana</button></div>
      </div>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {estrecha ? <>{agenda}{bandeja}</> : <><div className={semana ? '' : 'cal'}>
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
      {semana && bandeja}</>}
      <p className="suave">Las horas son las de este {EN_PC ? 'equipo' : 'aparato'}.</p>
      {elegida && <DialogoSubida s={elegida} canales={d.canales} publicaciones={d.publicaciones} onCerrar={() => { setAbierta(''); void pedir(); }} />}
      {hueco && (
        <Dialogo titulo="¿Qué vídeo?" onCerrar={() => setHueco(null)}>
          <p className="suave">{hueco.libre ? textoHueco(hueco.libre) : bonita(propuesta(hueco.dia))}. Podrás cambiar la hora.</p>
          {!paraHueco.length && <p>No hay vídeos pendientes para este hueco. Se queda vacío.</p>}
          <div className="lista">{paraHueco.map((l) => <button key={clave(l)} type="button" className="op" onClick={() => ir(l, hueco.dia, hueco.canal)}>{l.titulo} · {FORMATO[l.formato]}</button>)}</div>
          <div className="acciones"><button className="secundario" onClick={() => setHueco(null)}>Cerrar</button></div>
        </Dialogo>
      )}
      {repartir && <Repartir videos={elegidos} canales={d.canales} canal={canal} publicaciones={d.publicaciones} onCerrar={(hechos) => { setRepartir(false); setMarcados(marcados.filter((k) => !hechos.includes(k))); void pedir(); }} />}
    </>
  );
}
