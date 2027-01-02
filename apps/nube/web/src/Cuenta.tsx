import { useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { api, useSondeo, type Cuenta as Datos, type Estado, type Persona } from './api';
import { Avatar, COLORES } from './Avatar';
import { hayOrdenador } from './Conectar';
import { Compas } from '../../../web/src/componentes/Logo';
import { Dialogo } from '../../../web/src/componentes/Dialogo';
import { CifrasGente, VideosDe } from '../../../web/src/componentes/Gente';
import { ElegirModo } from '../../../web/src/componentes/ElegirModo';
import { sinAvisos } from './lugar';
import { TuUmbra, VersionDe } from './Umbra';

const dia = (f: string) => new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
const hora = (f: string) => new Date(f).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const SALIR = '/cdn-cgi/access/logout';
/** Antes de salir, este aparato deja de recibir los avisos de esta cuenta. */
const salir = (e: MouseEvent) => { e.preventDefault(); void Promise.race([sinAvisos(), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => {}).then(() => { location.href = SALIR; }); };

function useHacer(despues: () => Promise<unknown>) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const hacer = async (f: () => Promise<unknown>) => {
    setOcupado(true); setError('');
    let bien = true;
    try { await f(); await despues(); } catch (x) { setError((x as Error).message); bien = false; }
    setOcupado(false);
    return bien;
  };
  return { ocupado, error, hacer };
}

/** Lo que ve quien ha entrado con su correo pero todavía no tiene acceso. */
export function Puerta({ cuenta: c, alCambiar }: { cuenta: Datos; alCambiar: () => Promise<void> }) {
  const [nombre, setNombre] = useState('');
  const [mensaje, setMensaje] = useState('');
  const { ocupado, error, hacer } = useHacer(alCambiar);
  const pedir = (e: FormEvent) => { e.preventDefault(); void hacer(() => api('/cuenta/solicitar', 'POST', { nombre, mensaje })); };
  return (
    <section className="acc-hoja n-puerta">
      <Compas className="logo-simbolo" />
      {c.estado === 'nuevo' && <>
        <h1>Pide acceso</h1>
        <p>Umbra es privada. Di quién eres y el administrador decidirá si puedes entrar.</p>
        <form onSubmit={pedir}>
          <label htmlFor="nombre">Tu nombre</label>
          <input id="nombre" required minLength={2} maxLength={20} autoComplete="nickname" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <label htmlFor="mensaje">Mensaje (opcional)</label>
          <textarea id="mensaje" rows={3} maxLength={200} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Ej.: soy Laura, amiga de Marcos." />
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={ocupado}>Pedir acceso</button>
        </form>
      </>}
      {c.estado === 'pendiente' && <>
        <h1>Esperando respuesta</h1>
        <p>{hayOrdenador() ? 'Puedes cerrar esta página. Cuando te acepten, abre Umbra y pulsa «Entrar con mi correo».' : 'Puedes cerrar esta página y volver más tarde.'}</p>
        <ol className="acc-pasos">
          <li className="ya"><i aria-hidden="true">✓</i><span><b>Correo comprobado</b><br />{c.correo}</span></li>
          <li className="ahora"><i aria-hidden="true">●</i><span><b>El administrador tiene que aceptarte</b><br />Ya ha recibido tu solicitud.</span></li>
          <li><i aria-hidden="true">○</i><span><b>{hayOrdenador() ? 'Conectas tu ordenador' : 'Entras en Umbra'}</b><br />Esta pantalla cambia sola.</span></li>
        </ol>
      </>}
      {c.estado === 'bloqueado' && <><h1>Sin acceso</h1><p>Esta cuenta no tiene acceso a Umbra Studio. Si crees que es un error, habla con el administrador.</p></>}
      <p className="suave n-puerta-pie">Has entrado como {c.correo}. <a href={SALIR} onClick={salir}>Usar otro correo</a></p>
    </section>
  );
}

export function Cuenta({ cuenta: c, estado: e, alCambiar }: { cuenta: Datos; estado: Estado; alCambiar: () => Promise<void> }) {
  const [nombre, setNombre] = useState(c.nombre ?? '');
  const [color, setColor] = useState(c.color ?? 'cian');
  const [guardado, setGuardado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [confirmar, setConfirmar] = useState('');
  const perfil = useHacer(alCambiar), borrado = useHacer(alCambiar);
  const cambiado = nombre.trim() !== (c.nombre ?? '') || color !== c.color;
  const guardar = async (x: FormEvent) => { x.preventDefault(); setGuardado(await perfil.hacer(() => api('/cuenta', 'PUT', { nombre, color }))); };
  const clave = c.nombre ?? c.correo;
  return (
    <>
      <div className="n-perfil"><Avatar correo={c.correo} color={color} lado={88} /><div><h1>{c.nombre ?? 'Tu cuenta'}</h1><p className="suave">{c.correo}</p>{c.admin && <p className="n-on">Administrador</p>}</div></div>

      <nav className="n-menu" aria-label="Ajustes">
        <a href="#/pc">{c.admin ? 'Los PC' : 'Mi PC'}</a>
        <a href="#/app">App y avisos</a>
        <a href="#/dora">Limpieza</a>
      </nav>

      <TuUmbra umbra={e.pc.umbra} alCambiar={alCambiar} />

      <h2>Apariencia</h2>
      <ElegirModo />

      <h2>Perfil</h2>
      <form className="n-formulario" onSubmit={guardar}>
        <label htmlFor="nombre">Nombre de usuario</label>
        <input id="nombre" required minLength={2} maxLength={20} autoComplete="nickname" value={nombre} onChange={(x) => { setNombre(x.target.value); setGuardado(false); }} />
        <fieldset className="n-opciones"><legend>Color</legend><div className="n-colores">
          {Object.entries(COLORES).map(([id, valor]) => <button type="button" key={id} aria-label={id} aria-pressed={color === id} style={{ background: valor }} onClick={() => { setColor(id); setGuardado(false); }} />)}
        </div></fieldset>
        {perfil.error && <p className="error" role="alert">{perfil.error}</p>}
        <button disabled={perfil.ocupado || !cambiado}>{guardado && !cambiado ? 'Guardado' : 'Guardar'}</button>
      </form>

      <h2>Tus datos</h2>
      <dl className="n-datos">
        <div><dt>Correo</dt><dd>{c.correo}</dd></div>
        <div><dt>Vídeos pedidos</dt><dd>{c.pedidos}</dd></div>
        <div><dt>Vídeos terminados</dt><dd>{c.terminados}</dd></div>
        <div><dt>Estilo que más usas</dt><dd>{c.estilo ?? 'Ninguno todavía'}</dd></div>
        <div><dt>Tu ordenador</dt><dd>{e.pc.encendido ? <span className="n-on">Encendido</span> : e.pc.conectado ? `Apagado${e.pc.visto ? `, visto el ${hora(e.pc.visto)}` : ''}` : <a href="#/pc">Sin conectar</a>}</dd></div>
        <div><dt>Con acceso desde</dt><dd>{c.desde && dia(c.desde)}</dd></div>
        <div><dt>Última entrada</dt><dd>{c.visto ? hora(c.visto) : 'Ahora'}</dd></div>
      </dl>

      <div className="acciones"><a className="boton secundario" href={SALIR} onClick={salir}>Cerrar sesión</a></div>

      {!c.admin && <section className="n-peligro">
        <h2>Eliminar cuenta</h2>
        <p>Se borran de la web tu cuenta, tu historial y las copias de tus vídeos. Los que están en tu ordenador no se tocan. Para volver tendrás que pedir acceso otra vez.</p>
        {!borrando ? <button className="borrar" onClick={() => setBorrando(true)}>Eliminar mi cuenta</button> : <form className="n-formulario" onSubmit={(x) => { x.preventDefault(); void borrado.hacer(() => api('/cuenta', 'DELETE')).then((ok) => { if (ok) location.hash = '#/'; }); }}>
          <label htmlFor="confirmar">Escribe «{clave}» para confirmar. No se puede deshacer.</label>
          <input id="confirmar" autoComplete="off" autoCapitalize="none" value={confirmar} onChange={(x) => setConfirmar(x.target.value)} />
          {borrado.error && <p className="error" role="alert">{borrado.error}</p>}
          <div className="acciones"><button className="peligro" disabled={borrado.ocupado || confirmar.trim() !== clave}>Eliminar para siempre</button><button type="button" className="secundario" onClick={() => { setBorrando(false); setConfirmar(''); }}>Cancelar</button></div>
        </form>}
      </section>}
    </>
  );
}

/** Solo para el dueño: quién puede entrar. */
export function Usuarios({ alCambiar, abrir }: { alCambiar: () => Promise<void>; /** Viene del panel del PC: a quién se quiere bloquear. */ abrir?: string }) {
  const { dato, error, pedir } = useSondeo<Persona[]>('/usuarios', 10_000);
  const { ocupado, error: fallo, hacer } = useHacer(() => Promise.all([pedir(), alCambiar()]));
  const [d, setD] = useState<{ que: 'bloquear' | 'eliminar'; correo: string } | null>(abrir ? { que: 'bloquear', correo: abrir } : null);
  const cerrar = () => { setD(null); if (abrir) history.replaceState(null, '', '#/usuarios'); };
  const poner = (p: Persona, estado: string) => hacer(() => api(`/usuarios/${encodeURIComponent(p.correo)}`, 'PUT', { estado }));
  const quien = (p: Persona) => p.nombre ?? p.correo;
  const de = (estado: Persona['estado']) => dato?.filter((p) => p.estado === estado) ?? [];
  const q = d && dato?.find((p) => p.correo === d.correo && (d.que === 'eliminar') === (p.estado === 'bloqueado'));
  const seguro = async () => { if (await (d!.que === 'bloquear' ? poner(q!, 'bloqueado') : hacer(() => api(`/usuarios/${encodeURIComponent(q!.correo)}`, 'DELETE')))) cerrar(); };
  const lista = (titulo: string, l: Persona[], datos: (p: Persona) => ReactNode, botones: (p: Persona) => ReactNode, nota?: string) => l.length > 0 && <section>
    <h2>{titulo} <small className="suave">{l.length}</small></h2>
    {nota && <p className="suave">{nota}</p>}
    <ul className="n-lista n-usuarios">{l.map((p) => <li key={p.correo}>
      <Avatar correo={p.correo} color={p.color} />
      <div className="n-info"><span className="n-nombre">{quien(p)}</span>{p.nombre && <span className="suave">{p.correo}</span>}{datos(p)}</div>
      <div className="n-acciones">{botones(p)}</div>
    </li>)}</ul>
  </section>;
  return (
    <>
      <h1>Personas</h1>
      {(error || fallo) && !q && <p className="error" role="alert">{fallo || error}</p>}
      {!dato && !error && <p className="suave">Cargando…</p>}
      {dato && !dato.length && <p>Todavía no hay nadie más. Comparte el enlace <b className="n-direccion">{location.host}</b> y aquí aparecerán las solicitudes.</p>}
      {!!dato?.length && <CifrasGente gente={dato} />}
      {lista('Quieren entrar', de('pendiente'), (p) => <>{p.mensaje && <span>«{p.mensaje}»</span>}<span className="suave">Lo pidió el {hora(p.creado)}</span></>,
        (p) => <><button disabled={ocupado} onClick={() => void poner(p, 'activo')}>Aceptar</button><button className="borrar" disabled={ocupado} onClick={() => void poner(p, 'bloqueado')}>Rechazar</button></>)}
      {lista('Con acceso', de('activo'), (p) => <>
        <VideosDe de={p} />
        <span className={p.encendido ? 'n-on' : 'suave'}>{p.encendido ? '● PC encendido' : p.pc ? `○ PC apagado, visto el ${hora(p.pc)}` : '○ Todavía no ha conectado su PC'}</span>
        {p.umbra && <span><VersionDe umbra={p.umbra} /></span>}
      </>, (p) => <button className="borrar" disabled={ocupado} onClick={() => setD({ que: 'bloquear', correo: p.correo })}>Bloquear</button>)}
      {lista('Bloqueadas', de('bloqueado'), (p) => <><VideosDe de={p} />{(p.pc ?? p.visto) && <span className="suave">Última vez: {hora((p.pc ?? p.visto)!)}</span>}</>,
        (p) => <><button className="secundario" disabled={ocupado} onClick={() => void poner(p, 'activo')}>Devolver acceso</button><button className="borrar" disabled={ocupado} onClick={() => setD({ que: 'eliminar', correo: p.correo })}>Eliminar</button></>,
        'No pueden usar Umbra ni volver a pedir acceso con ese correo.')}
      {q && <Dialogo titulo={`¿${d!.que === 'bloquear' ? 'Bloquear' : 'Eliminar'} a ${quien(q)}?`} peligro ocupado={ocupado} onCerrar={cerrar}>
        {d!.que === 'bloquear' ? <>
          <p>Umbra se cerrará en su ordenador en unos segundos. Si no tiene internet, en 3 días como máximo.</p>
          {!!q.cuentas?.marcha && <p className="aviso">Tiene {q.cuentas.marcha === 1 ? 'un vídeo en marcha: se parará y quedará a medias' : `${q.cuentas.marcha} vídeos en marcha: se pararán y quedarán a medias`}.</p>}
          <p className="suave">Los vídeos de su ordenador no se borran. Puedes devolverle el acceso cuando quieras.</p>
        </> : <p>Se borran su cuenta, sus cifras y las copias de sus vídeos en la web, y no se puede deshacer. Los vídeos de su ordenador no se tocan. Podrá volver a pedir acceso con ese correo: para impedirlo, déjala bloqueada.</p>}
        {fallo && <p className="error" role="alert">{fallo}</p>}
        <div className="acciones">
          <button className="secundario" disabled={ocupado} onClick={cerrar} autoFocus>Cancelar</button>
          <button className="peligro" disabled={ocupado} onClick={() => void seguro()}>{d!.que === 'bloquear' ? 'Bloquear' : 'Eliminar para siempre'}</button>
        </div>
      </Dialogo>}
    </>
  );
}
