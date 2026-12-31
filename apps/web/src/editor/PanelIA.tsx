import { useState } from 'react';
import { Fallo } from '../componentes/Fallo';
import { api } from '../api';
import { cuadro, reloj, type DatosFormato, type Nota } from './modelo';
import type { Marca, Util } from './Marcador';
import type { Uso } from './usarEdicion';

const UTILES: [Util, string][] = [['recuadro', '▭ Recuadro'], ['flecha', '↗ Flecha'], ['lapiz', '✎ Lápiz']];
const seguidos = (k: number[], paso: number, dur: number) => { const r: [number, number][] = []; for (const x of k) { const u = r.at(-1); if (u && u[1] === x * paso) u[1] += paso; else r.push([x * paso, (x + 1) * paso]); } return r.map(([a, z]) => `${reloj(a)}–${reloj(Math.min(dur, z))}`).join(', '); };

/** Señalar algo y pedir el cambio a la IA; y, cuando vuelve, comparar el antes y el después. */
export function PanelIA({ u, f, rango, setRango, util, setUtil, marcas, setMarcas, retratar, verAntes, setVerAntes, ver }: {
  u: Uso; f: DatosFormato; rango: [number, number]; setRango: (r: [number, number]) => void; util: Util; setUtil: (u: Util) => void; marcas: Marca[]; setMarcas: (m: Marca[]) => void;
  retratar: () => { imagen: string; zona?: Nota['zona'] } | null; verAntes: boolean; setVerAntes: (x: boolean) => void; ver: (n: Nota) => void;
}) {
  const [texto, setTexto] = useState(''), [ocupado, setOcupado] = useState(false);
  const d = u.d!, b = f.base, de = (e: Nota['estado']) => d.notas.filter((n) => n.estado === e), pendientes = de('pendiente'), hechas = de('hecha'), enviadas = de('enviada'), fuera = d.formatos.filter((x) => x.fuera.length);
  const problema = !!d.fase && ['error', 'interrumpida', 'limite', 'sin_sesion'].includes(d.fase.estado), trabaja = d.trabajando || !!d.tarea;
  const con = async (g: () => Promise<unknown>) => { setOcupado(true); await g(); setOcupado(false); };
  const borrar = (n: Nota) => con(async () => { try { await api(`${u.ruta}/notas/${encodeURIComponent(n.id)}`, { method: 'DELETE' }); } catch (e) { u.setError((e as Error).message); } await u.cargar(); });
  const anotar = () => con(async () => { const r = marcas.length ? retratar() : null; if (await u.pedir('notas', { formato: b.formato, desde: rango[0], hasta: rango[1], texto, ...(r ?? {}) })) { setTexto(''); setMarcas([]); } });
  const tiempo = (n: Nota) => <button className="enlace" onClick={() => ver(n)}>{d.formatos.length > 1 ? (n.formato === 'horizontal' ? 'Vídeo · ' : 'Short · ') : ''}{reloj(n.desde)}–{reloj(n.hasta)}</button>;

  if (enviadas.length || (trabaja && d.tarea?.que !== 'sonido')) return (
    <>
      <h3>{d.tarea?.que === 'voz' ? 'Voz nueva' : 'Aplicando tus cambios'}</h3>
      {trabaja ? <p className="ed-girando">{d.tarea ? d.tarea.texto || 'Rehaciendo esos segundos…' : /motor\.py/.test(d.fase?.mensaje ?? '') ? 'Rehaciendo solo esos segundos…' : d.fase?.mensaje}</p> : <><Fallo texto={d.fase?.mensaje ?? 'El cambio se ha parado'} tarea ia /><p><a href={`#/p/${encodeURIComponent(d.id)}`}>Ver todas las soluciones en la página del vídeo</a></p></>}
      {enviadas.map((n) => <p key={n.id} className="ed-tarjeta">{tiempo(n)}<br />{n.texto}</p>)}
      {trabaja ? <>
        <p className="suave ed-nota">Puedes salir y volver: sigue solo.</p>
        <button className="secundario" onClick={() => con(async () => { try { await api(`/api/proyectos/${encodeURIComponent(d.id)}/cancelar`, { method: 'POST' }); } catch (e) { u.setError((e as Error).message); } })}>Cancelar</button>
      </> : <>
        {d.fase?.estado === 'sin_sesion' && <p><a href={`#/p/${encodeURIComponent(d.id)}`}>Conectar {d.ia} en la página del vídeo</a></p>}
        <button disabled={ocupado} onClick={() => con(async () => { try { await api(`/api/proyectos/${encodeURIComponent(d.id)}/reintentar`, { method: 'POST' }); } catch (e) { u.setError((e as Error).message); } await u.cargar(); })}>↻ Reintentar</button>
        <button className="secundario" disabled={ocupado} onClick={() => con(() => u.pedir('antes'))}>Dejarlo como estaba</button>
      </>}
    </>
  );
  return (
    <>
      {hechas.length > 0 && <>
        <h3>Mira cómo ha quedado</h3>
        {f.hayAntes && <div className="segmentos ed-antes"><button aria-pressed={verAntes} onClick={() => setVerAntes(true)}>Antes</button><button aria-pressed={!verAntes} onClick={() => setVerAntes(false)}>Después</button></div>}
        {hechas.map((n) => (
          <div key={n.id} className="ed-tarjeta">{tiempo(n)}<br />{n.texto}
            <div><button disabled={ocupado} onClick={() => con(() => u.pedir(`notas/${encodeURIComponent(n.id)}/aceptar`))}>Me quedo con este</button>
              <button className="secundario" disabled={ocupado} title={hechas.length > 1 ? 'Se hizo junto con otros cambios: la IA lo deshará en la próxima tanda' : ''} onClick={() => con(async () => { setVerAntes(false); const r = await u.pedir<{ pendiente: boolean }>(`notas/${encodeURIComponent(n.id)}/volver`); if (r?.pendiente) u.setError(''); })}>Volver al anterior</button></div>
          </div>
        ))}
        {hechas.length > 1 && <button className="secundario" disabled={ocupado} onClick={() => con(async () => { setVerAntes(false); await u.pedir('antes'); })}>Deshacer toda la tanda</button>}
      </>}
      {fuera.length > 0 && <div className="ed-tarjeta aviso">
        La IA también ha cambiado algo que no pediste: {fuera.map((x) => `${d.formatos.length > 1 ? (x.formato === 'horizontal' ? 'vídeo ' : 'Short ') : ''}${seguidos(x.fuera, x.base.paso, x.base.duracion)}`).join('; ')}. La prueba todavía enseña ahí lo de antes, pero la entrega saldría distinta.
        <div><button disabled={ocupado} onClick={() => con(() => u.pedir('fuera'))}>Aceptarlo y verlo</button><button className="secundario" disabled={ocupado} onClick={() => con(async () => { setVerAntes(false); await u.pedir('antes'); })}>Deshacer</button></div>
      </div>}
      <h3>Pedir un cambio a la IA</h3>
      <p className="suave ed-nota">Señala en el vídeo, o elige solo el trozo naranja de las pistas, y escribe qué quieres.</p>
      <div className="ed-utiles">{UTILES.map(([x, n]) => <button key={x} className="secundario" aria-pressed={util === x} onClick={() => setUtil(x)}>{n}</button>)}
        <button className="enlace" disabled={!marcas.length} onClick={() => setMarcas(marcas.slice(0, -1))}>Quitar marca</button></div>
      <div className="ed-trozo">De <Segundos valor={rango[0]} poner={(x) => setRango([Math.min(cuadro(x, b.fps), rango[1] - 0.2), rango[1]])} max={b.duracion} /> a <Segundos valor={rango[1]} poner={(x) => setRango([rango[0], Math.max(cuadro(x, b.fps), rango[0] + 0.2)])} max={b.duracion} /> s</div>
      <textarea rows={3} aria-label="Qué quieres cambiar" value={texto} placeholder="Por ejemplo: haz el gato naranja y que mueva la cola" onChange={(e) => setTexto(e.target.value)} />
      <button className="secundario" disabled={ocupado || !texto.trim()} onClick={anotar}>Añadir a la lista</button>
      {pendientes.length > 0 && <>
        <h3>Por aplicar</h3>
        {pendientes.map((n) => <div key={n.id} className="ed-tarjeta">{tiempo(n)}<button className="enlace ed-x" aria-label="Quitar este cambio" disabled={ocupado} onClick={() => borrar(n)}>✕</button><br />{n.texto}</div>)}
        <button className="ed-aplicar" disabled={ocupado || problema && enviadas.length > 0} onClick={() => con(async () => { await u.guardar(); await u.pedir('aplicar'); })}>Aplicar {pendientes.length === 1 ? 'el cambio' : `los ${pendientes.length} cambios`} con {d.ia}</button>
      </>}
    </>
  );
}
function Segundos({ valor, poner, max }: { valor: number; poner: (x: number) => void; max: number }) {
  return <input type="number" aria-label="Segundo" min={0} max={max} step={0.1} value={Number(valor.toFixed(2))} onChange={(e) => { const x = Number(e.target.value); if (Number.isFinite(x) && x >= 0 && x <= max) poner(x); }} />;
}
