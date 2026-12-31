# Fase · Máster, localización y entrega (100 vs 100)

Equivale a la sesión S3 de `PROTOCOLO.md` (léelo por rangos con `grep -n`), sin pausas. Lee `ESTADO.md` y
aplica las notas pendientes.

1. Espacio: borra `out/check/` (no toques `out/edicion/` ni las pruebas: son del editor). Hacen falta 5 GB libres.
2. Antes del máster: `python scripts/revisar_numeros.py`, relee la narración completa (un `python -c` que
   imprima solo los textos de `public/audio/guion.json`) y `npm run hud -- <frames>` con los beats donde el
   narrador dice cifras: los números del HUD tienen que coincidir.
3. Localización **solo de los idiomas de `umbra_opciones.json`** («idiomas»: el principal y los adicionales) y,
   en cada uno, solo lo que lleva: `lines` si tiene audio del vídeo largo o subtítulos con vídeo largo; `short`
   si tiene audio del Short o subtítulos con Short; metadatos (título, tags…) si `metadatos`. El principal
   siempre lleva metadatos. `folder` = su `carpeta`, y `voice`/`rate` = los de `umbra_opciones.json` salvo el
   ruso (Piper, ver `guia-localizacion.md`). Sin idiomas adicionales, solo el JSON del principal (sin
   subagentes). Con varios, reparte en hasta 3 subagentes `sonnet` según `guia-localizacion.md`: módulos `.py`
   y `npm run loc -- <módulos>`. Árabe y ruso cortos desde el primer pase. Valida con `npm run check`
   (ya solo comprueba lo elegido).
4. Actualiza `ESTADO.md`.

**No renderices ni empaquetes:** al terminar tú, la plataforma lanza en la GPU `npm run master` (si hay vídeo
largo), `npm run short` (si hay Short), `npm run entrega` (ZIP solo con lo elegido) y `npm run tempos` (si hay
doblajes); luego mueve a `renders/` todo lo que no sea
`Entrega_Final.zip` (paso 8: en `out/` solo queda el ZIP) y al final `npm run verificar`. Si algo falla (por
ejemplo, frases por encima de ×1,10 en `tempos` o `REVISAR` en `verificar`), recibirás el error en esta misma
conversación para corregirlo. No hagas commit, push ni cambios en la skill: aquí no aplica el paso 9 del
protocolo, y tampoco el 10 (memoria del canal).

<!-- umbra escribe: localization/{idioma}.json localization/{extra}.json -->
