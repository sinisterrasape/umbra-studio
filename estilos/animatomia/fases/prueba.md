# Fase · Prueba en baja calidad (Animatomía)

Equivale a la fase C de `PROTOCOLO.md` (léelo por rangos). Lee `ESTADO.md` y aplica primero las notas pendientes.

1. Ajusta el texto si `guion_para_aprobar.md` muestra planos con más de 0,6 s de silencio al final y vuelve a
   generar la voz (`npm run voz`, filtra con `tail -c 1500`).
2. **Recursos:** consigue todo lo de «Recursos del guion». Si las herramientas `mcp__blender` están disponibles
   (Blender abierto con el addon conectado): Sketchfab para animales, Poly Haven para HDRI y texturas, Poly Pizza
   para props; si no, pide los links al usuario o constrúyelo por código. Todo a `public/modelos/temp/`,
   `blender/temp/` o `public/real/`, con licencia y crédito en `ESTADO.md`. Nada descargado va a git.
3. Animal nuevo: orientación y largo en `MODELO`, anatomía medida (abdomen, recorrido del intestino, anclas) y
   `blender/<animal>.rig.json`; luego `npm run rig -- --animal <animal>`. Pieza nueva del motor → subagente `opus`.
4. Revisa encuadres con `npm run fotogramas -- --fotogramas <lista>` (uno por plano, los arriesgados primero;
   máximo 3 rondas): etiquetas sobre su punto, nada fuera del cuerpo en rayos X, animales visibles, el HUD no tapa
   la cabeza. Corrige solo lo necesario. Con Short, también `npm run fotogramas -- --short` (encuadre vertical:
   el animal entero o la parte que cuenta, cajas dentro de la imagen). Solo los formatos elegidos.
5. Actualiza `ESTADO.md` (recursos conseguidos, piezas nuevas, incidencias).

**No renderices:** al terminar tú, la plataforma lanza en la GPU, según los formatos elegidos, `npm run blender-baja`
y `npm run prueba` (vídeo largo) y `npm run blender-baja-short` y `npm run prueba-short` (Short) (Blender, ~1–3 s
por fotograma) y enseña los vídeos al usuario. **Aprobar la prueba lanza el render final en 1080p**
(3–4 veces más largo): díselo al usuario en tu resumen final.
