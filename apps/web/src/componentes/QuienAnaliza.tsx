// Elegir quién analiza un vídeo: Gemini viéndolo entero, o cualquiera de las IA de esta persona con el texto y las imágenes.
import { useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import { FormularioClave, type FichaMotor } from './MotorIA';

export interface EstadoGemini { instalado: boolean; clave: boolean; usados: number; tope: number }
const CLAVE = 'umbra-analiza', COMPLETO = 'gemini-video';
const tiempo = (s: number) => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };

export function QuienAnaliza({ gemini, segundos, texto, onAnalizar, onCambio, children }: { gemini: EstadoGemini; segundos: number | null; texto: string; onAnalizar: (ia: string) => void; onCambio: () => Promise<unknown>; children?: React.ReactNode }) {
  const [ias, setIas] = useState<FichaMotor[] | null>(null);
  const [elegida, setElegida] = useState(() => localStorage.getItem(CLAVE) ?? '');
  const [instalando, setInstalando] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => void api<{ motores: FichaMotor[] }>('/api/motores').then((d) => setIas(d.motores), () => setIas([])), []);
  // Mientras se instala en su ventana, se mira si ya está.
  useEffect(() => {
    if (!instalando || gemini.instalado) return;
    const t = setInterval(() => void onCambio().catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [instalando, gemini.instalado]);
  if (!ias) return <p>Comprobando tus IA…</p>;

  const listo = gemini.instalado && gemini.clave, queda = Math.max(0, gemini.tope - gemini.usados), cabe = segundos === null || segundos <= queda;
  const opciones = [{ id: COMPLETO, nombre: 'Gemini, vídeo completo', ve: 'Lo ve y lo oye entero: movimiento, música y efectos. No descarga nada. Usa tu clave gratis.', lista: listo && cabe },
    ...ias.map((m) => ({ id: m.id, nombre: m.nombre, ve: 'Lee lo que dice y mira 24 imágenes.', lista: m.sesion }))];
  const puesta = opciones.find((o) => o.id === elegida && (o.lista || o.id === COMPLETO)) ?? opciones.find((o) => o.lista);
  const elegir = (id: string) => { setElegida(id); localStorage.setItem(CLAVE, id); };
  const instalar = async () => { setError(''); try { await postJson('/api/tendencias/gemini/instalar', {}); setInstalando(true); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };

  return <>
    <fieldset className="quien-analiza">
      <legend>Quién lo analiza</legend>
      {opciones.map((o) => {
        const sin = !o.lista && o.id !== COMPLETO;
        return (
          <label key={o.id} className={sin ? 'sin' : ''}>
            <input type="radio" name="quien" checked={puesta?.id === o.id} disabled={sin} onChange={() => elegir(o.id)} />
            <span><b>{o.nombre}</b><small>{o.ve}{sin && <> Sin conectar{EN_PC ? <>: <a href="#/ajustes">Ajustes</a></> : ' en tu ordenador'}.</>}{o.id === COMPLETO && !listo && ' Falta prepararlo.'}</small></span>
          </label>
        );
      })}
    </fieldset>
    {puesta?.id === COMPLETO && <>
      {!EN_PC && !listo && <p className="aviso">Falta prepararlo. Hazlo en tu ordenador, desde esta misma pantalla.</p>}
      {EN_PC && !gemini.instalado && <div className="preparar"><p>Falta <b>gemini-api</b>, el programa oficial de Google. Se abrirá una ventana que lo descarga (7 MB) y lo instala.</p>
        <button type="button" className="secundario" onClick={() => void instalar()}>{instalando ? 'Abrir otra vez la ventana' : 'Instalar gemini-api'}</button>
        {instalando && <p className="aviso">Esperando a que termine la instalación… Se detecta sola.</p>}</div>}
      {EN_PC && gemini.instalado && !gemini.clave && <div className="preparar"><FormularioClave url="https://aistudio.google.com/app/apikey" onGuardada={() => void onCambio()} /></div>}
      {segundos !== null && segundos > 3600 && cabe && <p className="aviso">Este vídeo dura {tiempo(segundos)}. Gemini lo verá con menos imágenes por minuto y gastará {tiempo(segundos)} de las {tiempo(queda)} que te quedan hoy. Si prefieres guardarlas, elige otra IA.</p>}
      {!cabe && <p className="aviso">Este vídeo dura {tiempo(segundos!)} y hoy te quedan {tiempo(queda)} de Gemini. Elige otra IA o espera a mañana.</p>}
      <p className="suave">Hoy llevas {tiempo(gemini.usados)} de {tiempo(gemini.tope)}, según lo que cuenta Umbra. Solo ve vídeos públicos. Con la clave gratis, Google puede usar lo que se le envía para mejorar sus productos: aquí, el enlace, el título y las instrucciones. Si no puede, sigue otra de tus IA.</p>
    </>}
    {!puesta && <p className="aviso">No tienes ninguna IA conectada. Conéctala en {EN_PC ? <a href="#/ajustes">Ajustes</a> : 'Ajustes, en tu ordenador'}.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="acciones"><button disabled={!puesta?.lista} onClick={() => onAnalizar(puesta!.id)}>{texto}</button>{children}</div>
  </>;
}
