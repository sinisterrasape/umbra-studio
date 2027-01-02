// Plantillas para Google Flow: se descargan con su petición, y lo que devuelve Flow se sube aquí y se recorta solo.
import { useMemo, useRef, useState } from 'react';
import { FONDOS, fondoPara, laminaDe, LAMINAS, peticion, poseDe, type Fondo } from '../../../server/src/casting/laminas';
import type { Ficha } from '../../../server/src/casting/rasgos';
import { enPng, plantilla } from './maniqui';
import { urlPose, type Personaje } from './Retrato';

export interface Recorte { puestas: number; faltan: string[]; limpio: boolean }
// Al guardar un personaje nuevo se abre su página: lo que se estaba mirando sigue igual.
const ultimo = { abierta: false, lamina: 'angulos', nuevo: false, aviso: '', de: '' };
export const avisarRecorte = (de: string, { puestas, faltan, limpio }: Recorte) => Object.assign(ultimo, { de, aviso: [
  puestas === 1 ? 'Lista: 1 pose recortada.' : `Listas: ${puestas} poses recortadas.`, faltan.length ? `No se ven: ${faltan.join(', ')}. Púlsalas para repetirlas.` : '',
  limpio ? '' : 'El fondo no era del color de la plantilla y los huecos entre brazos y cuerpo pueden haberse quedado sin limpiar: míralos.',
].filter(Boolean).join(' ') });
export const olvidarPlantillas = () => Object.assign(ultimo, { lamina: 'angulos', nuevo: false, aviso: '' });

export function Plantillas({ f, p, parado, subir, quitar }: { f: Ficha; p: Personaje | null; parado: boolean; subir: (lamina: string, casilla: string | undefined, a: File) => void; quitar: (pose: string) => void }) {
  const [cual, setCual] = useState(ultimo.lamina), [casilla, setCasilla] = useState<string>(), [nuevo, setNuevo] = useState(ultimo.nuevo), [elegido, setElegido] = useState<Fondo | ''>(''), [dicho, setDicho] = useState('');
  const input = useRef<HTMLInputElement>(null), texto = useRef<HTMLTextAreaElement>(null);
  const auto = fondoPara(f.colores), fondo = elegido || auto, color = FONDOS.find(([x]) => x === fondo)![2];
  const entera = laminaDe(cual), l = useMemo(() => laminaDe(cual, casilla), [cual, casilla]), pide = peticion(l, f, { nuevo, fondo });
  const dibujo = useMemo(() => plantilla(l, color, true).replace(/ width="\d+" height="\d+"/, ''), [l, color]);
  const tiene = (lam: string, c: string) => p?.poses.find((x) => x.id === poseDe(lam, c)), inventa = nuevo && cual === 'angulos', hay = entera.casillas.filter(([c]) => tiene(cual, c)).length;
  const ir = (x: string) => { ultimo.lamina = x; ultimo.aviso = ''; setCual(x); setCasilla(undefined); setDicho(''); };
  const repetir = (c?: string) => { ultimo.aviso = ''; setCasilla(c); setDicho(''); };
  const descargar = async () => {
    try {
      const url = URL.createObjectURL(await enPng(plantilla(l, color))), a = document.createElement('a');
      a.href = url; a.download = `plantilla-${l.id}${casilla ? `-${casilla}` : ''}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); setDicho('Plantilla descargada');
    } catch { setDicho('No se pudo preparar la plantilla. Vuelve a intentarlo.'); }
  };
  const copiar = () => navigator.clipboard.writeText(pide).then(() => setDicho('Prompt copiado'), () => { texto.current?.select(); setDicho('No se pudo copiar solo: ya está seleccionado, cópialo con Ctrl + C'); });
  return (
    <details className="c-plantillas" open={ultimo.abierta || undefined} onToggle={(e) => { ultimo.abierta = e.currentTarget.open; }}>
      <summary>Plantillas para crearlo en Google Flow</summary>
      <p className="suave">Flow copia las posturas del maniquí con tu personaje. Después subes aquí lo que te dé y Umbra recorta cada pose. Empieza por «Ángulos»: con esa ya funciona, y las demás lo mejoran.</p>
      <div className="segmentos" role="group" aria-label="Qué tienes">{([[false, 'Ya tengo una imagen'], [true, 'Aún no la tengo']] as const).map(([v, n]) => <button type="button" key={n} aria-pressed={nuevo === v} onClick={() => { ultimo.nuevo = v; setNuevo(v); setDicho(''); }}>{n}</button>)}</div>
      <div className="c-opciones c-laminas" role="group" aria-label="Plantillas">{LAMINAS.map((x) => { const n = x.casillas.filter(([c]) => tiene(x.id, c)).length; return <button type="button" key={x.id} aria-pressed={cual === x.id} onClick={() => ir(x.id)}>{x.nombre} <small>{n}/{x.casillas.length}</small></button>; })}</div>
      <p>{casilla ? <>Vas a repetir solo <b>{l.casillas[0][1]}</b>. <button type="button" className="enlace" onClick={() => repetir()}>Volver a la plantilla entera</button></> : entera.para}</p>
      <div className="c-plantilla" role="img" aria-label={`Plantilla: ${l.casillas.map(([, n]) => n).join(', ')}`} dangerouslySetInnerHTML={{ __html: dibujo }} />
      <label>Color del fondo<select value={elegido} onChange={(e) => setElegido(e.target.value as Fondo | '')}><option value="">El mejor para sus colores ({FONDOS.find(([x]) => x === auto)![1].toLowerCase()})</option>{FONDOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <p className="suave">Umbra lo borra al recortar. Elige uno que tu personaje no lleve.</p>
      <ol className="c-pasos">
        <li><b>Descarga la plantilla.</b> Va sin los nombres, para que Flow no los copie.<div className="acciones"><button type="button" onClick={() => void descargar()}>Descargar plantilla</button></div></li>
        <li><b>Copia el prompt.</b>{inventa && ' Sale de la ficha de abajo: rellénala antes.'}
          <textarea ref={texto} readOnly rows={7} value={pide} aria-label="Prompt para Google Flow" /><div className="acciones"><button type="button" onClick={() => void copiar()}>Copiar prompt</button></div></li>
        <li><b>En Flow, crea una imagen 16:9.</b> {inventa ? 'Adjunta la plantilla' : nuevo ? 'Adjunta primero la lámina de «Ángulos» que te dio Flow y después la plantilla' : 'Adjunta primero tu personaje y después la plantilla'}, y pega el prompt. Si no sale bien a la primera, repítelo.<div className="acciones"><a className="boton secundario" href="https://labs.google/fx/tools/flow" target="_blank" rel="noreferrer">Abrir Google Flow</a></div></li>
        <li><b>Sube aquí lo que te ha dado.</b><div className="acciones"><button type="button" disabled={parado} onClick={() => input.current?.click()}>{casilla ? `Subir «${l.casillas[0][1]}»` : `Subir la lámina de ${entera.nombre}`}</button></div>
          <input ref={input} type="file" hidden accept=".jpg,.jpeg,.png,.webp" aria-label="Lámina de Flow" onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) { ultimo.aviso = ''; setDicho(''); subir(cual, casilla, a); } }} /></li>
      </ol>
      <p role="status">{dicho || (ultimo.de === p?.id && ultimo.aviso)}</p>
      {hay > 0 && <ul className="c-poses">{entera.casillas.map(([c, n]) => { const x = tiene(cual, c); return (
        <li key={c}><button type="button" aria-pressed={casilla === c} title={`Repetir «${n}»`} onClick={() => repetir(c)}>{x ? <img src={urlPose(p!.id, x)} alt="" loading="lazy" /> : <span className="c-falta">Falta</span>}<span>{n}</span></button>{x && <button type="button" className="borrar" disabled={parado} aria-label={`Quitar ${n}`} onClick={() => quitar(x.id)}>Quitar</button>}</li>); })}</ul>}
      {hay > 0 && !casilla && <p className="suave">Pulsa una pose para repetir solo esa.</p>}
    </details>
  );
}
