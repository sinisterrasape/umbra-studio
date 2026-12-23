# Protocolo por fases · Animatomía v1.1

**Este archivo manda sobre el flujo.** Cuatro fases con pausa para que el usuario apruebe. Cada fase lee este
archivo y el `ESTADO.md` del proyecto; `SKILL.md` y `references/` se consultan con `grep -n` y rangos.

| Fase | Qué hace | Modelo | Pausa | Sale con |
|---|---|---|---|---|
| A · Análisis | Analiza la referencia y propone la encuesta rellenada | Opus | sí | `analisis.md` aprobado |
| B · Guion | Guion plano a plano, recursos, voz | Opus | sí | `guion_para_aprobar.md` aprobado |
| C · Prueba | Modelos, rig, render en Blender en baja y montaje | Sonnet | sí | `out/prueba_baja.mp4` aprobado |
| D · Entrega | Render 1080p30 (largo y/o Short), doblajes, subtítulos, metadatos con créditos, ZIP | Sonnet | no (pide permiso antes del HD) | `out/Entrega_Final.zip` |

**Formatos e idiomas:** solo los elegidos (en Umbra, `umbra_opciones.json`): vídeo largo 16:9 (`GUION`), Short
9:16 (`SHORT`) o ambos; idioma y voz del narrador; idiomas adicionales y, en cada uno, audio doblado, subtítulos y
metadatos. Nada que no se haya pedido.

## Reglas de todas las fases
1. Preguntas con **opciones cerradas y una recomendada**; nada que cambie el objetivo sin preguntar.
2. **Nunca** se copia el contenido de la referencia: se replica el **cómo** (ritmo, planos, recursos, HUD); el
   texto, los datos y su orden son propios y se citan sus fuentes.
3. **LEY de recursos**: todo lo que el guion pida se añade (guía: `references/guia-recursos.md`).
4. **Descargas**: modelos, HDRI, texturas y clips a `public/modelos/temp/`, `blender/temp/` y `public/real/`; nunca a
   git; se borran al terminar preguntando antes. Licencia y crédito de cada uno en `ESTADO.md`.
5. **Renders**: en baja sin preguntar; el de alta (1080p) solo con permiso del usuario.
6. Imágenes para revisar: `npm run fotogramas -- --fotogramas <lista>` (three.js, rápido) o un plano de Blender con
   `--solo-fotogramas`; nunca renders completos para mirar un detalle.
7. Si algo falla dos veces por la misma causa, para, anótalo en `ESTADO.md` (Incidencias) y pregunta.

## A · Análisis (Opus)
1. Material de entrada: vídeo de referencia, transcripción y hoja de fotogramas.
2. `analisis.md`: título, duración, fórmula (2.ª persona, gancho, «¿POR QUÉ?», giro, «lo más cruel al final»),
   estructura por bloques con tiempos, animales, escenarios, recursos especiales (mapa, escala, microscopio, mito,
   pariente, clips reales), cortes por minuto, % de 3D, ritmo de la voz y cifras con su fuente.
3. Al final, la **ENCUESTA INICIAL** de `SKILL.md` rellenada con tu propuesta y la lista de recursos que pedirá el
   guion, con la fuente prevista de cada uno (Sketchfab / Poly Haven / Poly Pizza / código / Wikimedia).
   Marca con **⚠** lo que necesite decisión. **Pausa.**

## B · Guion (Opus)
1. Aplica las notas del usuario. Copia el ejemplo más parecido (`references/ejemplo-*/guion.ts`) a
   `src/guiones/<id>.ts` y apúntalo en `src/guiones/activo.ts`.
2. Escribe los planos según `references/guia-guion.md`: texto propio, cámara, escenario, animal, actores, rayos X,
   etiquetas, rótulos, tarjetas, gráficos e IMAGEN REAL. Cifras con fuente (gráfico `fuente`).
3. `MODELO` del animal (si es nuevo: GLB, orientación, largo, anatomía) y la lista de recursos en `ESTADO.md`.
4. `npx tsc --noEmit`, luego `npm run preparar` (voz real + `guion_para_aprobar.md`). Ajusta el texto hasta que
   ningún plano tenga más de 0,6 s de silencio al final y la media quede en ≈2,7 palabras/s (2,4–2,8, como la referencia). **Pausa.**

## C · Prueba en baja (Sonnet; subagente Opus si hay que tocar el motor)
1. Recursos: descarga lo de la lista (MCP de Blender si está conectado: Sketchfab para animales, Poly Haven para
   HDRI y texturas PBR, Poly Pizza para props). Si el animal es nuevo, `blender/<animal>.rig.json` y `npm run rig`.
2. Revisa encuadres con `npm run fotogramas` (uno por plano, los arriesgados primero) y corrige.
3. `npm run blender-baja` (segundo plano, log en `out/blender.log`) y `npm run prueba`; con Short,
   `npm run blender-baja-short` y `npm run prueba-short` (revisión: `npm run fotogramas -- --short`).
4. Revisa la hoja de la prueba: etiquetas sobre su punto, nada fuera del cuerpo en rayos X, animales visibles,
   textos que no tapan al animal, narración continua. Corrige solo los planos afectados (la caché de
   `render_blender.mjs` reutiliza el resto). Envía el vídeo. **Pausa.**
5. Cambiar solo la voz: escribe las duraciones actuales en `public/audio/tramos_fijos.json` y regenera la voz
   (`gen_voz.py` ajusta el rate por plano); no hace falta volver a renderizar Blender.

## D · Entrega (Sonnet, sin pausas salvo el permiso del HD)
1. Pide permiso para el render en alta. Con el sí: `npm run blender-hd` y `npm run master` (vídeo largo) y/o
   `npm run blender-hd-short` y `npm run short` (Short).
2. Metadatos y doblajes según `references/guia-localizacion.md`: `localization/<código>.json` del idioma principal
   (título, descripción, capítulos por bloque, **fuentes de las cifras y créditos CC-BY** de modelos, texturas y
   clips) y de cada idioma adicional; `npm run check`, `npm run bed` / `bed-short`, `npm run entrega`,
   `npm run tempos` y `npm run verificar`. El ZIP queda en `out/Entrega_Final.zip`; los vídeos, en `renders/`.
3. `npm run limpiar-recursos` (lista) → pregunta → `npm run limpiar-recursos -- --si`.
4. Si se añadió algo al motor (recurso, escenario, clip, gráfico), cópialo a la skill (`template/`), documéntalo
   en `SKILL.md` y `references/guia-recursos.md` y sube la versión.
