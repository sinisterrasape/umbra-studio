# Protocolo automático por fases · v2.10

**Este archivo manda sobre el flujo.** Cada vídeo se hace en **tres sesiones limpias**, una por fase. Cada
sesión lee solo este archivo, `CLAUDE.md` y el `ESTADO.md` del proyecto. Al aprobar el usuario una fase, la
sesión deja `ESTADO.md` al día y **abre ella misma la sesión siguiente**, con el modelo que toca. Así el
contexto nunca arrastra la fase anterior (es la «compresión» del proceso: no se compacta, se empieza limpio).

`SKILL.md` y las guías son el manual de consulta: **nunca se leen enteros**. Busca con `grep -n` y lee el rango.

## Mapa de fases

| Sesión | Fase | Modelo de la sesión | Pausas | Sale con |
|---|---|---|---|---|
| S1 | Encuesta, concepto, modelo y guion | Opus (la abre el usuario) | encuesta · guion | `guion_para_aprobar.md` aprobado |
| S2 | Prueba en baja calidad | Sonnet, esfuerzo medio | prueba | prueba aprobada |
| S3 | Máster, localización y entrega | Sonnet, esfuerzo medio | ninguna | `out/Entrega_Final.zip` verificado |

## Modelos por tarea (subagentes con `Agent`, parámetro `model`)

| Tarea | Quién | Modelo |
|---|---|---|
| Concepto, guion, modelo de la simulación, piezas nuevas del motor, reescrituras creativas | la sesión S1, o un subagente desde S2/S3 | `opus` |
| Ajuste del modelo con `tune.ts`/`diag.ts` (rejilla, barrido) | subagente | `sonnet` |
| Revisión de hojas de contactos y corrección de escenas | la sesión S2 | Sonnet |
| Localización (3 grupos en segundo plano) y condensar frases de `tempos` | subagentes | `sonnet` |
| Leer logs largos de render o de errores, limpieza de temporales | subagente | `haiku` |
| Verificación final | `npm run verificar` directo (salida de una línea; no hace falta agente) | — |

Cada subagente devuelve **como máximo 15 líneas**: resultado, cifras y problemas. Nada de volcados.

## Reglas de contexto (todas las fases)

1. **Lecturas:** nunca enteros `SKILL.md`, guías, `props.tsx`, `SetScene.tsx`, `Kid.tsx`, `Fx.tsx`, JSON de
   `localization/`, `voz*.json`, `node_modules/`, `out/`. Para un ejemplo anterior, `grep` en
   `references/ejemplo-experimento-0NN/` y lee el trozo.
2. **Imágenes:** solo `npm run hoja -- <frames>` (3×3 por imagen, hasta 2 hojas por ronda) y
   `npm run hud -- <frames>` (franjas del HUD a 1080p apiladas). Puerto 3000 ocupado → `PORT=3456` delante y
   `-- --port=3456` en los renders. Nunca stills sueltos salvo para ampliar un
   problema concreto.
3. **Comandos:** renders y `preparar` en segundo plano con salida a `out/*.log`; lee solo `tail -c 1500` o
   `grep -iE "error|warn"`. `tsc`, `check_guion`, `check`, `tempos`: filtra con `tail`.
4. **Motor congelado:** se reutiliza el catálogo. Una pieza nueva solo si la escena es imposible sin ella,
   avisando al usuario. Si se añade algo al motor, se copia a la skill en S3 (paso 9).
5. **Respuestas cortas:** sin resúmenes entre pasos. La lista de tareas (`update_plan`) es el seguimiento.
6. **Fallos:** si un paso falla dos veces con la misma causa, para, anótalo en `ESTADO.md` (Incidencias) y
   pregunta. No reintentes en bucle.
7. **No leas lo que acabas de escribir** para comprobarlo: las herramientas avisan si algo falló.

## S1 · Encuesta, concepto, modelo y guion (Opus)

1. Lee este archivo y `CLAUDE.md`. Para el resto, `grep`.
2. **Encuesta** (`SKILL.md`, «Paso 0»: `grep -n "ENCUESTA INICIAL" -A 14`). Rellena lo que el usuario ya
   dijo y pregunta solo lo que falte. **Pausa A.**
3. Proyecto: `python <skill>/scripts/nuevo_video.py ENTREGA/expNNN_<tema>` y copia `ESTADO.md` del template
   si no está. Rellena la cabecera y «Decisiones».
4. `config.ts`, `cast.ts` y el diseño de `sim.ts` (casillas, spans, HUD). Parte del ejemplo más parecido
   (lista en `SKILL.md`, «Ejemplos»), leyendo solo trozos.
5. Ajuste del modelo → **subagente `sonnet`** con objetivos numéricos claros (ganador, % de victorias,
   empates, caídas). Devuelve parámetros y cifras del barrido. Anótalos en `ESTADO.md` («Modelo»).
6. `guion.ts` y `short.ts` (estructura en `guia-guion.md` §7; principios en `SKILL.md`). Cada frase con su
   imagen y apoyo visual; Toño con cameo en las dos islas; muchas escenas distintas.
7. Comprobaciones: `npx tsc --noEmit`, `npx tsx scripts/check_guion.ts`, `npx tsx scripts/stats.ts`,
   `python scripts/revisar_numeros.py` (antes, `npm run guion`).
8. `npm run preparar` en segundo plano y `npx tsx scripts/tabla_guion.ts` → `guion_para_aprobar.md`.
   Presenta duración, beats, ganador y el enlace al archivo. **Pausa B.**
9. Con la aprobación → **Traspaso** a S2.

## S2 · Prueba en baja calidad (Sonnet)

1. Lee este archivo, `CLAUDE.md` y `ESTADO.md`. Aplica primero las «Notas del usuario pendientes».
2. Si el guion cambió, `npm run preparar` (segundo plano).
3. `npm run beats` para elegir fotogramas: uno por escena distinta, empezando por las más arriesgadas
   (paneles nuevos, decorados poco usados, escenas oscuras, planos con mucha gente). Revisa con
   `npm run hoja` (máximo 2 hojas por ronda y 3 rondas). Corrige y vuelve a mirar solo lo corregido.
   Si una corrección exige reescribir el guion o tocar el motor → subagente `opus`.
4. Short: `COMP=Short npm run hoja -- <frames>` (1 hoja).
5. `npm run prueba` y `npm run prueba-short` en segundo plano. Envía los dos vídeos al usuario. **Pausa C.**
6. Notas del usuario → corrige y repite 3–5 solo con lo cambiado. Con la aprobación → **Traspaso** a S3.

## S3 · Máster, localización y entrega (Sonnet, sin pausas)

1. Lee este archivo, `CLAUDE.md` y `ESTADO.md`. Aplica las notas pendientes.
2. Espacio: borra `out/prueba_baja.mp4`, `out/short_baja.mp4`, `out/check/` y los temporales de Remotion
   en `%TEMP%` (subagente `haiku` si hay mucho). Hacen falta 5 GB libres.
3. Antes del máster: `python scripts/revisar_numeros.py`, relee la narración completa
   (`python -c` que imprima solo los textos de `public/audio/guion.json`) y `npm run hud -- <frames>` con los
   beats donde el narrador dice cifras: los números del HUD tienen que coincidir.
4. `npm run master` y `npm run short` en segundo plano (uno detrás de otro).
5. Mientras tanto, **3 subagentes `sonnet` en segundo plano** para la localización (es+en+pt+fr, hi+ar+id,
   ru+ja+de) según `guia-localizacion.md`: módulos `.py` en el scratchpad y `npm run loc -- <módulos>`.
   Árabe y ruso cortos desde el primer pase. La sesión solo valida con `npm run check`.
6. `npm run entrega` y `npm run tempos`. Si hay frases por encima de ×1,10 → subagente `sonnet` que las
   condense; repite `entrega` y `tempos` hasta que la peor esté en ×1,10 o menos.
7. `npm run verificar`: tiene que decir `OK`. Si dice `REVISAR`, corrige lo que liste.
8. En `out/` solo `Entrega_Final.zip`. Pregunta antes de borrar algo que no sea temporal.
9. Si el motor cambió: copia los archivos tocados a `100vs100/template/`, documenta en `SKILL.md`, `README.md`
   y `catalogo.md`, sube la versión, haz commit, push y etiqueta.
10. Actualiza la memoria del canal y la lista de experimentos de `CLAUDE.md`. `ESTADO.md` → «terminado».
11. Mensaje final corto: entrega, cifras de `verificar`, frases condensadas y si nadie escuchó los doblajes.

## Traspaso entre sesiones (al aprobar el usuario)

1. Deja `ESTADO.md` al día (máximo 40 líneas): fase siguiente, decisiones, cifras del modelo, guion
   (beats y duración), piezas nuevas del motor, **notas del usuario que vienen con la aprobación** e
   incidencias.
2. Abre la sesión siguiente con `mcp__ccd_session__start_session` (cárgala con `ToolSearch` si hace falta):
   `initiation: "user_asked"` (el usuario aprobó el traspaso automático al adoptar este protocolo),
   `context: "fresh"`, `use_worktree: false`, `model` y `effort` de la tabla, `name: "expNNN-prueba"` o
   `"expNNN-entrega"`, y como `prompt` el texto de abajo. `background`: título del vídeo, ruta del proyecto
   y «sigue PROTOCOLO.md».
3. Di al usuario en una línea que la fase siguiente ya está en marcha, con el enlace a la sesión, y termina.

Prompt de la sesión siguiente (rellena NNN, ruta y fase):

```
Experimento NNN, fase <S2 · PRUEBA | S3 · MÁSTER Y ENTREGA>. Proyecto: <ruta>.
Lee solo <skill>/100vs100/PROTOCOLO.md, CLAUDE.md y <ruta>/ESTADO.md, y sigue la fase <S2|S3> del protocolo.
```

## Arranque de un vídeo nuevo (lo que pega el usuario en S1)

```
Nuevo vídeo: Experimento NNN, «100 X vs 100 Y». Sigue 100vs100/PROTOCOLO.md desde S1.
[Opcional: respuestas de la encuesta que ya tengas]
```
