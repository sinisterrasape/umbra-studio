// Del error de una fase a lo que la persona puede hacer: qué pasó, qué se ha probado ya y qué queda por probar.
// Aquí solo se decide; quien lo hace es motor.ts (solucionar).
import fs from 'node:fs';
import path from 'node:path';
import { diagnosticar, esTecnico, type Que } from '../errores.js';
import { esClon } from '../voces/clones.js';
import { archivoOpciones, CATALOGO, idioma, vozDe, type OpcionesEntrega, type Voz } from './opciones.js';

export interface Hecho { que: Que | 'sola'; texto: string; veces: number }
/** Lo probado con un mismo fallo (fases.intentos). Con otro fallo se empieza de cero. */
export interface Intentos { huella: string; hechos: Hecho[]; voces: string[] }
export interface VozFallida { codigo: string; idioma: string; id: string; nombre: string; /** la del doblaje de otro idioma, no la del narrador */ doblaje: boolean; otras: Voz[] }
export interface Solucion { que: Que; titulo: string; texto: string; gasta?: boolean; hecha: number }
export interface Fallo { clase: string; titulo: string; explica: string; detalle: string; hechos: Hecho[]; soluciones: Solucion[]; voz: VozFallida | null }

export const leerIntentos = (json: string | null | undefined): Intentos | null => { try { return json ? JSON.parse(json) as Intentos : null; } catch { return null; } };
export function anotar(i: Intentos, que: Hecho['que'], texto: string, n = 1): Intentos {
  const ya = i.hechos.find((h) => h.que === que && h.texto === texto);
  return { ...i, hechos: ya ? i.hechos.map((h) => (h === ya ? { ...h, veces: h.veces + n } : h)) : [...i.hechos, { que, texto, veces: n }] };
}

const vozEscrita = (trabajo: string, codigo: string): string | null => {
  try { const v = JSON.parse(fs.readFileSync(path.join(trabajo, 'localization', `${codigo}.json`), 'utf8')).voice; return typeof v === 'string' ? v : null; } catch { return null; }
};

/** Qué voz ha fallado: la que nombra el error; si no nombra ninguna, la del idioma que se estaba doblando o la del narrador. */
export function vozFallida(texto: string, o: OpcionesEntrega, trabajo: string, fallaron: string[] = []): VozFallida | null {
  const idiomas = Object.entries(archivoOpciones(o).idiomas as Record<string, { principal: boolean; voz: string }>)
    .map(([codigo, i]) => ({ codigo, doblaje: !i.principal, id: (!i.principal && vozEscrita(trabajo, codigo)) || i.voz })).sort((a, b) => Number(a.doblaje) - Number(b.doblaje));
  const nombrada = texto.match(/\b[a-z]{2,3}-[A-Z]{2}-\w+Neural\b/g)?.at(-1), doblando = [...texto.matchAll(/^\[([a-z]{2})\] doblando/gm)].at(-1)?.[1];
  const x = (nombrada && idiomas.find((i) => i.id === nombrada)) || (doblando && idiomas.find((i) => i.codigo === doblando)) || idiomas.find((i) => !i.doblaje);
  if (!x) return null;
  const actual = vozDe(x.id, x.codigo);
  return { codigo: x.codigo, idioma: idioma(x.codigo)!.nombre, id: x.id, nombre: actual?.nombre ?? x.id, doblaje: x.doblaje, otras: otrasVoces(x.codigo, [x.id, ...fallaron], actual?.genero) };
}

/** Tres voces para seguir: primero las propias del idioma, y dentro de ellas las más parecidas. */
export function otrasVoces(codigo: string, fuera: string[], genero?: Voz['genero']): Voz[] {
  const orden = (v: (typeof CATALOGO)[number]) => (v.idiomas.length > 1 ? 2 : 0) + (genero && v.genero !== genero ? 1 : 0);
  const recomendadas = idioma(codigo)?.voces.map((v) => v.id) ?? [];
  return CATALOGO.filter((v) => v.idiomas.includes(codigo) && !fuera.includes(v.id))
    .sort((a, b) => orden(a) - orden(b) || Number(recomendadas.includes(b.id)) - Number(recomendadas.includes(a.id)))
    .slice(0, 3).map(({ id, nombre, acento, genero: g }) => ({ id, nombre, acento, genero: g }));
}

/** Cambia la voz de un idioma en lo elegido y, si es de un doblaje ya traducido, también donde lo leen sus scripts. */
export function ponerVoz(o: OpcionesEntrega, v: VozFallida, voz: string, trabajo: string): OpcionesEntrega {
  if (!vozDe(voz, v.codigo)) throw new Error('Esa voz ya no está o no habla ese idioma: elige otra');
  if (!v.doblaje) return { ...o, voz };
  if (esClon(voz)) throw new Error('El doblaje a otros idiomas no puede usar voces clonadas: elige otra');
  const f = path.join(trabajo, 'localization', `${v.codigo}.json`);
  if (fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), voice: voz }, null, 2) + '\n', 'utf8');
  return { ...o, voces: { ...o.voces, [v.codigo]: voz } };
}

const TEXTO: Record<Que, [titulo: string, texto: string]> = {
  voz: ['Seguir con otra voz', 'Escúchalas antes de elegir. Lo demás del vídeo se queda como está.'],
  reintentar: ['Volver a intentarlo', 'Sigue desde el paso que falló, sin repetir lo que ya está hecho.'],
  repetir: ['Repetir esta parte desde el principio', 'Vuelve a hacer todos los pasos de esta fase en tu ordenador. Tarda más, pero no gasta tu IA.'],
  ia: ['Que la IA lo revise y lo corrija', 'Recibe el error y lo que ya se ha probado. Gasta uso de tu cuenta.'],
  ajustes: ['Abrir Ajustes', 'Mira qué falta en «Herramientas» o conecta otra IA. Después, vuelve y reintenta.'],
  dora: ['Ver qué se puede borrar', 'Abre Limpieza. Cuando tengas sitio, vuelve y reintenta.'],
  publisher: ['Abrir Publisher', 'Conecta el canal otra vez.'],
  voces: ['Mirar mis voces', 'Abre Voces para probar o repetir tu voz clonada.'],
};

export function falloDe(mensaje: string, f: { nombre: string; etapa: string | null; intentos: string | null }, d: { opciones: OpcionesEntrega; trabajo: string; editable: boolean; conIA: boolean; gasta: boolean; hayPasos: boolean }): Fallo {
  const x = diagnosticar(mensaje), i = leerIntentos(f.intentos), voz = x.clase === 'voz' || x.clase === 'clon' ? vozFallida(mensaje, d.opciones, d.trabajo, i?.voces) : null;
  const paso = /^local:(\d+)/.exec(f.etapa ?? '');
  const puede = (q: Que) => (q === 'voz' ? !!voz?.otras.length && (voz.doblaje || d.editable) : q === 'ia' ? d.conIA : q === 'repetir' ? d.hayPasos && Number(paso?.[1] ?? 0) > 0 : true);
  const lista = [...x.soluciones, ...(x.soluciones.includes('ia') || f.nombre === 'entrada' ? [] : ['ia' as const])].filter(puede);
  const hecha = (q: Que) => i?.hechos.filter((h) => h.que === q).reduce((n, h) => n + h.veces, 0) ?? 0;
  // Lo que ya se probó y no sirvió pasa al final. Elegir otra voz no: siempre hay una nueva.
  const soluciones = lista.map((que) => ({ que, titulo: TEXTO[que][0], texto: TEXTO[que][1], ...(que === 'ia' || (que === 'reintentar' && d.gasta) ? { gasta: true } : {}), hecha: que === 'voz' ? 0 : hecha(que) }))
    .sort((a, b) => Number(a.hecha > 0) - Number(b.hecha > 0));
  const detalle = mensaje.split(/\n\nPulsa «/)[0].trim(), propio = x.desconocido && !esTecnico(detalle) && !detalle.startsWith('Falló «');
  return { clase: x.clase, titulo: voz && x.clase === 'voz' ? `La voz «${voz.nombre}» no responde` : x.titulo, explica: propio ? detalle : x.explica, detalle: propio ? '' : detalle, hechos: i?.hechos ?? [], soluciones, voz };
}
