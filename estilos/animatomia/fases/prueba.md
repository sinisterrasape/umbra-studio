# Fase · Prueba en baja calidad (Animatomía)

Equivale a la fase C de `PROTOCOLO.md` (léelo por rangos). Lee `ESTADO.md` y aplica primero las notas pendientes.

**Reglas de trabajo en esta fase** (la plataforma no puede responder a permisos ni esperar tareas sueltas):
- **Todo síncrono.** Nunca lances subagentes ni comandos en segundo plano (`run_in_background`, agentes asíncronos):
  cuando tu respuesta termina, la fase se cierra y lo que siga en marcha se corta. Si usas un subagente `opus` para
  una pieza nueva, espera su resultado antes de seguir.
- **Un comando por llamada**, sin `cd …;` ni `&&` ni `$(…)`: ya estás en la carpeta del vídeo. Usa `npm run …`,
  `npx …`, `python …`, `node …`, `ffmpeg …`, `blender …`.
- **Descargas solo con `npm run real`** (Wikimedia Commons, licencias libres). No uses `curl` ni `Invoke-WebRequest`.
- Tienes tiempo: construye todas las piezas que falten antes de terminar. Si algo no se puede, dilo en el resumen.

1. Ajusta el texto si `guion_para_aprobar.md` muestra planos con más de 0,6 s de silencio al final y vuelve a
   generar la voz (`npm run voz`, filtra con `tail -c 1500`).
2. **Recursos:** consigue todo lo de «Recursos del guion». Si las herramientas `mcp__blender` están disponibles
   (Blender abierto con el addon conectado): Sketchfab para animales, Poly Haven para HDRI y texturas, Poly Pizza
   para props; si no, pide los links al usuario o constrúyelo por código. Todo a `public/modelos/temp/`,
   `blender/temp/` o `public/real/`, con licencia y crédito en `ESTADO.md`. Nada descargado va a git.
3. **Animal fiel a la especie** (`references/guia-recursos.md`): la especie exacta de Sketchfab, retocada en
   Blender comparándola con 2–3 fotogramas de la referencia (`entrada/fotogramas/`). Mira tu render con
   `mcp__blender__look` al lado del fotograma y sigue hasta que la silueta, la concha o el cuerpo, el color y el
   brillo se parezcan. Nunca un pariente genérico. Rayos X con los colores de `ESTILO.organos`; escenario de estudio
   limpio (sin hojas delante de la cámara).
   Animal nuevo: orientación y largo en `MODELO`, anatomía medida (abdomen, recorrido del intestino, anclas) y
   `blender/<animal>.rig.json`; luego `npm run rig -- --animal <animal>`. Pieza nueva del motor → subagente `opus`.
4. Revisa encuadres con `npm run fotogramas -- --fotogramas <lista>` (uno por plano, los arriesgados primero;
   máximo 3 rondas): etiquetas sobre su punto, nada fuera del cuerpo en rayos X, animales visibles, el HUD no tapa
   la cabeza. Corrige solo lo necesario. Con Short, también `npm run fotogramas -- --short` (encuadre vertical:
   el animal entero o la parte que cuenta, cajas dentro de la imagen). Solo los formatos elegidos.
   **Compara con la referencia:** pon tus fotogramas al lado de los de `entrada/fotogramas/` en los mismos momentos
   de la historia (`npm run comparar` si existe) y corrige lo que se vea distinto: encuadre, ángulo, lo que aparece
   al nombrarlo, letreros.
5. **IMAGEN REAL (LEY: no se quita):** para cada plano con IMAGEN REAL, `npm run real -- --buscar "<nombre científico o
   en inglés>"` (añade `--imagenes` para fotos o láminas) y luego
   `npm run real -- --commons "File:<nombre>" --archivo <archivo del plano> [--desde s] [--dura s]`. El script solo
   acepta licencias libres, deja el clip en `public/real/` y escribe el crédito: cópialo al campo `credito` del plano
   y a `ESTADO.md`. Solo si no existe ningún archivo libre, cámbialo por otro plano visual y avísalo.
6. **Antes de terminar: `npm run comprobar` tiene que salir sin errores.** Para si falta el modelo o un clip real, si un
   actor, escenario o gráfico no está hecho en el motor (plano vacío o panel vacío), si un panel entra demasiado tarde
   o si un plano no tiene nada en pantalla. Corrige cada error (o haz la pieza del motor) y vuelve a pasarlo. La
   plataforma lo repite antes del render de Blender y se detiene si falla.
7. Actualiza `ESTADO.md` (recursos conseguidos, piezas nuevas, incidencias).

**No renderices:** al terminar tú, la plataforma lanza en la GPU, según los formatos elegidos, `npm run blender-baja`
y `npm run prueba` (vídeo largo) y `npm run blender-baja-short` y `npm run prueba-short` (Short) (Blender, ~1–3 s
por fotograma) y enseña los vídeos al usuario. **Aprobar la prueba lanza el render final en 1080p**
(3–4 veces más largo): díselo al usuario en tu resumen final.
