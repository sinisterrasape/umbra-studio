# Guía de localización y metadatos (10 idiomas)

`scripts/localize.py` lee un archivo por idioma en `localization/<código>.json`. Ejemplos completos:
`ejemplo-experimento-001/es.json` (metadatos oficiales) y `en.json` (adaptación completa). En la plantilla
están los 10 idiomas del Experimento 001: sobrescríbelos con el tema nuevo.

## Formato de `<código>.json`

```json
{
  "code": "en", "folder": "01_Ingles",
  "voice": "en-US-GuyNeural", "rate": "+12%",
  "title": "≤ 60 caracteres",
  "alt_titles": ["título A/B 1", "título A/B 2"],
  "hook": ["línea 1 (antes de 'Mostrar más')", "línea 2"],
  "summary": "resumen del contenido",
  "cta": ["👉 apuesta en comentarios…", "🔔 suscríbete…"],
  "chapters_label": "CHAPTERS",
  "chapters": ["un título por cada beat de chapters.json"],
  "params_label": "SIMULATION PARAMETERS",
  "params": ["parámetros exactos de sim.ts, traducidos"],
  "disclaimer": "nombres ficticios / experimento mental",
  "hashtags": ["#a", "#b", "#c", "#d"],
  "tags": ["25 tags, de mayor a menor relevancia"],
  "lines": ["una por beat de guion.ts (null en es.json)"],
  "short": ["una por beat de short.ts (null en es.json)"],
  "short_meta": { "title": "...", "description": "...", "hashtags": ["#shorts", "..."], "pinned": "comentario fijado" }
}
```

- El **idioma principal** (`MAIN_LANGUAGE` en `config.ts`, por defecto `es`) lleva `lines: null` y `short: null`: su audio se extrae del propio máster.
  - Su JSON solo necesita los metadatos.
  - Si el principal es otro idioma (por ejemplo `en`), `es.json` pasa a necesitar `lines` y `short` traducidos, como cualquier doblaje.
  - Si el principal no está entre los 10, crea su JSON con un `folder` propio (por ejemplo `00_Italiano`); se añade como carpeta extra.
- Si un idioma usa el respaldo local, `voice` vale `"piper:<modelo>"` y se puede añadir `"voice_note"`,
  que se copia a los metadatos.
- `npm run check` valida todo antes de generar:
  - Número de frases.
  - Título de 60 caracteres como máximo.
  - Exactamente 25 tags distintos.
  - De 3 a 5 hashtags.
  - Un título por capítulo, con al menos 10 s entre capítulos.

## Reglas de alto CTR (por idioma, adaptado a la cultura, no literal)

- **Títulos:** como mucho 60 caracteres. Deben despertar curiosidad o contraste («¿quién escapa antes?»),
  sin clickbait engañoso: lo que promete el título tiene que pasar en el vídeo. Añade 2 alternativos
  para pruebas A/B.
- **Descripción:**
  - Las dos primeras líneas son el gancho: es lo que se ve antes de «Mostrar más».
  - Después, el resumen y las llamadas a la acción: apuesta en comentarios y suscripción.
  - Después, los capítulos, los parámetros y el aviso de que es ficción.
  - Los hashtags van al final, entre 3 y 5.
- **Tags:** 25, de mayor a menor relevancia: primero el formato («simulación», «X vs Y»), luego el tema
  y luego lo técnico («animación 3D», «voxel»).
- **Términos locales:** usa los habituales de cada país. Por ejemplo, «ranking 1 / juara kelas» en
  indonesio, «टॉपर / लास्ट बेंचर» en hindi y «отличники / двоечники» en ruso.
- **Parámetros técnicos:** deben ser los números exactos de `sim.ts`. Explica que la historia principal
  está guionizada y que solo los 100 experimentos salen del modelo con azar: es la verdad y evita
  acusaciones de engaño.

## Capítulos

`localization/chapters.json` guarda `{ "beats": [0, 5, 9, …] }`: el beat donde empieza cada capítulo.
`npm run beats` lista cada beat con su minuto. Reglas de YouTube:
- El primero empieza en 00:00.
- Cada capítulo dura al menos 10 s.
- Hay como mínimo 3.

Si dos partes quedan demasiado juntas, fusiónalas en un solo título, por ejemplo «Semana 130 y año 5: …».
Los tiempos de los capítulos valen para todos los idiomas, porque el doblaje respeta los tiempos del máster.

## Voces (elegidas por parecido al narrador de referencia, `es-MX-JorgeNeural`: masculino, cálido, enérgico)

Para un idioma principal distinto, elige del mismo modo una voz de `edge-tts --list-voices`: preferiblemente masculina, con estilo «Friendly/Positive» o «Passion», y una velocidad base de +12 % a +20 %.

| Idioma | Carpeta | Voz | Velocidad base |
|---|---|---|---|
| en | 01_Ingles | en-US-GuyNeural | +12% |
| es | 02_Espanol | es-MX-JorgeNeural (original) | +20% |
| hi | 03_Hindi | hi-IN-MadhurNeural | +20% |
| pt | 04_Portugues | pt-BR-AntonioNeural | +14% |
| ar | 05_Arabe | ar-SA-HamedNeural | +20% |
| id | 06_Indonesio | id-ID-ArdiNeural | +12% |
| ru | 07_Ruso | piper:ru_RU-dmitri-medium (respaldo) | +10% |
| fr | 08_Frances | fr-FR-HenriNeural | +14% |
| ja | 09_Japones | ja-JP-KeitaNeural | +12% |
| de | 10_Aleman | de-DE-ChristophNeural | +14% |

- **Ruso:** en el Experimento 001, `ru-RU-DmitryNeural` de edge-tts devolvía «No audio received» en la
  mayoría de frases, de forma intermitente y aunque se reintentara. Por eso se usa Piper para TODO el
  ruso: mezclar dos voces en una pista suena mal.
  - El modelo está en `~/tools/piper-voices/ru_RU-dmitri-medium.onnx` (variable `PIPER_VOICES`).
  - Si falta, se descarga de HuggingFace `rhasspy/piper-voices/ru/ru_RU/dmitri/medium` (unos 63 MB) y se
    instala con `pip install piper-tts`. Pide permiso al usuario antes de descargarlo.
  - Antes de dar por perdido a Dmitry, prueba otra vez con edge-tts: puede volver a funcionar.
- **Lista de voces:** `edge-tts --list-voices`.

## Sincronización y frases largas

- **Cómo coloca cada frase:** `localize.py` pone cada frase traducida en el instante en que empieza la
  frase española (`voiceStart` de `timeline.json`). Su hueco termina 0,12 s antes de la frase siguiente.
- **Si no cabe:** la regenera con más `--rate`, hasta +60 %. Lo que falte lo ajusta con `atempo`, que no
  cambia el tono. Nunca corta frases.
- **Límite de calidad:** un `atempo` por encima de ~1,10 ya se nota acelerado.
  - La línea «AUDIO» de cada `metadatos_<cod>.txt` y la salida de `npm run entrega` muestran el máximo por idioma.
  - Si se pasa, condensa esas frases en el JSON: menos palabras, mismo sentido.
  - En el Experimento 001 pasó con hindi y árabe: hubo que condensar 17 y 10 frases y subir su velocidad
    base a +20 %.
- **Resumen del ZIP:** `RESUMEN.txt` incluye una nota automática para cada idioma que tuvo que acelerarse por encima de ×1,06 o que usó Piper.
- **Formato de las pistas:**
  - WAV estéreo a 48 kHz, con la música y los efectos del máster debajo.
  - Volumen igualado al del máster (unos −16 LUFS, pico real ≤ −1,5 dBTP).
  - Longitud fijada a la muestra exacta del vídeo.
- **Subtítulos:** usan los tiempos reales de cada frase colocada. Se parten en trozos de unos 42
  caracteres (22 en japonés) y nunca dejan una palabra suelta en su propio subtítulo.
- **Textos dentro del vídeo:** carteles, fichas y barras van en el idioma principal; los demás idiomas
  solo se localizan en audio y subtítulos. `RESUMEN.txt` ya lo avisa.

## Lección del Exp 009: árabe y ruso se alargan

En el primer pase de `tempos`, el árabe tuvo 48 frases por encima de ×1,10 y el ruso 28 (pt 5, ja 2, fr 1).
Al encargar la traducción, pide para **ar y ru** frases de ~85 % de la longitud hablada del español, y que las
cifras largas («ciento sesenta y siete») vayan en frases cortas. Las frases muy cortas con hueco < 2 s son las
más difíciles: déjalas en 2–3 palabras. Los subagentes pueden condensar a partir de `tempos` (índice 0-based).
