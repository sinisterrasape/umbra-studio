// Comprobación previa al render (fase C): para con un error claro si un plano saldría mal.
// Evita los fallos vistos en las pruebas: planos vacíos (actor o escenario que Blender no sabe hacer, animal oculto
// y nada más en pantalla), IMAGEN REAL sin clip (salía el texto provisional) y paneles de datos sin contenido.
// Uso: npm run comprobar  (sale con código 1 si hay errores; los avisos no paran)
import fs from "node:fs";
import path from "node:path";
import { GUION } from "../src/guiones/activo";
import { MODELO, type Beat } from "../src/guion";
import { FPS, PALABRAS_PERDIDAS, TRAMOS } from "../src/tiempos";

const RAIZ = path.resolve(__dirname, "..");
const leer = (r: string) => (fs.existsSync(path.join(RAIZ, r)) ? fs.readFileSync(path.join(RAIZ, r), "utf8") : "");
const VIDEO_PY = leer("blender/planos/video.py");
const GRAFICOS = leer("src/hud/Graficos.tsx");
const existe = (r: string) => fs.existsSync(path.join(RAIZ, r));
// Blender sabe hacer un actor o escenario si su nombre aparece entre comillas en video.py
const enBlender = (nombre: string) => VIDEO_PY.includes(`"${nombre}"`);

const errores: string[] = [];
const avisos: string[] = [];
const err = (b: Beat, m: string) => errores.push(`${b.id}: ${m}`);

// modelo del protagonista
const glb = (MODELO as { archivo?: string }).archivo;
if (glb && !["public/modelos", "public/modelos/temp"].some((d) => existe(`${d}/${glb}`)))
  errores.push(`modelo: falta ${glb} en public/modelos/ (descárgalo y rígalo antes del render)`);

const durDe = new Map(TRAMOS.map((t) => [t.beat.id, t.dur / FPS]));
const MIN_VISIBLE = 1.5; // s que un panel o una IMAGEN REAL tiene que verse antes del corte (si no, sale a medio entrar)

for (const b of GUION as Beat[]) {
  const dur = durDe.get(b.id) ?? 0;
  const esc = b.escenario ?? "estudio";
  if (esc !== "estudio" && !enBlender(esc)) err(b, `el escenario «${esc}» no está hecho en blender/planos/video.py (saldría el estudio vacío)`);

  const actores = b.actores ?? [];
  for (const a of actores) if (!enBlender(a.tipo)) err(b, `el actor «${a.tipo}» no está hecho en blender/planos/video.py (no se vería nada)`);

  const ri = b.imagenReal;
  if (ri) {
    if (!ri.archivo || !existe(`public/real/${ri.archivo}`))
      err(b, `IMAGEN REAL sin clip: falta public/real/${ri.archivo ?? "?"} (búscalo y descárgalo con «npm run real -- --buscar …» y «npm run real -- --commons … --archivo …»)`);
    if (!ri.credito || ri.credito.includes("⚠")) err(b, `IMAGEN REAL sin crédito definitivo (autor · fuente · licencia; lo imprime npm run real)`);
    if (dur && ri.en + MIN_VISIBLE > dur) err(b, `la IMAGEN REAL entra a los ${ri.en} s y el plano dura ${dur.toFixed(1)} s: apenas se vería`);
  }

  for (const g of b.graficos ?? []) {
    if (!GRAFICOS.includes(`"${g.tipo}"`)) err(b, `el gráfico «${g.tipo}» no está hecho en src/hud/Graficos.tsx (saldría un panel vacío)`);
    if (dur && g.tipo !== "fuente" && g.en + MIN_VISIBLE > dur)
      err(b, `el gráfico «${g.tipo}» entra a los ${g.en} s y el plano dura ${dur.toFixed(1)} s: el panel saldría vacío o a medio entrar`);
    if (g.tipo === "ciclo" && !(g.pasos && g.pasos.length >= 2)) err(b, `el ciclo no tiene «pasos» propios de este vídeo (saldrían los de otro animal o vacío)`);
    if (g.tipo === "pictogramas" && !g.iconos?.length) err(b, `pictogramas sin iconos`);
    if (g.tipo === "fuente" && !g.texto?.trim()) err(b, `fuente sin texto`);
    if (g.tipo === "cierre" && !g.pregunta?.trim()) err(b, `cierre sin pregunta`);
  }

  // planos especiales hechos por su propio script de Blender (globo, regla…): tienen que existir en video.py
  const extra = b as unknown as Record<string, unknown>;
  const especiales = ["globo", "regla"].filter((k) => extra[k]);
  for (const k of especiales) if (!enBlender(k)) err(b, `el plano «${k}» no está conectado en blender/planos/video.py (no se vería)`);

  // algo tiene que verse: el animal, un actor, un gráfico a pantalla, un rótulo, una tarjeta, un plano especial o una IMAGEN REAL
  const animal = !b.mantis?.oculta;
  const graficoVisible = (b.graficos ?? []).some((g) => g.tipo !== "fuente");
  if (!animal && !actores.length && !graficoVisible && !b.rotulo && !ri && !extra.tarjeta && !especiales.length) err(b, `plano vacío: el animal está oculto y no hay actor, gráfico, rótulo ni IMAGEN REAL`);
  if (b.rayosX && !animal) avisos.push(`${b.id}: rayos X con el animal oculto`);
  if ((b.etiquetas ?? []).some((e) => typeof e.ancla === "object" && !Array.isArray(e.ancla) && (e.ancla.actor ?? 0) >= actores.length))
    err(b, `una etiqueta apunta a un actor que no existe en el plano`);
}

// ───────────── ritmo y recursos de la referencia (se copia el «cómo» del vídeo original)
const MAX_SIN_CAMBIO = 3.5; // s: la referencia cambia algo en pantalla cada 2–3 s
for (const x of PALABRAS_PERDIDAS) errores.push(`${x.beat}: P("${x.palabra}") no aparece en la locución de ese plano`);
const inicioDe = new Map(TRAMOS.map((t) => [t.beat.id, t.desde / FPS]));
const vozJson = (() => { try { return JSON.parse(leer("public/audio/voz.json") || "{}"); } catch { return {}; } })() as Record<string, { duracion: number }>;
let palabrasTot = 0;
let segTot = 0;
const tomasSeguidas: { t: number; tipo: string }[] = [];
for (const b of GUION as Beat[]) {
  const dur = durDe.get(b.id) ?? 0;
  const t0 = inicioDe.get(b.id) ?? 0;
  // momentos en que cambia algo: el corte, cada toma, cada cosa que entra
  const momentos = [0, dur];
  const mete = (x?: number) => { if (x !== undefined && x > 0.05 && x < dur) momentos.push(x); };
  b.camara.tomas?.forEach((x) => mete(x.en));
  b.actores?.forEach((x) => mete(x.en));
  b.etiquetas?.forEach((x) => mete(x.en));
  b.graficos?.forEach((x) => { if (x.tipo !== "fuente") mete(x.en); });
  b.sellos?.forEach((x) => mete(x.en));
  b.medidas?.forEach((x) => mete(x.en));
  b.enfoques?.forEach((x) => mete(x.en));
  mete(b.rotulo?.en);
  mete(b.imagenReal?.en);
  mete(b.lupa?.en);
  momentos.sort((a, c) => a - c);
  let hueco = 0;
  let donde = 0;
  for (let i = 1; i < momentos.length; i++) if (momentos[i] - momentos[i - 1] > hueco) { hueco = momentos[i] - momentos[i - 1]; donde = momentos[i - 1]; }
  if (hueco > MAX_SIN_CAMBIO)
    err(b, `${hueco.toFixed(1)} s sin que cambie nada en pantalla (desde el segundo ${donde.toFixed(1)}): añade una toma, un actor que entra al nombrarlo, una etiqueta o un sello (máximo ${MAX_SIN_CAMBIO} s)`);
  (b.camara.tomas ?? []).forEach((x) => tomasSeguidas.push({ t: t0 + x.en, tipo: x.tipo }));
  if (!b.camara.tomas?.length) tomasSeguidas.push({ t: t0, tipo: "base" });
  // ritmo de la voz
  const n = b.texto.split(/\s+/).filter(Boolean).length;
  const d = vozJson[b.id]?.duracion;
  if (d) {
    palabrasTot += n;
    segTot += d;
    if (n >= 8 && n / d > 3.2) avisos.push(`${b.id}: la voz va a ${(n / d).toFixed(1)} palabras/s (la referencia, 2,4–2,8)`);
  }
}
if (segTot > 0 && palabrasTot / segTot > 3.0)
  errores.push(`voz: ${(palabrasTot / segTot).toFixed(2)} palabras/s de media; la referencia va a 2,4–2,8 (npm run voz busca ≈2,7 solo; no fijes ANIMA_RATE)`);
for (let i = 1; i < tomasSeguidas.length; i++)
  if (tomasSeguidas[i].tipo !== "base" && tomasSeguidas[i].tipo === tomasSeguidas[i - 1].tipo)
    avisos.push(`toma «${tomasSeguidas[i].tipo}» dos veces seguidas (segundo ${tomasSeguidas[i].t.toFixed(0)}): alterna ángulos como la referencia`);
const totalSeg = TRAMOS.reduce((s, t) => s + t.dur, 0) / FPS;
for (let m = 0; m < totalSeg - 30; m += 60) {
  const tipos = new Set(tomasSeguidas.filter((x) => x.t >= m && x.t < m + 60 && x.tipo !== "base").map((x) => x.tipo));
  if (tipos.size < 4) avisos.push(`minuto ${m / 60 + 1}: solo ${tipos.size} tipos de toma distintos (la referencia usa 5 o más: detalle, contrapicado, pov, cenital…)`);
}

// ganchos y promesas: gancho al empezar, «¿POR QUÉ?», bucle abierto, re-promesas y pago con recordatorio
const frases = (GUION as Beat[]).map((b) => ({ t: inicioDe.get(b.id) ?? 0, texto: b.texto.toLowerCase(), b }));
const PROMESA = /al final|te lo (enseño|cuento|digo|muestro)|lo (más|mas) (cruel|raro|loco|increíble|extraño)|no es lo peor|ni siquiera es lo peor|y aquí viene|ahora viene|pero espera|y eso no es todo|todavía (hay|falta|no has visto)/;
const PAGO = /te acuerdas|recuerdas|como te dije|te lo prometí|lo que te dije/;
const promesas = frases.filter((f) => PROMESA.test(f.texto));
if (!promesas.some((f) => f.t < 30))
  errores.push(`gancho: en los primeros 30 s no hay bucle abierto («lo más cruel te lo enseño al final»); la referencia lo dice antes de los 25 s`);
if (!frases.some((f) => f.t < 25 && (/¿por qué\?/.test(f.texto) || /por qu/i.test(f.b.rotulo?.texto ?? "") || (f.b.sellos ?? []).some((s) => /por qu/i.test(s.texto)))))
  avisos.push(`gancho: falta el «¿POR QUÉ?» antes de los 25 s (rótulo o sello)`);
if (!frases.some((f) => f.t < 30 && ((f.b.sellos ?? []).some((s) => /final/i.test(s.texto)))))
  avisos.push(`gancho: la promesa del principio no lleva sello («AL FINAL» amarillo)`);
const marcas = [...promesas.map((f) => f.t), totalSeg * 0.8].sort((a, c) => a - c);
for (let i = 1; i < marcas.length; i++)
  if (marcas[i] - marcas[i - 1] > 100) avisos.push(`promesas: ${Math.round(marcas[i] - marcas[i - 1])} s seguidos sin re-promesa (entre ${Math.round(marcas[i - 1])} s y ${Math.round(marcas[i])} s); la referencia recuerda cada 60–90 s que lo mejor está por venir`);
if (promesas.length && !frases.some((f) => f.t > totalSeg * 0.6 && PAGO.test(f.texto)))
  // --tramo: prueba de un trozo del vídeo (p. ej. el primer minuto): el pago llega después, así que solo avisa
  (process.argv.includes("--tramo") ? avisos : errores).push(`pago: la promesa del principio no se paga con recordatorio («¿te acuerdas de que…?») en el último tercio`);

// lo que nombra el narrador tiene que verse: si un plano nombra un actor del vídeo y no lo saca, aviso
const tiposActor = new Set((GUION as Beat[]).flatMap((b) => (b.actores ?? []).map((a) => a.tipo as string)));
for (const b of GUION as Beat[]) {
  const texto = b.texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const tipo of tiposActor) {
    const raiz = tipo.split("_")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, Math.max(4, tipo.length - 2));
    if (raiz.length >= 4 && texto.includes(raiz) && !(b.actores ?? []).some((a) => a.tipo === tipo) && !b.imagenReal && !b.graficos?.length)
      avisos.push(`${b.id}: el narrador nombra «${tipo}» y no aparece en el plano (la referencia lo saca al nombrarlo: actor con en: P("…"))`);
  }
}

for (const a of avisos) console.log(`aviso  ${a}`);
// --solo-guion (fase de guion): sin voz ni descargas todavía; no cuentan los modelos, clips y créditos que faltan
if (process.argv.includes("--solo-guion")) {
  const quitar = (e: string) => /falta .*\.glb|IMAGEN REAL sin|voz: /.test(e);
  for (let i = errores.length - 1; i >= 0; i--) if (quitar(errores[i])) errores.splice(i, 1);
}
if (errores.length) {
  console.error(`\nNO SE PUEDE RENDERIZAR: ${errores.length} problema(s)\n- ${errores.join("\n- ")}`);
  process.exit(1);
}
console.log(`comprobar: ${GUION.length} planos sin problemas`);
