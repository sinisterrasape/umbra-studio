// Ajustes → NexLev y vidIQ: conectar la cuenta de cada uno con Umbra y, aparte, como conector de la IA de la persona.
import { useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { sonar } from '../sonido';
import { Fallo } from './Fallo';

export interface Fuente { id: string; nombre: string; web: string; coste: string; estado: 'conectado' | 'caducado' | null }

const PLANES = [['gratis', 'Gratis (5 al día)'], ['lite', 'Lite (150 al día)'], ['pro', 'Pro (300 al día)']];
const IAS = [['claude', 'Claude'], ['chatgpt', 'ChatGPT']];

export function FuentesTendencias() {
  const [fuentes, setFuentes] = useState<Fuente[]>([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [plan, setPlan] = useState('');
  const fallo = (e: Error) => { setError(e.message); sonar('error'); };
  useEffect(() => {
    const pedir = () => void api<Fuente[]>('/api/tendencias/fuentes').then(setFuentes, (e: Error) => setError(e.message));
    pedir();
    void api<{ nexlev: { plan: string } | null }>('/api/tendencias/cuotas').then((c) => setPlan(c.nexlev?.plan ?? 'gratis'), () => {});
    window.addEventListener('focus', pedir); // al volver de dar el permiso
    return () => window.removeEventListener('focus', pedir);
  }, []);
  const quitar = async (f: Fuente) => {
    if (!confirm(`¿Desconectar ${f.nombre}? Se borra su permiso de este equipo.`)) return;
    setError('');
    try {
      setFuentes(await api<Fuente[]>(`/api/tendencias/fuentes/${f.id}`, { method: 'DELETE' }));
      setAviso(`${f.nombre} ya no está en Umbra. Si quieres retirar el permiso del todo, hazlo también en tu cuenta de ${f.nombre}.`);
    } catch (e) { fallo(e as Error); }
  };
  const cambiarPlan = async (p: string) => {
    setError('');
    try { await api('/api/tendencias/plan', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: p }) }); setPlan(p); } catch (e) { fallo(e as Error); }
  };
  const enIA = async (f: Fuente, ia: string, nombre: string) => {
    setError('');
    try {
      await postJson(`/api/tendencias/fuentes/${f.id}/ia/${ia}`, {});
      setAviso(`Se ha abierto una ventana: sigue en ella y en el navegador para usar ${f.nombre} en ${nombre}.`);
    } catch (e) { fallo(e as Error); }
  };
  return (
    <div className="panel" id="fuentes">
      <h2>NexLev y vidIQ</h2>
      <p className="suave">Ayudan en <a href="#/tendencias">Tendencias</a>. Son opcionales y cada persona usa su propia cuenta: créala en su web y conéctala aquí. El permiso se guarda cifrado en este equipo.</p>
      {error && <Fallo texto={error} />}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="motores">
        {fuentes.map((f) => (
          <div key={f.id} className={`motor ${f.estado === 'conectado' ? 'activo' : ''}`}>
            <h3><a href={f.web} target="_blank" rel="noreferrer">{f.nombre}</a></h3>
            <p className="suave">{f.coste}.</p>
            {f.estado === 'conectado' && <p className="sesion-ok">✔ Conectado</p>}
            {f.estado === 'caducado' && <p className="aviso">El permiso ha caducado: vuelve a conectarlo.</p>}
            {f.id === 'nexlev' && f.estado === 'conectado' && <label>Tu plan<select value={plan} onChange={(e) => void cambiarPlan(e.target.value)}>{PLANES.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}</select></label>}
            <div className="acciones">
              {f.estado !== 'conectado' && <a className="boton" href={`/api/tendencias/fuentes/${f.id}/conectar`} target="_blank" rel="noreferrer">{f.estado ? 'Volver a conectar' : 'Conectar'}</a>}
              {f.estado && <button className="secundario" onClick={() => void quitar(f)}>Desconectar</button>}
            </div>
            <details>
              <summary>Usarlo también en tu IA</summary>
              <p className="suave">Para preguntarle a {f.nombre} hablando con tu IA, fuera de Umbra. Es otro permiso, que guarda tu IA. Tendencias no lo necesita.</p>
              <div className="acciones">{IAS.map(([id, nombre]) => <button key={id} className="secundario" onClick={() => void enIA(f, id, nombre)}>Añadir a {nombre}</button>)}</div>
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
