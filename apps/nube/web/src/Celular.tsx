import { useEffect, useState } from 'react';
import { api } from './api';

interface Instalable extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let oferta: Instalable | null = null;
const oyentes = new Set<() => void>();
const cambiar = (o: Instalable | null) => { oferta = o; for (const f of oyentes) f(); };

export const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
const movil = iphone || /Android/.test(navigator.userAgent);
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Se llama al arrancar: Android ofrece instalar muy pronto y solo una vez. */
export function prepararApp() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); cambiar(e as Instalable); });
  addEventListener('appinstalled', () => cambiar(null));
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.ir === 'string') location.hash = e.data.ir; });
  }
}
function useOferta() {
  const [, pintar] = useState(0);
  useEffect(() => { const f = () => pintar((n) => n + 1); oyentes.add(f); return () => { oyentes.delete(f); }; }, []);
  return oferta;
}

/** En la lista, solo desde un celular que aún no la tiene instalada. */
export function Invitacion() {
  const [oculta, setOculta] = useState(() => localStorage.getItem('umbra_app') === 'no');
  if (!movil || instalada() || oculta) return null;
  return (
    <aside className="n-invitacion">
      <img src="/app/icono-192.png" alt="" width={56} height={56} />
      <p>Instala Umbra Studio en tu celular y ábrela como cualquier otra app.</p>
      <div className="n-invitacion-botones">
        <a className="boton" href="#/app">Instalar</a>
        <button className="secundario" onClick={() => { localStorage.setItem('umbra_app', 'no'); setOculta(true); }}>Ahora no</button>
      </div>
    </aside>
  );
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const admite = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function Celular() {
  const instalar = useOferta();
  const [activos, setActivos] = useState<boolean | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!admite) return;
    // Si este aparato ya los tenía, se vuelve a apuntar a nombre de quien ha entrado.
    void navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then(async (s) => {
      if (s && Notification.permission === 'granted') { await api('/avisos', 'POST', s.toJSON()); setActivos(true); } else setActivos(false);
    }).catch(() => setActivos(false));
  }, []);
  const hacer = async (f: () => Promise<string>) => {
    setOcupado(true); setError(''); setMensaje('');
    try { setMensaje(await f()); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  };
  const activar = () => hacer(async () => {
    if (await Notification.requestPermission() !== 'granted') throw new Error('El celular no dio permiso. Actívalo en Ajustes, Notificaciones, Umbra Studio.');
    const { clave } = await api<{ clave: string | null }>('/avisos');
    if (!clave) throw new Error('Los avisos todavía no están preparados en la web');
    const r = await navigator.serviceWorker.ready;
    const s = await r.pushManager.getSubscription() ?? await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) });
    await api('/avisos', 'POST', s.toJSON());
    setActivos(true);
    return 'Avisos activados en este aparato.';
  });
  const quitar = () => hacer(async () => {
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (s) { await api('/avisos/quitar', 'POST', { endpoint: s.endpoint }); await s.unsubscribe(); }
    setActivos(false);
    return 'Avisos desactivados.';
  });
  const probar = () => hacer(async () => { await api('/avisos/probar', 'POST'); return 'Aviso enviado: debería llegar en unos segundos.'; });

  return (
    <>
      <p><a href="#/cuenta">← Ajustes</a></p>
      <h1>App y avisos</h1>
      <div className="n-app"><img src="/app/icono-192.png" alt="Icono de Umbra Studio" width={96} height={96} /><p>Pide, revisa, descarga y publica tus vídeos desde el celular. Los hace tu ordenador, que tiene que estar encendido y con Umbra abierta.</p></div>

      <h2>Instalar</h2>
      {instalada() ? <p className="n-on">Ya estás usando la app instalada.</p>
        : iphone ? <ol className="n-pasos">
          <li>Abre esta página en <b>Safari</b>.</li>
          <li>Pulsa <b>Compartir</b>, el cuadrado con una flecha hacia arriba.</li>
          <li>Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.</li>
          <li>Abre Umbra Studio desde su icono. La primera vez te pedirá el código del correo.</li>
        </ol>
        : instalar ? <button onClick={() => { void instalar.prompt(); void instalar.userChoice.then(() => cambiar(null)); }}>Instalar Umbra Studio</button>
        : movil ? <ol className="n-pasos">
          <li>Abre esta página en <b>Chrome</b>.</li>
          <li>Pulsa el menú <b>⋮</b>, arriba a la derecha.</li>
          <li>Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</li>
        </ol>
        : <p>Abre <b className="n-direccion">{location.host}</b> en tu celular y entra con tu correo. Allí verás cómo instalarla.</p>}

      <h2>Avisos</h2>
      <p>Te avisa cuando te toca revisar, cuando un vídeo está terminado o listo para descargar, y cuando algo falla. También cuando un vídeo queda programado en YouTube, se publica o necesita algo. Solo recibes los de tus vídeos.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {mensaje && <p className="n-on" role="status">{mensaje}</p>}
      {iphone && !instalada() ? <p className="aviso">En iPhone, instala primero la app y activa los avisos desde ella.</p>
        : !admite ? <p className="aviso">Este navegador no admite avisos.</p>
        : <div className="acciones">
          {activos ? <><button disabled={ocupado} onClick={probar}>Enviar un aviso de prueba</button><button className="borrar" disabled={ocupado} onClick={quitar}>Desactivar</button></>
            : <button disabled={ocupado || activos === null} onClick={activar}>Activar avisos</button>}
        </div>}
    </>
  );
}
