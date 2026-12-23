// Comprobación previa al render (fase C): para con un error claro si un plano saldría mal.
// Evita los fallos vistos en las pruebas: planos vacíos (actor o escenario que Blender no sabe hacer, animal oculto
// y nada más en pantalla), IMAGEN REAL sin clip (salía el texto provisional) y paneles de datos sin contenido.
// Uso: npm run comprobar  (sale con código 1 si hay errores; los avisos no paran)
import fs from "node:fs";
import path from "node:path";
import { GUION } from "../src/guiones/activo";
import { MODELO, type Beat } from "../src/guion";
import { FPS, TRAMOS } from "../src/tiempos";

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

for (const a of avisos) console.log(`aviso  ${a}`);
if (errores.length) {
  console.error(`\nNO SE PUEDE RENDERIZAR: ${errores.length} problema(s)\n- ${errores.join("\n- ")}`);
  process.exit(1);
}
console.log(`comprobar: ${GUION.length} planos sin problemas`);
