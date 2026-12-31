# Fase · Guion (biblioteca de estilos)

Convierte la idea del usuario en un guion listo para animar. Lee `ESTILO.md` (cómo es este estilo), `umbra_opciones.json` (idioma, formatos,
duración, narración…), la carpeta de entrada (`RESUMEN.md` y lo que indique) y `recursos.md` (música). No abras `motor/` ni la skill de voz.

1. Entiende el material. **Si el usuario pegó un guion o pide usar su texto tal cual, respétalo palabra por palabra** y solo divídelo en líneas.
   Si es un tema, escribe tú. Si es un vídeo de referencia, toma la idea y la estructura, no sus frases, sus personajes ni sus marcas.
2. Escribe `guion.json`:

   ```json
   {
     "titulo": "…",
     "resumen": "una o dos frases: qué cuenta y por qué engancha",
     "musica": "id de recursos.md",
     "horizontal": { "lineas": [ { "texto": "lo que se dice", "dibujo": "qué se ve y qué cambia", "pausa": 0.4, "destacar": ["palabra"] } ] },
     "vertical":   { "lineas": [ … ] },
     "fuentes": ["solo si das datos: dato y URL o fuente"],
     "dudas": ["solo si algo cambia de verdad el vídeo"]
   }
   ```

   Solo los formatos elegidos. El vertical es una pieza propia y corta (`duracion_short`), con el gancho en la primera línea, no un recorte.
3. Extensión: con narrador, unas **2,6 palabras por segundo** en español (algo más en inglés); sin narrador (`narracion: no`) cada línea es un
   texto en pantalla de 2 a 8 palabras y una cada 2–3 s. Los objetivos son `duracion` (horizontal) y `duracion_short` (vertical).
4. Una idea por línea, frases naturales para decir en voz alta, en el idioma elegido. Primer segundo con gancho; final con una imagen clara.
   Escribe los números como deban leerse. `pausa` es el silencio después de la línea (más largo donde la acción se vea sola).
5. `dibujo`: acción concreta con principio y consecuencia, posible con las funciones de `ESTILO.md`, que aproveche lo que hace único a este estilo. Nada de «aparece un
   icono». Que el vídeo entero sea un viaje por un mismo sitio u objeto, no una lista de láminas sueltas.
6. Datos y cifras: solo si puedes respaldarlos con el material o con una fuente que hayas consultado. Si no, no los des como hechos.
7. Con narrador, una línea puede llevar `"tono"`: `tension`, `susurro`, `energia`, `triste`, `epico` o `ironia` (cambia ritmo, altura y volumen de la voz). Úsalo donde
   cambie la emoción, no en todas. Las demás, sin `tono`.
8. **Relee como espectador** antes de terminar: ¿la primera línea obliga a seguir?, ¿hay un giro o una pregunta nueva cada 5–8 s?, ¿se entiende a quién le importa y qué
   puede perder?, ¿sobra alguna línea? Corrige lo que falle.
9. Actualiza `ESTADO.md` en pocas líneas.

**No ejecutes la voz:** al terminar tú, la plataforma genera la voz real, mide los tiempos y crea `guion_para_aprobar.md`, que es lo que verá el
usuario. Termina con un resumen de 3 líneas.

<!-- umbra escribe: guion.json -->
