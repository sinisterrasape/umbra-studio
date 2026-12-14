# Fase · Prueba en baja calidad (100 vs 100)

Equivale a la sesión S2 de `PROTOCOLO.md` (léelo por rangos con `grep -n`). Lee `ESTADO.md` y aplica
primero las «Notas del usuario pendientes».

1. Si el guion cambió, `npm run preparar` (filtra la salida con `tail -c 1500`).
2. `npm run beats` para elegir fotogramas: uno por escena distinta, empezando por las más arriesgadas
   (paneles nuevos, decorados poco usados, escenas oscuras, planos con mucha gente). Revisa con
   `npm run hoja -- <frames>` (máximo 2 hojas por ronda y 3 rondas). Corrige y vuelve a mirar solo lo
   corregido. Short: `COMP=Short npm run hoja -- <frames>` (1 hoja). Puerto 3000 ocupado → `PORT=3456` delante.
3. Si una corrección exige reescribir el guion o tocar el motor, usa un subagente `opus` y avísalo.
4. Actualiza `ESTADO.md` (fase, incidencias, piezas nuevas del motor).

Revisa solo los formatos elegidos (`umbra_opciones.json`): si no hay Short, no mires ni corrijas el Short.

**No renderices las pruebas:** al terminar tú, la plataforma lanza en la GPU `npm run prueba` (si se eligió el vídeo
largo) y `npm run prueba-short` (si se eligió el Short) y se las enseña al usuario. Si el usuario pide cambios, corrige y revisa solo lo cambiado.
