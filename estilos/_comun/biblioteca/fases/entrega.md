# Fase · Entrega (biblioteca de estilos)

El usuario aprobó la prueba. Lee `ESTADO.md`, `umbra_opciones.json` y `guion.json`. Aplica en `escenas.js` las notas pendientes del usuario, si las
hay (y míralas con `python motor/motor.py hoja --formato … --t …`). No cambies nada más del vídeo ni del texto aprobado.

1. `metadatos.json` en el idioma principal:
   `{ "titulo": "≤ 70 caracteres", "descripcion": "2–4 párrafos cortos; con sus fuentes si hay datos", "hashtags": ["#…", 3 a 5], "etiquetas": ["…", 12 a 20] }`.
   No pongas créditos de música: los añade el motor.
2. Por cada idioma de `umbra_opciones.json` → `idiomas` que no sea el principal, `traducciones/<código>.json`:
   `{ "horizontal": ["…"], "vertical": ["…"], "metadatos": { igual que arriba, traducido } }`.
   - Solo los formatos elegidos; `metadatos` solo si ese idioma los lleva.
   - **Una frase por cada línea del guion, en el mismo orden.** Adapta, no traduzcas palabra por palabra, y que dure parecido al decirla: si el
     idioma es más largo, acorta.
   - Los textos dibujados dentro de las escenas no se traducen.
3. Comprueba que los JSON son válidos y que el número de frases coincide. Actualiza `ESTADO.md` → «terminado».

**No renderices ni empaquetes:** la plataforma hace el vídeo final, los doblajes, los subtítulos, `out/Entrega_Final.zip` y la verificación. Si algo
falla (por ejemplo, una traducción demasiado larga), recibirás el error aquí para corregirlo. Termina con un resumen de 2 líneas.

<!-- umbra escribe: metadatos.json traducciones/{extra}.json -->
