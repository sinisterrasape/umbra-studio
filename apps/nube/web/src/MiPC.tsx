import { useState } from 'react';
import { api, type Estado } from './api';

const visto = (v: string | null) => (v ? `visto el ${new Date(v).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'todavía no se ha conectado');

const LINEA_MAC = 'curl -fsSL https://raw.githubusercontent.com/sinisterrasape/umbra-studio/master/scripts/instalar_mac.sh | bash';

export function MiPC({ estado: e, alCambiar }: { estado: Estado; alCambiar: () => Promise<void> }) {
  const [codigo, setCodigo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [mac, setMac] = useState(/Mac/.test(navigator.userAgent));
  const [linea, setLinea] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const { admin, correo } = e.usuario;
  const hacer = async (f: () => Promise<unknown>) => {
    setOcupado(true); setError('');
    try { await f(); await alCambiar(); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  };
  const crear = () => hacer(async () => { setCopiado(false); setCodigo((await api<{ codigo: string }>('/equipo', 'POST')).codigo); });
  const quitar = (c: string) => { if (confirm(`¿Desconectar ${c === correo ? 'tu PC' : `el PC de ${c}`}? Sus vídeos siguen guardados allí.`)) void hacer(async () => { await api(`/equipos/${encodeURIComponent(c)}`, 'DELETE'); setCodigo(''); }); };
  return (
    <>
      <p><a href="#/">← Vídeos</a></p>
      <h1>{admin ? 'Los PC' : 'Mi PC'}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <p>{e.pc.encendido ? <span className="n-on">● Tu PC está encendido y listo.</span> : e.pc.conectado ? `○ Tu PC está apagado o tiene Umbra cerrada (${visto(e.pc.visto)}).` : 'Los vídeos se hacen en tu PC y con tu cuenta de IA. Conéctalo una vez y después podrás pedirlos y revisarlos desde cualquier sitio.'}</p>

      {!admin && !e.pc.encendido && <>
        <div className="n-sistema" role="group" aria-label="Tu ordenador">
          {([[false, 'Windows'], [true, 'Mac']] as const).map(([m, n]) => <button key={n} className={mac === m ? '' : 'secundario'} aria-pressed={mac === m} onClick={() => setMac(m)}>{n}</button>)}
        </div>
        <ol className="n-pasos">
          {mac ? <>
            <li><b>Abre Terminal.</b> Pulsa ⌘ y la barra espaciadora, escribe «Terminal» y pulsa Intro. Necesitas un Mac con chip de Apple (M1 o posterior), macOS 14 y 12 GB libres.</li>
            <li><b>Pega esta línea y pulsa Intro.</b> Instala Umbra y los estilos: descarga unos 3 GB, una sola vez. No pide tu contraseña. Si macOS pregunta si Terminal puede usar el escritorio, acepta.
              <textarea readOnly rows={3} value={LINEA_MAC} aria-label="Línea para instalar Umbra en Mac" onFocus={(x) => x.target.select()} />
              <button className="secundario" onClick={() => navigator.clipboard.writeText(LINEA_MAC).then(() => setLinea(true), () => setError('No se pudo copiar: selecciona la línea y pulsa ⌘+C'))}>{linea ? 'Copiada' : 'Copiar la línea'}</button></li>
            <li><b>Espera a que ponga «Listo».</b> Umbra se abre sola. Otro día, ábrela con «Umbra Studio», en tu escritorio.</li>
          </> : <>
            <li><b>Instala Umbra.</b> <a href="https://github.com/sinisterrasape/umbra-studio" target="_blank" rel="noreferrer">Descárgala de GitHub</a> (botón «Code», «Download ZIP»), descomprímela y abre <code>iniciar.cmd</code>. La primera vez instala lo que falta y tarda unos minutos.</li>
            <li><b>Instala los estilos.</b> En la misma carpeta, abre <code>instalar-estilos.cmd</code>. Descarga unos 900 MB, una sola vez.</li>
          </>}
          <li><b>Conecta tu IA</b> dentro de Umbra, en Ajustes: Claude, Google Antigravity, ChatGPT o Gemini. Si no pagas ninguna, Google Antigravity es la mejor opción gratis.</li>
          <li><b>Crea tu código</b> con el botón de abajo y pégalo en Umbra, en Ajustes, «Web de Umbra».</li>
        </ol>
      </>}
      {!admin && <div className="acciones">
        <button disabled={ocupado} className={e.pc.conectado ? 'secundario' : ''} onClick={() => { if (!e.pc.conectado || confirm('El código anterior dejará de valer. ¿Crear otro?')) void crear(); }}>{e.pc.conectado ? 'Crear otro código' : 'Crear mi código'}</button>
        {e.pc.conectado && <button className="borrar" disabled={ocupado} onClick={() => quitar(correo)}>Desconectar mi PC</button>}
      </div>}
      {codigo && <section className="panel n-codigo">
        <p><b>Tu código.</b> Funciona como una contraseña: no lo compartas. No se volverá a mostrar.</p>
        <textarea readOnly rows={4} value={codigo} aria-label="Código de conexión" onFocus={(x) => x.target.select()} />
        <button onClick={() => navigator.clipboard.writeText(codigo).then(() => setCopiado(true), () => setError('No se pudo copiar: selecciona el código y pulsa Ctrl+C'))}>{copiado ? 'Copiado' : 'Copiar'}</button>
      </section>}

      {admin && <section>
        <h2>PC de tus conocidos</h2>
        {!e.equipos.length && <p>Nadie ha conectado su PC todavía. Cada persona lo hace desde «Conectar mi PC», arriba a la derecha.</p>}
        <ul className="n-lista">
          {e.equipos.map((x) => <li key={x.correo}>
            <div className="n-info"><span>{x.nombre ?? x.correo}</span>{x.nombre && <span className="suave">{x.correo}</span>}</div>
            <div className="n-marcha"><span className={x.encendido ? 'n-on' : 'suave'}>{x.encendido ? '● encendido' : `○ apagado, ${visto(x.visto)}`}</span></div>
            <div className="n-acciones"><button className="borrar" disabled={ocupado} onClick={() => quitar(x.correo)}>Desconectar</button></div>
          </li>)}
        </ul>
        <p className="suave">Para quitarle la entrada a alguien, ve a <a href="#/usuarios">Usuarios</a>.</p>
      </section>}
    </>
  );
}
