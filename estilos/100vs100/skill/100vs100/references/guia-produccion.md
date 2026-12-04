# Guía de producción: comandos, tiempos y problemas conocidos

Todos los comandos se ejecutan en la carpeta del proyecto, creada con `nuevo_video.py`.
Equipo de referencia: Windows 11, sin GPU dedicada.

## Comandos (`package.json`)

| Comando | Qué hace | Tiempo aprox. |
|---|---|---|
| `npm run preparar` | guion → voz española → línea de tiempo → música y efectos (vídeo + Short) | 2–4 min |
| `npm run beats` | Lista los beats con su minuto (para elegir frames y capítulos) | instantáneo |
| `npm run stills -- 120 900 3000` | Fotogramas de prueba en `out/check/` (`COMP=Short` para el Short) | ~10 s/frame |
| `npm run hoja -- <frames>` | **v2.9.** Hojas de contactos 3×3 en `out/check/hoja_N.jpg` (9 frames por hoja, a 0,5). Úsala en vez de stills sueltos: una imagen en el contexto | ~10 s/frame |
| `npm run hud -- <frames>` | **v2.9.** Franja del HUD a 1080p de cada frame, apiladas en `out/check/hud.jpg` | ~15 s/frame |
| `npm run dev` | Remotion Studio para ver el vídeo en el navegador | — |
| `npm run prueba` | Vídeo completo 1080p muy comprimido para revisar | ~15–18 min |
| `npm run prueba-short` | Short para revisar | ~2 min |
| `npm run master` | Máster 1080p CRF 16, audio 320k | ~35–45 min |
| `npm run short` | Short en máxima calidad | ~4 min |
| `npm run check` | Valida los 10 JSON de `localization/` | instantáneo |
| `npm run loc -- <modulo.py> ...` | Vuelca los textos de cada idioma (módulos `.py` con `D = {...}`) en `localization/<cod>.json` y valida título, nº de frases, tags y capítulos | instantáneo |
| `npm run entrega` | Doblaje de los 9 idiomas no principales, SRT, metadatos, `RESUMEN.txt` y ZIP (la carpeta intermedia se borra) | 5–15 min (más si hay que generar voces) |
| `npm run tempos` | Tras la entrega: lista las frases dobladas que necesitan acelerarse más de x1.10 | ~1 min |
| `npm run verificar` | **v2.9.** Integridad del ZIP, duración de cada pista frente a su vídeo, −16 LUFS ± 1 y `out/` limpio. Imprime solo fallos y una línea `OK · …` | ~2–4 min |

- Lanza los renders y la entrega en segundo plano.
- `npm run voz` y `npm run audio` se pueden ejecutar por separado.
- Detalle de la regeneración:
  - La voz solo regenera las frases cuyo texto cambió.
  - La línea de tiempo se reconstruye siempre: `npm run timeline`.
  - Después de cambiar duraciones (texto o `hold`), vuelve a ejecutar timeline y audio.

**Scripts de revisión (v2.3, con `npx tsx`):**
- `scripts/stats.ts`: imprime `SWEEP_STATS`. Para afinar el modelo, mira `references/ejemplo-experimento-005/diag.ts`
  (media y desviación de cada variante del barrido).
- `scripts/check_guion.ts`: meses siempre crecientes, palabras y duración estimada, repeticiones de
  decorado + isla.
- `scripts/tabla_guion.ts`: escribe `guion_para_aprobar.md` (lo que se presenta en la pausa 1).
- `scripts/frames.ts <beats…>`: da el fotograma central de cada beat para `npm run stills`.
- `npm run stills` acepta `SCALE=0.5` para revisar rápido; junta los JPG en hojas con ffmpeg
  (`hstack`/`vstack`): en este equipo no hay PIL.

## Orden de las dependencias

- **Duración de cada beat:** sale de su voz (`public/audio/voz.json`). Por eso, después de tocar el guion,
  ejecuta primero `npm run guion` y `npm run voz`, y luego `timeline` y `audio`.
- **Compilación:** `src/story/timeline.ts` importa `voz.json` y `voz_short.json`. En un proyecto recién
  creado no existen hasta que se ejecuta `npm run preparar`, así que `tsc` falla antes de ese paso. Es normal.
- **Requisitos de `localize.py`:** necesita `out/video_master.mp4`, `out/short_01.mp4`,
  `public/audio/timeline*.json`, `bed*.wav` y `guion*.json`.

## Localización sin dolor (Exp 004)

- Escribe cada idioma como un módulo Python fuera del proyecto (en el scratchpad): `D = {"code": "fr", "title": ..., "lines": """una frase por línea""", "short": """...""", ...}`.
  Es mucho más cómodo que editar el JSON y `npm run loc` comprueba los recuentos. Ejemplos completos de los
  10 idiomas en `references/ejemplo-experimento-004/localization/`.
- Traduce desde el inglés ya adaptado, no desde el español: es más rápido y evita calcos.
- Expresiones culturales por idioma, no literales («generación de cristal» → id «generasi stroberi»,
  ru «поколение снежинок», ja «ゆとり世代»).
- Después de `npm run entrega`, ejecuta `npm run tempos`. Las frases listadas se condensan (mismo sentido,
  menos sílabas) en su módulo, `npm run loc` y `npm run entrega` otra vez: solo se regeneran las cambiadas.
  En el Exp 004 hubo que condensar 17 frases (hindi llegaba a x1.41; árabe y japonés a x1.28).
- Idiomas que más se alargan respecto al español: hindi, árabe, japonés, ruso. Escribe ya cortas las frases
  de huecos de menos de 2 s.

- Revisa la ortografía y la concordancia de los números escritos con `num()` **antes** de `npm run master`:
  corregir una frase después obliga a regenerar voz, línea de tiempo, audio y el render completo.
  Después de `npm run guion`, ejecuta `python scripts/revisar_numeros.py` (v2.5) y lee la narración entera una vez.

## Problemas conocidos y su solución

- **Chrome se queda sin memoria a mitad del render** («ran out of memory or disk space»):
  - Usa `--concurrency=2`; los scripts ya lo hacen.
  - Borra los temporales `%TEMP%/remotion-*`, `%TEMP%/react-motion-render*` y `%TEMP%/puppeteer_dev*`
    después de cada render.
  - Ten al menos 5 GB libres.
- **Emojis vacíos en pantalla:** usa los iconos SVG de `hud/Icons.tsx` en los `chips`.
- **Fuente pixel ilegible:** Pixelify Sans en negrita dibujaba «2 8 5 S» como «8 8 S S» y la C como una O
  («CHENCHO» → «OHENOHO») incluso a 1080p. Desde la v2.6 `hud/fonts.ts` usa **Jersey 15** (con `sizeAdjust`
  para no mover el diseño) y `npm run stills` renderiza a 1080p por defecto. Revisa igualmente los números del
  HUD recortando y ampliando con ffmpeg: `ffmpeg -i out/check/fN.jpg -vf "crop=300:85:1100:60,scale=900:-1:flags=neighbor" z.png`.
- **Rótulos largos del HUD:** el nombre del grupo (p. ej. «TRABAJADORES») se encoge solo desde la v2.6 para no
  pisar la barra; aun así, mejor 12 letras o menos.
- **Comillas dobles en la tabla del guion:** si un chip o rótulo ya lleva «…», `tabla_guion.ts` ya no añade otras.
- **PowerShell:**
  - `Set-Content` y `Out-File` escriben UTF-8 con BOM. Para JSON usa Python o
    `[IO.File]::WriteAllText(..., UTF8Encoding($false))`.
  - `R` es un alias de PowerShell: no lo uses como nombre de función.
  - Para editar varios archivos es más fiable Bash con un script de Python.
- **ffmpeg y ffprobe:** tienen que estar en el PATH. En el equipo del usuario vienen de WinGet
  (`%LOCALAPPDATA%/Microsoft/WinGet/Links`) y ya están en el PATH; en otros equipos pueden estar en
  `~/tools/ffmpeg-x/ffmpeg-9.1-essentials_build/bin`.
- **Voz rusa (Piper):** `localize.py` busca el modelo en `PIPER_VOICES` o, por defecto, en
  `~/tools/piper-voices` (`ru_RU-dmitri-medium.onnx` + `.onnx.json`). En el Exp 004 la ruta por defecto
  apuntaba a otro PC y la entrega falló en ruso; ya está corregido.
- **Descargar la referencia de YouTube:** con `yt-dlp` pide solo un idioma de subtítulos
  (`--skip-download --write-subs --write-auto-subs --sub-langs <idioma>-orig`); pedir varios da HTTP 429.
- **`npx tsx -e "..."`:** se puede quedar colgado en Windows. Escribe el código en un `.ts` y ejecútalo.
- **Consola de Windows (cp1252):** al imprimir textos con otras escrituras desde Python, usa
  `PYTHONIOENCODING=utf-8`.
- **edge-tts:**
  - Envía el texto a Microsoft; está bien, es el motor que pidió el usuario.
  - A veces falla con «No audio received» en un idioma concreto. `localize.py` reintenta 10 veces y, si
    sigue fallando, se usa Piper para ese idioma (ver `guia-localizacion.md`).
  - La caché está en `localization/cache/<código>/` y hace que repetir una ejecución sea rápido.
- **Voz principal (`gen_voice.py`, v2.4):** reintenta hasta 8 veces si edge-tts corta el audio
  («IncompleteAudio», «No audio received») y guarda cada frase en una caché por contenido
  (`tts_<hash>.mp3`). Insertar o reordenar beats ya no vuelve a generar las frases que no cambian.
- **Python en Windows y rutas:** el Python de Windows no entiende `/c/...` de Git Bash dentro de un script;
  usa `C:/...` o rutas relativas.
- **Comprobar la plantilla de la skill:** no tiene `node_modules`. Copia `src` y `tsconfig.json` a una
  carpeta dentro de un proyecto ya instalado y ejecuta `node ../node_modules/typescript/bin/tsc --noEmit -p .`
  (solo deben fallar los `voz*.json`, que se generan con `npm run preparar`).
- **Capítulos de menos de 10 s:** YouTube los ignora todos. `npm run check` lo detecta; fusiónalos.
- **Personajes tapados por paneles en el Short vertical:** los paneles ya se reubican solos (`useTall()`
  en el HUD). Aun así, revisa fotogramas del Short.

## Verificación antes de entregar

La carpeta `out/Entrega_Final/` se borra al crear el ZIP. Para verificar, descomprímelo en el scratchpad y bórralo al terminar.

```bash
# duración exacta (en muestras) de cada pista frente a su vídeo
ffprobe -v error -show_entries format=duration -of csv=p=0 <descomprimido>/01_MASTER_VIDEO/video_master.mp4
for f in <descomprimido>/02_IDIOMAS/*/audio_*.wav <descomprimido>/03_SHORTS/audios_shorts/*/*.wav; do
  ffprobe -v error -show_entries stream=duration_ts,sample_rate,duration -of csv=p=0 "$f"; done
# volumen (≈ −16 LUFS en todas)
ffmpeg -hide_banner -nostats -i <pista.wav> -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:"
# integridad del zip
python -c "import zipfile; z=zipfile.ZipFile('out/Entrega_Final.zip'); print(len(z.infolist()), z.testzip())"
```

`localize.py` ya comprueba con un `assert` que cada WAV tenga el número exacto de muestras. Aun así,
verifícalo e informa al usuario con números reales. Si no has escuchado el doblaje, dilo: conviene que
alguien lo escuche, sobre todo si se usó Piper.

## Limpieza (el usuario quiere la entrega lo más limpia posible)

- `out/Entrega_Final/` ya se borra sola al crear el ZIP.
- Borra también la carpeta descomprimida que usaste para verificar.
- Borra los temporales de Remotion en `%TEMP%` (`remotion-*`, `react-motion-render*`, `puppeteer_dev*`).
- Borra también las pruebas `out/prueba_baja.mp4` y `out/short_baja.mp4`.
- No borres `localization/cache/`: sirve para regenerar rápido.
- Pide confirmación al usuario antes de borrar algo que no sea temporal.
