import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';

export interface EstadoSesion { instalado: boolean; sesion: boolean; metodo?: string; detalle: string }

/** Consulta la sesión de Claude Code; mientras espera un inicio de sesión, la vuelve a consultar cada 3 s. */
export function useSesionClaude() {
  const [estado, setEstado] = useState<EstadoSesion | null>(null);
  const [esperando, setEsperando] = useState(false);
  const vivo = useRef(true);
  const comprobar = () => api<EstadoSesion>('/api/claude/sesion').then((e) => { if (vivo.current) setEstado(e); return e; });
  useEffect(() => {
    vivo.current = true;
    comprobar();
    return () => { vivo.current = false; };
  }, []);
  useEffect(() => {
    if (!esperando) return;
    const t = setInterval(async () => {
      const e = await comprobar();
      if (e.sesion) setEsperando(false);
    }, 3000);
    const limite = setTimeout(() => setEsperando(false), 10 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(limite); };
  }, [esperando]);
  const iniciar = async () => {
    await postJson('/api/claude/login', {});
    setEsperando(true);
  };
  return { estado, esperando, iniciar, comprobar };
}

/** Paso «Conecta tu cuenta de Claude». No muestra nada si ya hay sesión (salvo que se pida `siempre`). */
export function PasoSesion({ sesion, siempre = false }: { sesion: ReturnType<typeof useSesionClaude>; siempre?: boolean }) {
  const { estado, esperando, iniciar, comprobar } = sesion;
  if (!estado) return <div className="panel sesion"><p className="suave">Comprobando la sesión de Claude…</p></div>;
  if (estado.sesion) return siempre ? <p className="sesion-ok">✔ Claude conectado ({estado.metodo})</p> : null;
  if (!estado.instalado) return (
    <div className="panel sesion mal">
      <h3>1 · Instala Claude Code</h3>
      <p>La plataforma usa Claude Code con tu suscripción. Instálalo desde <a href="https://claude.com/claude-code" target="_blank" rel="noreferrer">claude.com/claude-code</a> y vuelve aquí.</p>
      <button className="secundario" onClick={comprobar}>Ya lo instalé</button>
    </div>
  );
  return (
    <div className="panel sesion">
      <h3>! Conecta tu cuenta de Claude</h3>
      <p>Antes de empezar, inicia sesión con tu suscripción de Claude. Se abrirá una ventana y después tu navegador:
        entra con tu cuenta y autoriza a Claude Code. La plataforma no ve ni guarda tu contraseña.</p>
      {esperando ? (
        <p className="aviso"><span className="pulso">●</span> Esperando a que termines de iniciar sesión en el navegador… (se detecta sola)</p>
      ) : null}
      <div className="acciones">
        <button onClick={iniciar}>{esperando ? 'Abrir otra vez la ventana' : 'Iniciar sesión en Claude'}</button>
        <button className="secundario" onClick={comprobar}>Ya inicié sesión</button>
      </div>
    </div>
  );
}
