# Fase · Imágenes (Stickman)

El guion está aprobado y la voz medida. Decide qué imágenes necesita el vídeo y escribe `imagenes.json`. **El usuario las genera a mano**, una por
una, en Google Flow: pide las justas y que salgan bien a la primera. Lee `ESTILO.md`, `guion.json`, `voz/tiempos_*.json`, `umbra_opciones.json`
(`estilo.imagenes` = máximo de imágenes) y `motor/estilo_imagenes.json` (referencias disponibles).

1. Planifica los planos de principio a fin (uno cada 2,5–5 s, con cámara y poses distintas) y de ahí saca la lista mínima. Reutiliza cada fondo en
   varios planos con otro encuadre, y junta en **una sola imagen** todas las poses de un personaje.
2. Escribe `imagenes.json`:

   ```json
   { "imagenes": [
     { "id": "templo", "tipo": "fondo", "formato": "16:9", "titulo": "Templo al atardecer",
       "descripcion": "in English: place, time of day, light, main landmark and where it is", "uso": "planos 1, 3 y 6" },
     { "id": "zeus", "tipo": "personaje", "titulo": "Zeus", "referencias": ["zeus"],
       "descripcion": "in English: who he is and what he wears", "poses": ["standing calm, arms down, looking right", "…"], "uso": "todo el vídeo" },
     { "id": "zeus-busto", "tipo": "personaje", "encuadre": "busto", "titulo": "Zeus de cerca", "referencias": ["@zeus"],
       "descripcion": "…", "poses": ["furious, brows down, mouth shut", "shocked, eyes wide open"], "uso": "planos 2 y 5" },
     { "id": "copa", "tipo": "objeto", "titulo": "Copa de vino", "descripcion": "…", "uso": "plano 4" }
   ] }
   ```

   - `titulo` y `uso`, en español (los lee el usuario). `descripcion` y `poses`, **en inglés**, concretos y cortos.
   - El motor añade solo el estilo de dibujo, el número de figuras y el fondo magenta para recortar. **No los repitas** ni describas la técnica.
   - `referencias`: ids de `motor/estilo_imagenes.json`, o `@id` de una imagen **anterior** de la lista. Un personaje nuevo se crea en su primera
     imagen (sin referencia, con aspecto y ropa bien definidos) y todas las siguientes llevan `@` a ella: así es siempre el mismo. Igual con un
     lugar que se repite: el fondo 9:16 del mismo sitio lleva `@` al 16:9.
   - `poses`: 1 a 4 por imagen; 3 es lo más seguro para cuerpos enteros y 2 para bustos. Cada pose dice postura, manos, mirada y emoción. Las
     manos vacías si el objeto se dibuja aparte; si lo sostiene, ponlo en la pose.
   - Fondos sin nadie, con suelo libre en el tercio inferior. 16:9 para el vídeo horizontal y 9:16 para el Short: cada formato necesita los suyos;
     personajes y objetos sirven para los dos.
   - Orden de la lista = orden en que conviene generarlas.
3. Ejecuta `python motor/motor.py lista` para comprobarla; corrige lo que diga.
4. Si el usuario pide cambios, conserva el `id` y el texto de las imágenes que no cambian: las que ya subió siguen valiendo.
5. Actualiza `ESTADO.md`: el plan de planos (tiempo, fondo, figura y pose, cámara, qué ocurre) en una tabla corta. La fase siguiente lo seguirá.

Termina con un resumen de 3 líneas: cuántas imágenes y qué cuenta cada una.
