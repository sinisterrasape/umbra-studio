// Un error nunca se queda en el texto: qué ha pasado, qué se ha probado ya y qué se puede hacer. «Fallo» vale para
// cualquier pantalla; «FalloFase», para la fase de un vídeo, donde el servidor sabe qué se ha probado (soluciones.ts).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { diagnosticar, esTecnico, huellaDe, reconocer } from '../../../server/src/errores';
import { postJson } from '../api';
import { EN_PC } from '../lugar';
import { sonar } from '../sonido';
import type { DetalleProyecto, Fase, FalloFase as DatosFallo, Idioma, RespuestaVoces } from '../tipos';
import { cargarVoces, CatalogoVoces, urlMuestra } from './CatalogoVoces';
import { Dialogo } from './Dialogo';
import { useReproductor } from './reproductor';

const VA: Record<string, [ruta: string, titulo: string, texto: string]> = {
  ajustes: ['#/ajustes', 'Abrir Ajustes', 'Conecta otra IA o mira qué falta en «Herramientas». Después, vuelve y repítelo.'],
  dora: ['#/dora', 'Ver qué se puede borrar', 'Abre Limpieza. Cuando tengas sitio, vuelve y repítelo.'],
  publisher: ['#/publisher', 'Abrir Publisher', 'Conecta el canal otra vez.'],
  voces: ['#/voces', 'Mirar mis voces', 'Abre Voces para probar o repetir tu voz clonada.'],
};
/** Lo que también se puede hacer desde el celular. */
const AQUI = new Set(['dora', 'voces']);
const veces = (n: number) => (n === 1 ? 'una vez' : `${n} veces`);

function Copiar({ texto }: { texto: string }) {
  const [dicho, setDicho] = useState('');
  return <p><button type="button" className="secundario" onClick={() => void navigator.clipboard.writeText(texto).then(() => setDicho('Copiado'), () => setDicho('No se pudo copiar: selecciona el texto a mano'))}>Copiar el error para pedir ayuda</button> <span role="status" className="suave">{dicho}</span></p>;
}
function Tarjeta({ titulo, explica, probado = [], detalle, copiar, children }: { titulo: string; explica: string; probado?: string[]; detalle?: string; copiar: string; children: ReactNode }) {
  return (
    <section className="fallo" role="alert" aria-label={titulo}>
      <h3>{titulo}</h3>
      <p>{explica}</p>
      {probado.length > 0 && <><h4>Ya se ha probado</h4><ul className="fallo-hechos">{probado.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <h4>{probado.length ? 'Qué más se puede hacer' : 'Qué se puede hacer'}</h4>
      <ul className="fallo-lista">{children}</ul>
      <details><summary>Detalle técnico</summary>{detalle && <pre>{detalle}</pre>}<Copiar texto={copiar} /></details>
    </section>
  );
}
function Opcion({ titulo, texto, gasta, hecha = 0, boton, children }: { titulo: string; texto: string; gasta?: boolean; hecha?: number; boton?: ReactNode; children?: ReactNode }) {
  return (
    <li className={hecha ? 'hecha' : ''}>
      <div><b>{titulo}</b>{gasta && <span className="chapa">Gasta IA</span>}<small className="suave">{hecha ? `Ya se ha probado ${veces(hecha)} y no bastó. ` : ''}{texto}</small></div>
      {boton}
      {children}
    </li>
  );
}
/** Una solución que está en otra pantalla. Desde el celular, algunas solo se pueden hacer en el ordenador. */
const Ir = ({ que, primera }: { que: string; primera: boolean }) => (
  <Opcion titulo={VA[que][1]} texto={EN_PC || AQUI.has(que) ? VA[que][2] : `${VA[que][2]} Hazlo en tu ordenador.`} boton={(EN_PC || AQUI.has(que)) && <a className={`boton ${primera ? '' : 'secundario'}`} href={VA[que][0]}>Abrir</a>} />
);

/** Cuántas veces se ha repetido cada fallo en esta pantalla: al repetir, el aviso desaparece y vuelve si sigue igual. */
const probados = new Map<string, number>();

/**
 * Error de cualquier pantalla. Un aviso corto escrito para la persona se queda como estaba; lo demás se explica y lleva soluciones.
 * «tarea»: era un trabajo que se ha parado, así que siempre lleva soluciones. «repetir»: hace otra vez lo mismo.
 */
export function Fallo({ texto, repetir, tarea = false, ia = false }: { texto: string; repetir?: () => void; tarea?: boolean; /** lo hacía una IA */ ia?: boolean }) {
  if (!texto) return null;
  const conocido = reconocer(texto), tecnico = esTecnico(texto);
  // Umbra cerrada ya tiene su aviso arriba, que se reconecta solo.
  if (conocido?.clase === 'cerrada' || (!conocido && !tecnico && !tarea)) return <p className="error" role="alert">{texto}{repetir && <> <button type="button" className="enlace" onClick={repetir}>Volver a intentarlo</button></>}</p>;
  const d = conocido ?? diagnosticar(texto), clave = `${location.hash}|${huellaDe(texto, null)}`, n = probados.get(clave) ?? 0;
  const enlaces = [...new Set([...d.soluciones, ...(ia ? ['ajustes'] : [])])].filter((q) => VA[q] && !location.hash.startsWith(VA[q][0]));
  const otra = <Opcion key="repetir" titulo="Volver a intentarlo" hecha={n} texto={repetir ? 'Hace otra vez lo mismo.' : tarea ? `Repítelo con el mismo botón de antes${ia ? '. Puedes elegir otra IA' : ''}.` : 'Repite lo que estabas haciendo o recarga la página.'}
    boton={repetir && <button type="button" className={n ? 'secundario' : ''} onClick={() => { probados.set(clave, n + 1); repetir(); }}>Reintentar</button>} />;
  const van = enlaces.map((q, i) => <Ir key={q} que={q} primera={i === 0 && (n > 0 || d.soluciones[0] === q)} />);
  return (
    <Tarjeta titulo={d.titulo} explica={tecnico ? (d.desconocido ? 'Umbra no había visto antes este error. Prueba esto por orden.' : d.explica) : texto} detalle={tecnico ? texto : ''} copiar={texto}>
      {n || VA[d.soluciones[0]] ? [...van, otra] : [otra, ...van]}
    </Tarjeta>
  );
}

/** El error de la fase de un vídeo, con lo que ya se ha probado y lo que queda. */
export function FalloFase({ d, f, idiomas, recargar }: { d: DetalleProyecto; f: Fase & { fallo: DatosFallo }; idiomas: Idioma[]; recargar: () => Promise<unknown> | void }) {
  const x = f.fallo, [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [texto, setTexto] = useState('');
  const hacer = async (que: string, mas: object = {}) => {
    setOcupado(true); setError('');
    try { await postJson(`/api/proyectos/${encodeURIComponent(d.proyecto.id)}/solucion`, { que, ...mas }); await recargar(); }
    catch (e) { setError((e as Error).message); sonar('error'); }
    setOcupado(false);
  };
  const parado = ocupado || d.trabajando;
  return (
    <>
      <Tarjeta titulo={x.titulo} explica={x.explica} probado={x.hechos.map((h) => `${h.texto}${h.veces > 1 ? ` (${veces(h.veces)})` : ''}`)} detalle={x.detalle} copiar={`${x.titulo}\n\n${x.detalle || x.explica}`}>
        {x.soluciones.map((s, i) => {
          const clase = i ? 'secundario' : '';
          if (VA[s.que]) return <Ir key={s.que} que={s.que} primera={!i} />;
          if (s.que === 'voz') return <Opcion key="voz" titulo={x.voz!.doblaje ? `Seguir con otra voz en el doblaje (${x.voz!.idioma.toLowerCase()})` : s.titulo} texto={s.texto}><OtraVoz v={x.voz!} idiomas={idiomas} parado={parado} onElegir={(voz) => void hacer('voz', { voz })} /></Opcion>;
          return <Opcion key={s.que} titulo={s.titulo} texto={s.texto} gasta={s.gasta} hecha={s.hecha} boton={<button type="button" className={clase} disabled={parado} onClick={() => void hacer(s.que, s.que === 'ia' ? { texto } : {})}>{s.que === 'ia' ? 'Pedírselo' : s.que === 'repetir' ? 'Repetir' : 'Reintentar'}</button>}>
            {s.que === 'ia' && <textarea rows={2} value={texto} maxLength={2000} disabled={parado} aria-label="Algo que la IA deba saber" placeholder="Opcional: cuéntale qué quieres o qué has visto" onChange={(e) => setTexto(e.target.value)} />}
          </Opcion>;
        })}
      </Tarjeta>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

/** Tres voces parecidas para escuchar y elegir, y el catálogo entero por si ninguna convence. */
function OtraVoz({ v, idiomas, parado, onElegir }: { v: NonNullable<DatosFallo['voz']>; idiomas: Idioma[]; parado: boolean; onElegir: (id: string) => void }) {
  const r = useReproductor(), [datos, setDatos] = useState<RespuestaVoces | null>(null), [mal, setMal] = useState(''), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const elegir = (id: string) => { r.parar(); setDatos(null); onElegir(id); };
  const abrir = () => { setMal(''); void cargarVoces().then((x) => { if (vivo.current) setDatos({ ...x, voces: x.voces.filter((y) => y.id !== v.id), clones: v.doblaje ? [] : x.clones }); }, (e: Error) => setMal(e.message)); };
  return (
    <div className="fallo-voces">
      {v.otras.map((o) => (
        <div key={o.id} className="fallo-voz">
          <span><b>{o.nombre}</b><small className="suave">{o.genero === 'mujer' ? 'Femenina' : 'Masculina'} · {o.acento}</small></span>
          <button type="button" className="secundario" aria-label={`Escuchar a ${o.nombre}`} onClick={() => void r.escuchar(o.id, urlMuestra(o.id, v.codigo))}>{r.texto(o.id)}</button>
          <button type="button" disabled={parado} aria-label={`Seguir con ${o.nombre}`} onClick={() => elegir(o.id)}>Usar esta</button>
        </div>
      ))}
      <button type="button" className="secundario" onClick={abrir}>Ver todas las voces</button>
      {(r.error || mal) && <p className="error" role="alert">{r.error ? 'Esa voz tampoco responde ahora. Prueba con otra.' : mal}</p>}
      {datos && <Dialogo titulo={`Voces en ${v.idioma.toLowerCase()}`} ancho onCerrar={() => setDatos(null)}>
        <CatalogoVoces datos={datos} idiomas={idiomas} idiomaFijo={v.codigo} onElegir={elegir} />
        <div className="acciones al-pie"><button type="button" className="secundario" onClick={() => setDatos(null)}>Cerrar</button></div>
      </Dialogo>}
    </div>
  );
}
