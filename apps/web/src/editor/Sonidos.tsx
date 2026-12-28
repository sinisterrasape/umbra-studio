import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { muestraSonido, subirSonido } from '../lugar';
import { Deslizador } from './PanelSub';
import { duracionDe, clipsDe, efectosDe, musicaDe, nombreSonido, nuevoId, reloj, type Base, type Montaje, type Pieza, type Sonido } from './modelo';
import type { Uso } from './usarEdicion';

// El catálogo viene con los grupos en inglés: estas palabras los traducen y hacen que el buscador encuentre en español.
const GRUPOS: Record<string, string> = {
  impact: 'Golpes', 'musical-stinger': 'Remates musicales', 'ui-feedback': 'Interfaz, avisos', 'ui-transition': 'Interfaz, transiciones', 'digital-game': 'Videojuego', 'keys-locks-door': 'Llaves y cerraduras', 'paper-stationery': 'Papel y lápiz', 'paper-book': 'Libro, páginas', money: 'Dinero', 'money-foley': 'Dinero, monedas',
  'general-misc': 'Varios', footstep: 'Pasos', footsteps: 'Pasos', 'footsteps-grass': 'Pasos en hierba', 'kitchen-foley': 'Cocina', 'plastic-foley': 'Plástico', 'slime-squish': 'Viscoso', 'water-splash': 'Agua, salpicar', 'water-ambience': 'Agua, ambiente', whoosh: 'Barridos de aire', 'air-movement': 'Aire', 'cloth-leather': 'Tela y cuero', 'cloth-foley': 'Tela', 'door-wood': 'Puerta de madera', 'door-foley': 'Puerta',
  'animal-dog': 'Perro', 'animal-cat': 'Gato', 'metal-foley': 'Metal', 'metal-prop': 'Metal', 'wood-foley': 'Madera', 'glass-foley': 'Cristal', 'stone-foley': 'Piedra', 'blade-action': 'Espada, cuchillo', 'weather-rain': 'Lluvia', 'weather-storm': 'Tormenta', 'weather-thunder': 'Trueno', 'foliage-foley': 'Hojas', 'drinking-foley': 'Beber', 'horse-hoof-foley': 'Caballo', 'nature-stream': 'Río, arroyo', 'nature-ambience': 'Naturaleza', 'nature-birds': 'Pájaros',
  'camera-foley': 'Cámara de fotos', 'phone-foley': 'Teléfono', 'bubble-pop': 'Burbujas, pop', 'vehicle-door': 'Coche, puerta', 'vehicle-engine': 'Coche, motor', 'vehicle-passby': 'Coche que pasa', 'traffic-ambience': 'Tráfico', 'crowd-applause': 'Aplausos', 'crowd-shouting': 'Gritos de gente', 'comedy-boing': 'Cómico, muelle', 'comedy-squeak': 'Cómico, chirrido', 'comedy-percussion': 'Cómico, batería', 'comedy-laughter': 'Risas', 'comedy-horn': 'Cómico, bocina', 'comedy-whistle': 'Cómico, silbido', 'record-scratch': 'Disco rayado', fire: 'Fuego', erase: 'Borrar', 'switch-foley': 'Interruptor', 'machine-ambience': 'Máquinas', 'construction-ambience': 'Obras', ambience: 'Ambiente', 'general-ambience': 'Ambiente',
  comedy: 'Comedia', epic: 'Épica', suspense: 'Suspense', warm: 'Cálida', '8bit': '8 bits', electronic: 'Electrónica', 'ancient-inspired': 'Antigua', upbeat: 'Alegre', cartoon: 'Dibujos animados', sad: 'Triste', awkward: 'Incómoda', caper: 'Traviesa', meme: 'Meme', 'retro-game': 'Videojuego antiguo', jazz: 'Jazz', eerie: 'Inquietante', 'laid-back': 'Tranquila', ragtime: 'Ragtime',
};
const grupoDe = (s: Sonido) => GRUPOS[s.grupo] ?? s.grupo;
const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Los sonidos que se pueden usar: el catálogo y los que sube la persona. */
export function usarSonidos(ruta: string) {
  const [lista, setLista] = useState<Sonido[]>([]), cargar = async () => { try { setLista(await api<Sonido[]>(`${ruta}/sonidos`)); } catch { /* sin catálogo: se ven los nombres de archivo */ } };
  useEffect(() => { void cargar(); }, [ruta]);
  return { lista, cargar };
}
const porciento = (v: number) => `${Math.round(v * 100)} %`;

/** Buscador con escucha previa y subida de archivos propios. */
export function Buscador({ u, tipo, lista, recargar, elegir, cerrar }: { u: Uso; tipo: Sonido['tipo']; lista: Sonido[]; recargar: () => Promise<void>; elegir: (id: string) => void; cerrar: () => void }) {
  const [busca, setBusca] = useState(''), [grupo, setGrupo] = useState(''), [oye, setOye] = useState(''), [sube, setSube] = useState(false), audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);
  const suyos = useMemo(() => lista.filter((x) => x.tipo === tipo || x.id.startsWith('propio:')), [lista, tipo]), grupos = useMemo(() => [...new Set(suyos.map(grupoDe))].sort((a, b) => a.localeCompare(b, 'es')), [suyos]);
  const palabras = llano(busca).split(/\s+/).filter(Boolean), salen = suyos.filter((x) => (!grupo || grupoDe(x) === grupo) && palabras.every((p) => llano(`${x.titulo} ${grupoDe(x)} ${x.grupo}`).includes(p)));
  const oir = (id: string) => {
    audio.current?.pause(); if (oye === id) return setOye('');
    const a = (audio.current = new Audio()); a.volume = 0.7; a.onended = () => setOye(''); setOye(id);
    void muestraSonido(u.d!.id, id).then((url) => { if (audio.current !== a) return; a.src = url; return a.play(); }).catch(() => { if (audio.current === a) setOye(''); });
  };
  const subir = async (f?: File) => {
    if (!f) return; setSube(true); u.setError('');
    try { const r = await subirSonido(u.d!.id, f); await recargar(); elegir(r.id); } catch (e) { u.setError((e as Error).message); }
    setSube(false);
  };
  return (
    <>
      <h3>{tipo === 'musica' ? 'Elegir música' : 'Elegir efecto'}</h3>
      <input type="search" autoFocus={!matchMedia('(pointer: coarse)').matches} aria-label="Buscar" placeholder={tipo === 'musica' ? 'Alegre, suspense…' : 'Golpe, puerta, papel…'} value={busca} onChange={(e) => setBusca(e.target.value)} />
      <select aria-label="Grupo" value={grupo} onChange={(e) => setGrupo(e.target.value)}><option value="">Todos los grupos</option>{grupos.map((g) => <option key={g}>{g}</option>)}</select>
      <ul className="ed-sonidos">
        {salen.slice(0, 80).map((x) => (
          <li key={x.id}><button className="secundario" aria-label={oye === x.id ? 'Parar' : `Escuchar ${x.titulo}`} onClick={() => oir(x.id)}>{oye === x.id ? '❚❚' : '▶'}</button>
            <button className="ed-elige" onClick={() => elegir(x.id)}>{x.titulo}<small className="suave">{grupoDe(x)}{x.dura ? ` · ${reloj(x.dura)}` : ''}</small></button></li>
        ))}
        {!salen.length && <li className="suave">No hay ninguno con ese nombre.</li>}
        {salen.length > 80 && <li className="suave">Hay {salen.length - 80} más: escribe algo para encontrarlos.</li>}
      </ul>
      <label className="boton secundario ed-subir">{sube ? 'Subiendo…' : 'Subir un archivo'}<input type="file" hidden disabled={sube} accept=".mp3,.wav,.ogg,.m4a,.aac,.flac" onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <button className="secundario" onClick={cerrar}>Cancelar</button>
    </>
  );
}

export const ponerMusica = (m: Montaje, b: Base, n: number, x: Partial<{ ini: number; fin: number | null; id: string; vol: number }>): Montaje => ({ ...m, musica: musicaDe(m, b).map((q, i): Pieza => (i !== n ? q : [x.ini ?? q[0], x.fin !== undefined ? x.fin : q[1], x.id ?? q[2], x.vol ?? q[3]])) });
export const quitarMusica = (m: Montaje, b: Base, n: number): Montaje => ({ ...m, musica: musicaDe(m, b).filter((_, i) => i !== n) });
/** Entra en «t» (segundos del vídeo montado), corta la que sonaba y dura hasta la siguiente. */
export function nuevaMusica(m: Montaje, b: Base, t: number, id: string): { m: Montaje; n: number } {
  const dur = duracionDe(clipsDe(m, b)), v = musicaDe(m, b), ini = Math.max(0, Math.min(t, dur - 1)), sig = v.filter((q) => q[0] > ini + 0.3).sort((p, q) => p[0] - q[0])[0];
  const nueva: Pieza = [ini, sig ? sig[0] : null, id, 1], r = [...v.flatMap((q): Pieza[] => (q[0] <= ini + 0.3 && (q[1] ?? dur) > ini ? (ini - q[0] < 0.3 ? [] : [[q[0], ini, q[2], q[3]]]) : [q])), nueva].sort((p, q) => p[0] - q[0]);
  return { m: { ...m, musica: r }, n: r.indexOf(nueva) };
}
export function ponerEfecto(m: Montaje, id: string, x: { t?: number; vol?: number; quitar?: boolean }): Montaje {
  const e = m.efectos ?? {}, suyo = e.nuevos?.some((n) => n.id === id);
  if (suyo) { const { quitar, ...resto } = x; return { ...m, efectos: { ...e, nuevos: quitar ? e.nuevos!.filter((n) => n.id !== id) : e.nuevos!.map((n) => (n.id === id ? { ...n, ...resto } : n)) } }; }
  return { ...m, efectos: { ...e, cambios: { ...e.cambios, [id]: { ...e.cambios?.[id], ...x } } } };
}
export function nuevoEfecto(m: Montaje, t: number, sonido: string): { m: Montaje; id: string } { const id = nuevoId(); return { m: { ...m, efectos: { ...m.efectos, nuevos: [...(m.efectos?.nuevos ?? []), { id, t, sonido, vol: 0.4 }] } }, id }; }

export function PanelMusica({ u, b, m, n, lista, cambiarla, alQuitar }: { u: Uso; b: Base; m: Montaje; n: number; lista: Sonido[]; cambiarla: () => void; alQuitar: () => void }) {
  const x = musicaDe(m, b)[n], dur = duracionDe(clipsDe(m, b));
  if (!x) return null;
  return (
    <>
      <h3>Música <small className="suave">{reloj(x[0])} – {reloj(x[1] ?? dur)}</small></h3>
      <p>♪ {nombreSonido(x[2], lista)}</p>
      <Deslizador nombre="Volumen" valor={Math.round(x[3] * 100)} min={0} max={200} paso={5} texto={x[3] ? porciento(x[3]) : 'En silencio'} alCambiar={(v) => u.cambiar((q) => ponerMusica(q, b, n, { vol: v / 100 }), `mus-${n}`)} />
      <p className="suave ed-nota">Baja sola cuando habla la voz. Arrastra sus bordes para que empiece o termine en otro momento.</p>
      <button className="secundario" onClick={cambiarla}>Cambiar la música</button><button className="borrar" onClick={alQuitar}>Quitar</button>
    </>
  );
}
export function PanelEfecto({ u, b, m, id, lista, alQuitar }: { u: Uso; b: Base; m: Montaje; id: string; lista: Sonido[]; alQuitar: () => void }) {
  const x = efectosDe(m, b).find((e) => e.id === id), audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), [id]);
  if (!x) return null;
  return (
    <>
      <h3>Efecto <small className="suave">{reloj(x.t)}</small></h3>
      <p>{nombreSonido(x.sonido, lista)}</p>
      <Deslizador nombre="Volumen" valor={Math.round(x.vol * 100)} min={0} max={100} paso={1} texto={x.vol ? porciento(x.vol) : 'En silencio'} alCambiar={(v) => u.cambiar((q) => ponerEfecto(q, id, { vol: v / 100 }), `ef-${id}`)} />
      <p className="suave ed-nota">Arrástralo en su pista para que suene en otro momento.</p>
      <button className="secundario" onClick={() => { audio.current?.pause(); audio.current = new Audio(`${u.ruta}/sonido?id=${encodeURIComponent(x.sonido)}`); void audio.current.play().catch(() => {}); }}>▶ Escuchar</button><button className="borrar" onClick={alQuitar}>Quitar</button>
    </>
  );
}
export function PanelVoz({ u, b, m, n }: { u: Uso; b: Base; m: Montaje; n: number }) {
  const l = b.lineas[n], [dice, setDice] = useState(l?.texto ?? ''); useEffect(() => setDice(l?.texto ?? ''), [n, l?.texto]);
  if (!l) return null;
  const general = m.voz?.vol ?? 1, suyo = m.voz?.lineas?.[n], vol = suyo ?? general;
  const poner = (v?: number) => u.cambiar((q) => { const { [n]: _, ...otras } = q.voz?.lineas ?? {}; return { ...q, voz: { vol: q.voz?.vol ?? 1, lineas: v === undefined ? otras : { ...otras, [n]: v } } }; }, `voz-${n}`);
  return (
    <>
      <h3>{b.externo ? 'Sonido del vídeo' : 'Voz'} <small className="suave">{reloj(l.inicio)} – {reloj(l.fin)}</small></h3>
      <Deslizador nombre="Volumen de esta frase" valor={Math.round(vol * 100)} min={0} max={200} paso={5} texto={vol ? porciento(vol) : 'En silencio'} alCambiar={(v) => poner(v / 100)} />
      {suyo !== undefined && <button className="enlace" onClick={() => poner()}>Como el resto {b.externo ? 'del vídeo' : 'de la voz'}</button>}
      {b.externo ? <><p>«{l.texto}»</p><p className="suave ed-nota">En este estilo la voz y su música van juntas: el volumen cambia las dos. Para cambiar lo que dice, pídelo a la IA desde la página del vídeo.</p></> : <>
      <h3>Lo que dice</h3>
      <textarea rows={4} aria-label="Lo que dice la voz" value={dice} onChange={(e) => setDice(e.target.value)} />
      <p className="suave ed-nota">Se vuelve a grabar la voz y se rehace la prueba entera, porque los tiempos cambian. Tus otros cambios se conservan. No gasta IA.</p>
      <button disabled={u.ocupado || !dice.trim() || dice.trim() === l.texto.trim()} onClick={async () => { await u.guardar(); await u.pedir('decir', { formato: b.formato, linea: n, texto: dice }); }}>Decir esto</button></>}
    </>
  );
}
export function VolumenVoz({ u, b, m }: { u: Uso; b: Base; m: Montaje }) {
  const v = m.voz?.vol ?? 1;
  return <Deslizador nombre={b.externo ? 'Volumen del sonido del vídeo' : 'Volumen de la voz'} valor={Math.round(v * 100)} min={0} max={200} paso={5} texto={v ? porciento(v) : 'En silencio'} alCambiar={(x) => u.cambiar((q) => ({ ...q, voz: { lineas: q.voz?.lineas, vol: x / 100 } }), 'voz')} />;
}
