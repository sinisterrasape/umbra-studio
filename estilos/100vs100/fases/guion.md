# Fase · Modelo y guion (100 vs 100)

Equivale a los pasos 4–8 de la sesión S1 de `PROTOCOLO.md` (léelo por rangos con `grep -n`). Parte de
`analisis.md` aprobado y de `ESTADO.md` (aplica primero las «Notas del usuario pendientes»).

1. `config.ts`, `cast.ts` y el diseño de `sim.ts`, partiendo del ejemplo más parecido de `references/`
   (lista en `SKILL.md`, «Ejemplos»; lee solo trozos).
2. Ajuste del modelo con un subagente `sonnet` (objetivos numéricos claros: ganador, % de victorias,
   empates, caídas). Anota parámetros y barrido en `ESTADO.md` («Modelo»).
0. **Lo elegido en Umbra manda** (`umbra_opciones.json`): en `config.ts`, `MAIN_LANGUAGE` = `{ code: idioma,
   voice: voz, rate: velocidad }` y todos los textos en pantalla y la narración en ese idioma. Escribe solo
   los formatos elegidos: sin vídeo largo, `guion.ts` se queda en lo mínimo que necesite el Short; sin Short,
   `short.ts` = `[]` (o lo mínimo que compile) y no lo trabajes.
3. `guion.ts` y `short.ts` (solo los formatos elegidos; estructura en `guia-guion.md` §7; principios en `SKILL.md`). Cada frase con su
   imagen y apoyo visual; muchas escenas distintas. Las cifras del narrador salen de `sim.ts`.
4. Comprobaciones, filtrando la salida con `tail`: `npm run guion`, `npx tsc --noEmit`,
   `npx tsx scripts/check_guion.ts`, `npx tsx scripts/stats.ts`, `python scripts/revisar_numeros.py`.
5. Actualiza «Guion» en `ESTADO.md` (beats y duración prevista del vídeo y del Short, capítulos).

**No ejecutes `npm run preparar` ni `tabla_guion.ts`:** al terminar tú, la plataforma los lanza (voz, línea
de tiempo, audio) y genera `guion_para_aprobar.md` con la duración real, que es lo que verá el usuario.
Termina con un resumen de 5 líneas: duración prevista, beats, ganador y giro.

<!-- umbra escribe: src/story/guion.ts?horizontal src/story/short.ts?vertical -->
