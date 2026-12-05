# Fase · Máster, localización y entrega (100 vs 100)

Equivale a la sesión S3 de `PROTOCOLO.md` (léelo por rangos con `grep -n`), sin pausas. Lee `ESTADO.md` y
aplica las notas pendientes.

1. Espacio: borra `out/prueba_baja.mp4`, `out/short_baja.mp4` y `out/check/`. Hacen falta 5 GB libres.
2. Antes del máster: `python scripts/revisar_numeros.py`, relee la narración completa (un `python -c` que
   imprima solo los textos de `public/audio/guion.json`) y `npm run hud -- <frames>` con los beats donde el
   narrador dice cifras: los números del HUD tienen que coincidir.
3. Localización con **3 subagentes `sonnet`** (es+en+pt+fr, hi+ar+id, ru+ja+de) según `guia-localizacion.md`:
   módulos `.py` y `npm run loc -- <módulos>`. Árabe y ruso cortos desde el primer pase. Valida con
   `npm run check`.
4. Actualiza `ESTADO.md`.

**No renderices ni empaquetes:** al terminar tú, la plataforma lanza en la GPU `npm run master`,
`npm run short`, `npm run entrega` y `npm run tempos`; luego mueve a `renders/` todo lo que no sea
`Entrega_Final.zip` (paso 8: en `out/` solo queda el ZIP) y al final `npm run verificar`. Si algo falla (por
ejemplo, frases por encima de ×1,10 en `tempos` o `REVISAR` en `verificar`), recibirás el error en esta misma
conversación para corregirlo. No hagas commit, push ni cambios en la skill: aquí no aplica el paso 9 del
protocolo, y tampoco el 10 (memoria del canal).
