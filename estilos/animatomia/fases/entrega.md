# Fase · Render final, doblajes y entrega (Animatomía)

Equivale a la fase D de `PROTOCOLO.md` (léelo por rangos). El usuario ya aprobó la prueba, y con ello el render
en alta. Lee `ESTADO.md` y aplica las notas pendientes. **Solo lo elegido** en `umbra_opciones.json`.

1. Espacio: borra `out/prueba_baja.mp4`, `out/short_baja.mp4` y temporales de `out/` (no `out/escena*.json`).
   Hacen falta ~10 GB libres para los fotogramas de Blender en 1080p.
2. Relee la narración completa (un `python -c` que imprima solo los textos de `public/audio/guion.json` y
   `guion_short.json`) y comprueba que cada cifra coincide con su tarjeta y su fuente.
3. Metadatos y traducciones según `references/guia-localizacion.md` de la skill (léela entera, es corta):
   `localization/<código>.json` del idioma principal (título, descripción, capítulos por bloque en
   `localization/chapters.json`, **fuentes de las cifras y créditos CC-BY** de todos los modelos, texturas, HDRI y
   clips; hashtags 3–5; 25 tags) y de cada idioma adicional, solo con lo que lleva. `folder`, `voice` y `rate`: los
   de `umbra_opciones.json`. Con varios idiomas, reparte las traducciones en hasta 3 subagentes `sonnet`. Valida con
   `npm run check`.
4. Actualiza `ESTADO.md` → «terminado» y la lista de recursos descargados.

**No renderices, no dobles ni empaquetes:** al terminar tú, la plataforma lanza en la GPU, según lo elegido,
`npm run blender-hd` y `npm run master` (vídeo largo), `npm run blender-hd-short` y `npm run short` (Short),
`npm run tiempos-audio`, `npm run bed` / `bed-short` (si hay doblajes), `npm run entrega` (doblajes, subtítulos,
metadatos y `out/Entrega_Final.zip`), `npm run tempos` (si hay doblajes), mueve los vídeos a `renders/` y al final
`npm run verificar`. Si algo falla (frases por encima de ×1,10 en `tempos`, `REVISAR` en `verificar`), recibirás el
error en esta misma conversación para corregirlo. Los modelos y texturas descargados se borran solo cuando el
usuario lo confirme (`npm run limpiar-recursos`). No hagas commit, push ni cambios en la skill.

<!-- umbra escribe: localization/{idioma}.json localization/{extra}.json -->
