# Plataforma de vídeos por estilos · Diseño v0.1

Aplicación local para crear vídeos con IA: el usuario elige un **estilo**, da un **link o un vídeo descargado**,
aprueba el análisis y el guion, revisa una prueba en baja calidad y recibe la entrega final (horizontal, vertical,
idiomas y subtítulos). «100 vs 100» es el primer estilo; se irán añadiendo más, cada uno a partir de una skill.

## Decisiones tomadas (diciembre 2026)

| Tema | Decisión |
|---|---|
| Usuarios | Primero solo el autor en su PC; diseñada desde el principio para repartirla con un instalador. |
| Motor de IA | **El que elija cada usuario en Ajustes, con su cuenta** (2026-12-24): Claude, ChatGPT (Codex), Google Antigravity o Gemini con clave gratis. Ver «Motores de IA». |
| Estilos | Cada estilo = una skill + una ficha `estilo.json`. Añadir un estilo no toca el código de la plataforma. |
| Entrada | Link de cualquier plataforma (YouTube, Instagram, Facebook, TikTok…) o un archivo de vídeo local. |
| Sistema | Windows primero. Mac y Linux, más adelante. |
| Ubicación | `C:\Users\Usuario\Downloads\JOSE\PLATAFORMA`, repositorio propio, separado del canal. |

## Motores de IA

`apps/server/src/motores/`: un archivo por motor (`tipos.ts` define la interfaz común) y `comun.ts` lanza el turno y lee sus
eventos. Orden (`MOTORES`): Claude, Antigravity, ChatGPT, Gemini; en Ajustes se puede poner otra la primera (`datos/motor.json`). Un
proyecto empieza con la primera conectada (`proyectos.motor`) y, si llega a su límite, la siguiente continúa la fase con lo que
haya en la carpeta (`turnoConRelevo`). Si ninguna puede, espera con la que iba. Los estilos con conectores (`mcp__…`) solo usan Claude. Los estilos no cambian:
`modelo` solo lo usa Claude, `esfuerzo` se traduce y `herramientas_permitidas` se convierte en los permisos de cada programa.

| Motor | Programa | Permisos |
|---|---|---|
| Claude | `claude -p` | `--allowedTools` |
| ChatGPT | `codex exec --json` | zona aislada `workspace-write`, sin red y sin la configuración personal; las órdenes del estilo, con la herramienta propia `ordenes-mcp.mjs` (la zona aislada no puede abrir Python ni el navegador) |
| Google Antigravity | `agy --output-format stream-json` | reglas `permissions.allow` solo para esa ejecución |
| Gemini | `gemini --output-format stream-json`, carpeta propia en `datos/gemini` | archivo de política; si el modelo está saturado, sigue con los de reserva |

Con un motor que no es Claude, la instrucción añade a qué equivalen las herramientas que nombran las fases.

## Motor original: Claude Code en modo no interactivo

La plataforma no llama a la API: lanza el programa oficial `claude` que el usuario instaló y en el que inició sesión
con su cuenta, igual que si lo escribiera en una terminal:

```
claude -p "<instrucción de la fase>" --model <opus|sonnet|haiku> --effort <nivel>
       --output-format stream-json --verbose --permission-mode acceptEdits
       --allowedTools "<lista del estilo>" --add-dir <carpeta de la skill>
       [--resume <id de sesión> para responder dentro de la misma fase]
```

- **Una sesión de Claude por fase** (contexto limpio, como `PROTOCOLO.md` v2.10). Entre fases solo pasa
  `ESTADO.md` del proyecto. Dentro de una fase, las correcciones del usuario usan `--resume`.
- El modelo y el esfuerzo de cada fase los fija la ficha del estilo, no la IA.
- La salida `stream-json` se muestra en la interfaz como un chat con el progreso (texto y herramientas usadas).
- **Reglas:** la plataforma nunca lee, copia ni reenvía las credenciales de Claude; solo ejecuta `claude`. Antes de
  repartirla a otras personas, cada una con su propia cuenta, hay que revisar las condiciones de uso de Anthropic.
- **Límites de la suscripción:** si `claude` informa de que se alcanzó el límite de uso, la fase queda en pausa con
  el aviso «reanudar cuando se libere el límite» y un botón para reintentar. Nada se pierde.

## Trabajo pesado: siempre en local

Lo que no necesita razonar lo ejecuta la plataforma directamente, sin gastar mensajes de Claude:

- links con `yt-dlp`: la ficha y, a la vez, los subtítulos y una copia ligera (~360p; solo se mira y se escucha); o copia del archivo local; datos con `ffprobe`;
- extracción de audio y de fotogramas clave con `ffmpeg`; transcripción con Whisper en la GPU si el vídeo no trae
  subtítulos;
- renders (Remotion, three.js), codificación, normalización de volumen, ZIP y verificación.

Una **cola de trabajos** en SQLite controla los recursos: **1 trabajo de GPU a la vez** (RTX 5050, 8 GB de VRAM) y
hasta 8 de CPU (Ryzen 9 5900X, 12 núcleos). Los registros van a archivo y a Claude solo le llega el final filtrado.

## Fases comunes a todos los estilos

| # | Fase | Quién | Pausa |
|---|---|---|---|
| 1 | Entrada: descargar o copiar, `ffprobe`, audio, fotogramas, transcripción | local | — |
| 2 | Análisis del vídeo de referencia → `analisis.md` | Claude (modelo de la ficha) | aprobar o pedir cambios |
| 3 | Guion → `guion_para_aprobar.md` | Claude | aprobar o pedir cambios |
| 4 | Prueba en baja calidad (horizontal y vertical) | Claude + renders locales | ver vídeos y aprobar o pedir cambios |
| 5 | Entrega: alta calidad, idiomas, subtítulos, ZIP verificado | Claude + renders locales | — |

Cada estilo puede saltarse o renombrar fases y decide, en cada una, qué parte es de Claude y qué comandos locales
lanza la plataforma.

## Ficha de un estilo (`estilos/<id>/estilo.json`)

```json
{
  "id": "100vs100",
  "nombre": "100 vs 100",
  "descripcion": "Simulación voxel de dos grupos de 100 personajes compitiendo por una meta.",
  "miniatura": "miniatura.jpg",
  "skill": "skill/",
  "plantilla": "skill/100vs100/template",
  "fases": {
    "analisis": { "modelo": "opus",   "esfuerzo": "high",   "instrucciones": "fases/analisis.md" },
    "guion":    { "modelo": "opus",   "esfuerzo": "high",   "instrucciones": "fases/guion.md" },
    "prueba":   { "modelo": "sonnet", "esfuerzo": "medium", "instrucciones": "fases/prueba.md",
                  "local": ["npm run prueba", "npm run prueba-short"], "recurso": "gpu",
                  "entregables": ["out/prueba_baja.mp4", "out/short_baja.mp4"] },
    "entrega":  { "modelo": "sonnet", "esfuerzo": "medium", "instrucciones": "fases/entrega.md",
                  "local": ["npm run master", "npm run short"], "recurso": "gpu",
                  "verificar": "npm run verificar", "entregables": ["out/Entrega_Final.zip"] }
  },
  "herramientas_permitidas": ["Read", "Edit", "Write", "Glob", "Grep", "Bash(npm run *)", "Bash(npx *)", "Bash(python *)"]
}
```

**Opciones de entrega (2026-12-14):** en cada vídeo el usuario elige formatos (vídeo largo 16:9 y/o Short 9:16),
idioma y voz del narrador (11 idiomas, 2–5 voces con muestra) e idiomas adicionales con lo que lleva cada uno
(audio del largo, audio del Short, subtítulos, metadatos). Se pueden cambiar hasta aprobar la prueba
(`entrega.bloquear_tras`). La plataforma se lo pasa a Claude, lo escribe en `<trabajo>/umbra_opciones.json` para
los scripts de la skill, y en `local` y `entregables` un elemento puede ser `{ "comando"|"ruta": …, "si": … }` con
`horizontal`, `vertical`, `doblaje` o `extras` (`!` niega; lista = todas): solo se fabrica lo elegido.

**Campos genéricos (2026-12-20):** `"entrada": "medio"` (imagen o clip ≤ 10 s en lugar de un vídeo de referencia;
solo copia, `ffprobe` y `vista.jpg`), `"narrador": false` (sin idioma, voz ni idiomas adicionales), `"opciones"`
(campos `seleccion` o `numero` con `por_defecto`, `valores` / `min`, `max`, `unidad`, `sugerencias`; van a
`umbra_opciones.json` → `estilo`, y `si` admite `"<opción>=<valor>"`) y fases sin `modelo` = solo locales (su
«Pedir cambios» vuelve a la última fase con Claude y se repite desde ahí).

**Lo que escribe la IA (2026-12-31):** las instrucciones de una fase pueden acabar con `<!-- umbra escribe: metadatos.json traducciones/{extra}.json -->`
(`{idioma}` = el principal, `{extra}` = uno por idioma adicional, `archivo?horizontal` = solo con esa condición, las mismas de `si`). Si al terminar la IA
falta alguno, está vacío, su JSON no vale o sigue igual que en la plantilla (la de 100 vs 100 trae los textos de otro vídeo), no se lanza ningún comando local y «Reintentar»
vuelve a la IA. Además, si la IA se para sin responder (Antigravity lo hace cuando se le niega una orden), se le pide seguir una sola vez, sin darle permisos
nuevos. Lo declaran todos los estilos, en las fases donde la IA escribe archivos con nombre fijo.

**Añadir un estilo** = copiar su skill en `estilos/<id>/skill/`, escribir `estilo.json`, una miniatura y las
instrucciones breves de cada fase. La plataforma lo muestra solo en la galería del inicio.

## Interfaz (web local en `http://localhost:4317`, en español)

1. **Inicio:** empezar y los totales. La barra lleva a Inicio, **Proyectos**, Estilos, Tendencias, Publisher, Voces, Personas (solo el dueño) y Ajustes;
   en el celular van los mismos ocho, solo con icono (2026-12-27). **Proyectos:** todos los vídeos, con sus fases, filtros y Borrar.
2. **Nuevo vídeo:** pegar un link o arrastrar un archivo; título opcional; «Qué quieres que fabrique» (formatos,
   idioma y voz con muestras, idiomas adicionales del ZIP con «Escoger todo»).
3. **Proyecto:** línea de fases con su estado; panel de la fase actual (progreso de Claude, documentos para aprobar,
   reproductores de la prueba); botones **Aprobar** y **Pedir cambios** (con cuadro de texto); al final, descarga
   del ZIP.
4. **Voces:** catálogo con filtros y «Clonar mi voz» (ver «Voces»).
5. **Ajustes:** herramientas detectadas (`claude` con sesión iniciada, `node`, `ffmpeg`, `yt-dlp`, `python`, GPU),
   carpeta de proyectos y espacio libre.

### Diseño visual (2026-12-26)

Estilo Apple «Liquid Glass», elegido por el usuario pieza a pieza. Sustituye al de 8 bits.

- **Dónde está:** `apps/web/src/estilos.css` (lo comparte la web; lo suyo, en `apps/nube/web/src/nube.css`) y `apps/publica/sitio/estilo.css`. Sin Tailwind ni librerías de componentes.
- **Claro y oscuro:** `tema.ts` pone `data-tema` en `<html>`; automático o a elegir en Ajustes (web: Cuenta).
- **Legibilidad (regla):** todo título, texto y control lleva color propio del tema, nunca heredado. Texto 4,5:1, también sobre las miniaturas.
- **Navegación:** barra flotante abajo con píldora azul que se desliza. **Botones** de cristal: azul el principal, rojo el que borra. **Interruptores** que se pulsan o se arrastran: verde con ✓, gris con ×.
- **Desenfoque** solo en la barra, los pies de tarjeta y las ventanas, para que vaya fluido. Las ventanas se dibujan en `body` (un padre con desenfoque las descolocaría).
- **Letra** Inter, incluida en el proyecto. **Movimiento** elástico y corto; se apaga con «reducir movimiento».

## Arquitectura técnica

- **Node + TypeScript** en todo: Remotion ya exige Node, así que no se añade un segundo entorno.
- Servidor **Hono**, interfaz **React + Vite**, base de datos **SQLite** (`better-sqlite3`), eventos en vivo
  por SSE.
- Procesos hijos para `claude`, `yt-dlp`, `ffmpeg` y los comandos de cada estilo.
- Distribución futura: instalador Inno Setup con Node portátil, `ffmpeg` y `yt-dlp`, y un asistente que comprueba
  que Claude Code está instalado y con sesión iniciada. Ventana de escritorio con Tauri, opcional.

```
PLATAFORMA/
├─ apps/
│  ├─ server/src/
│  │  ├─ claude/      # lanzar `claude -p`, leer stream-json, --resume, detectar límites de uso
│  │  ├─ jobs/        # cola SQLite, recursos GPU/CPU, logs a archivo, resumen final
│  │  ├─ ingest/      # yt-dlp, copia local, ffprobe, audio, fotogramas, Whisper
│  │  ├─ estilos/     # cargar y validar estilo.json
│  │  ├─ proyectos/   # crear proyecto desde la plantilla del estilo, ESTADO.md, fases
│  │  └─ api/         # rutas HTTP y SSE
│  └─ web/src/        # React: inicio, nuevo vídeo, proyecto, ajustes
├─ estilos/
│  └─ 100vs100/       # estilo.json, miniatura.jpg, fases/*.md, skill/ (copia de skill-100vs100)
├─ proyectos/         # un proyecto por vídeo (no va al repositorio)
├─ installer/
└─ DISEÑO.md
```

## Plan del MVP

1. Base del repositorio: monorepo con `apps/server` y `apps/web`, comprobación de herramientas (pantalla Ajustes).
2. Lanzador de `claude -p` con `stream-json` y `--resume`; prueba con una instrucción simple y con un límite simulado.
3. Cola de trabajos local con recursos GPU/CPU y logs; prueba con un `ffmpeg` real.
4. Fase de entrada: link con `yt-dlp` (las 4 plataformas) y archivo local; audio, fotogramas y transcripción.
5. Estilos: cargador de `estilo.json` y el estilo `100vs100` (fases adaptadas desde `PROTOCOLO.md`).
6. Motor de fases: pausas, Aprobar / Pedir cambios, `ESTADO.md` entre fases, entregables.
7. Interfaz completa y una prueba de punta a punta con un vídeo real de 100 vs 100.
8. Después del MVP: instalador, segundo estilo, Tauri.

## Fuera del MVP

Ollama u otros modelos locales, Mac y Linux, varios usuarios en la misma PC. (La publicación en YouTube ya no: ver «Publisher».)

## Estilo «Positive Music» (diseño aprobado 2026-12-20)

Vídeos de 1 a 8 h de música relajante y sonidos de la naturaleza para dormir, estudiar, meditar o spa, sobre un
bucle de imagen de ≤ 5 s. Referencia: canal @positivehealingmusic-s8w (≈ 1 h 30, piano + fuentes de bambú).
Principio: **el trabajo largo nunca se renderiza**. Se codifica una vez un bucle de vídeo de 5 s y un bucle de audio
de ~3 min; las horas se arman repitiéndolos. Claude interviene una sola vez, con haiku. Sin Blender ni Remotion.

**Decisiones del usuario:** id `positive-music`, solo vídeo largo 16:9, sin narración; música + naturaleza o solo
naturaleza (se elige en cada vídeo); biblioteca local libre llenada con Freesound CC0; el usuario sube la imagen
o el clip; duración elegida en cada vídeo; haiku elige la mezcla y escribe el SEO; fases Preparar → Prueba 1 min → Entrega.

**Cambios genéricos en la plataforma** (excepción aprobada a «añadir un estilo no toca el código»; sirven para
cualquier estilo futuro y no cambian 100 vs 100 ni Animatomía):
1. `"entrada": "medio"` en estilo.json: Nuevo acepta una imagen (jpg/png/webp) o un clip (mp4/mov/webm ≤ 10 s) en
   lugar de un link; la entrada común solo copia el archivo y hace `ffprobe` (sin audio, fotogramas ni transcripción).
2. Fases solo locales: una fase sin `modelo` ni `instrucciones` ejecuta únicamente sus comandos `local`. Si en ella
   se pide un cambio, el comentario va a la última fase con Claude y se repite desde ahí.
3. Opciones propias del estilo: `"narrador": false` oculta idioma, voz e idiomas extra, y `"opciones"` declara campos
   simples (selección o número) que la web muestra en «Qué quieres que fabrique» y que se guardan en
   `umbra_opciones.json` → `estilo`. Para Positive Music: `duracion` (1 h, 1 h 30, 2 h, 3 h, 8 h o minutos a medida),
   `musica` (reparto música / naturaleza en %, ver paso 4) y `objetivo` (dormir, estudiar, meditar, spa).
4. Ajustes: campo «Clave de la API de Freesound». La escribe el usuario y se guarda en `datos/` (fuera de git).

**Biblioteca de sonidos** `datos/sonidos/<categoría>/` + `catalogo.json` (id, categoría, duración, licencia, autor,
url, sonoridad). Categorías (solo naturaleza desde el paso 4): lluvia, arroyo, río, cascada, fuente, bambú, olas, tormenta suave,
pájaros, bosque, viento y fuego. `estilos/positive-music/scripts/freesound.mjs` busca por categoría con el filtro `license:"Creative Commons 0"`
y descarga la vista previa HQ (mp3 128 kbps de la API con clave simple; el original exigiría OAuth). También cataloga los
archivos que se dejen a mano en esas carpetas. Se llena una vez y luego se amplía cuando haga falta.

**Fases**
| Fase | Quién | Qué hace | Pausa |
|---|---|---|---|
| Entrada | local | copia la imagen o el clip y hace `ffprobe` | — |
| Preparar | haiku (esfuerzo bajo) + local | haiku lee las opciones, un resumen del catálogo y la imagen a 480 px → `mezcla.json` (pistas, volúmenes) y `metadatos.md` (título, descripción, etiquetas). Luego, en local: `bucle_video.mjs` y `bucle_audio.mjs` | aprobar `metadatos.md` |
| Prueba 1 min | local (CPU) | `prueba.mjs` → `out/prueba_1min.mp4`, que incluye las uniones de los dos bucles | ver y aprobar |
| Entrega | local (CPU) | `montar.mjs` → `out/<título>.mp4` + `miniatura.jpg` + `metadatos.txt`; verifica la duración con `ffprobe` (±1 s) | — |

**Técnica**
- Bucle de vídeo: se normaliza a 1920×1080 y 30 fps. Una imagen se anima por código (zoom lento de ida y vuelta,
  brillo suave). Un clip que no empalma se funde con un fundido de 1 s del final sobre el inicio. Se codifica una vez
  en H.264 (CRF 20, GOP = duración del bucle) → `bucle.mp4`.
- Bucle de audio: se mezclan las pistas de `mezcla.json` en un bloque de 3 min + 10 s. Los últimos 10 s se funden
  sobre el inicio (`acrossfade`) para que el final empalme con el principio. Se normaliza la sonoridad
  (-18 LUFS; -22 si el objetivo es dormir) → `bucle.wav`.
- Montaje: el vídeo se repite **sin recodificar** (concat demuxer, `-c copy`). El audio se repite a nivel de PCM y se
  codifica una vez en AAC de 192 kbps: así no hay clics en las uniones, y una hora tarda unos segundos. Se usa
  `+faststart`. Tamaño aproximado: unos 1,5–2 GB por hora a 3–4 Mbps.
- Coste en tokens: una llamada de haiku por vídeo (unos miles de tokens), más una por cada «Pedir cambios».

**Pasos de implementación** (un commit por paso):
1. ✔ Plataforma: entrada `medio`, fases solo locales, opciones del estilo y `narrador: false`, con pruebas (`test/medio.test.ts`).
2. ✔ Biblioteca: clave y botón «Descargar / Ampliar» en Ajustes (8 por categoría, CC0, ≥ 60 s, vista previa HQ),
   módulo de plataforma `apps/server/src/sonidos/biblioteca.ts` (no un script del estilo) y `catalogo.json`;
   `test/sonidos.test.ts` con un Freesound falso, y `--real` para 1 búsqueda + 1 descarga con la clave del usuario.
   **Criterio vigente (2026-12-22):** estéreo, ≥ 4 estrellas, ≥ 10 votos, 60–600 s, los más descargados primero y con una
   palabra de la categoría en el nombre (`requerir`), más las exclusiones. Si una categoría no llega, se avisa. Los sonidos
   que no cumplían están en `datos/sonidos_anteriores/`. Motivo: el criterio anterior no miraba la valoración.
   **Mezcla vigente (2026-12-22):** una grabación de base + un detalle suave como mucho; cada una sin zumbido grave
   (80 Hz; tormenta, 35 Hz) e igualada en sonoridad antes de sumar; limitador de picos (≤ 8 dB). Antes se sumaban tres sin
   igualar y la más fuerte tapaba a las demás («suena horrible»).
   Criterio anterior (2026-12-20): **relevancia** (`sort=score`) + **exclusiones** por palabras en el
   nombre y las etiquetas (comunes: golpes, voces, tráfico, terror, fx; en naturaleza, nada musical; y propias de cada
   categoría). Una categoría puede tener varias búsquedas: Bambú usa también «zen garden water», «japanese garden water»,
   «shishi odoshi» y «water trickle». Prueba real: las 13 categorías dan ≥ 8 sonidos válidos.
3. ✔ Estilo (`estilos/positive-music/`): `estilo.json`, miniatura, `fases/preparar.md`, `skill/positive-music/SKILL.md`
   (reglas de mezcla y metadatos) y `scripts/` (`sonidos.mjs` → `sonidos_disponibles.md` al crear el proyecto;
   `bucle_video.mjs`, `bucle_audio.mjs`, `prueba.mjs`, `montar.mjs`, `verificar.mjs`). Opciones añadidas a petición
   del usuario: **idioma del título y la descripción** (en, es, pt, fr, de, it, hi, ja) y **«Si subes un clip»**
   (ya en bucle / fundir 1 s). Imagen: bucle de 5 s con zoom de ida y vuelta del 3 %. Entrega con nombre fijo
   `out/video.mp4` + `out/miniatura.jpg` + `out/metadatos.txt` (con los créditos de Freesound). Los comandos
   `preparar` del estilo admiten `{estilo}`. Prueba real con ffmpeg: `test/positive-music.test.ts` (4 min en 2 s).
4. ✔ Primer ajuste tras la prueba del usuario (2026-12-21). La prueba sonó mal: las categorías de música de
   Freesound (piano, pads, cuencos) son grabaciones de aficionado y la mezcla quedó como «un aire sin sentido».
   Decisiones del usuario: **naturaleza al frente, el agua primero**; música generada en local con **ACE-Step 1.5**
   (MIT, en `datos/ace-step`, fuera de git; RTX 5050 de 8 GB con `offload_to_cpu`); se **quitan** las categorías de
   música de Freesound y se añaden **Arroyo** y **Cascada**; el % de música lo elige el usuario en cada vídeo con un
   campo genérico nuevo **`"tipo": "reparto"`** (deslizador 0–100 + barra partida animada, opción A elegida; 0 % =
   100 % naturaleza, no se genera música). La opción `audio` desaparece (`musica` la sustituye; los proyectos viejos
   con `audio: naturaleza` cuentan como 0 %).
   - `scripts/musica.mjs` (+ `musica_ace.py`): haiku escribe `mezcla.json → musica.texto` (en inglés); se generan
     270 s (ACE-Step compone como una canción: intro suave, cuerpo, final) y se recorta la ventana de 190 s más estable
     del cuerpo. ~3 min por vídeo (carga 30 s + generación ~140 s). Se reutiliza si la descripción no cambia.
   - `bucle_audio.mjs`: bus de naturaleza y bus de música igualados en sonoridad y repartidos con el % (25 % → la
     música ~9,5 dB por debajo). Preparar pasa a `recurso: gpu`. `metadatos.txt` añade «Música generada con IA (ACE-Step)».
   - El clip del usuario (10,5 s) funciona tal cual; el proyecto de la prueba fallida se borró y no se pudo ver la causa.
5. Prueba de punta a punta desde Umbra con el clip del usuario (repetir). La de 1 h, con su permiso.

## Estilos «Stickman» (diseño aprobado 2026-12-22)

Integra la skill MIT `doorlessai/stickman-video-director` (commit fijado en `scripts/instalar_stickman.py`). El usuario
prueba cada estilo desde Umbra, no desde el chat.

**Decisiones del usuario:** por tandas; una sola tarjeta «Stickman» en la galería; imágenes de la tanda 2, **a mano en Google Flow**
(gratis; sustituye al generador local); los estilos A los hace todo Umbra y entregan el vídeo final, sin pasos manuales; cada estilo se configura como los
demás (duración, idioma, voz, formatos, idiomas adicionales).

1. ✔ **Tanda 1:** base común + B9 (pizarra), B7 (píxeles), B3 (televisión antigua) y B10 (escenas de la vida). Se dibujan con
   código, sin servicios de imagen.
2. **Tanda 2:** ✔ B8 (mitología griega), en 3D y sin imágenes a mano. Después, B1, B2, B4, B5 y B6: decidir en cada uno si va en 3D o con la fase «Imágenes».
3. **Tanda 3:** A1–A10. Necesitan clips de vídeo: decidir con el usuario entre modelo local y servicio de pago.

**Plataforma (genérico):** `"entrada": "idea"` (tema, guion, link o vídeo); `"grupo"` + `estilos/grupos.json`; `"skill": "{datos}/…"`
con `"instalar"` (la orden que se muestra si falta). Las rutas de plantilla y fases pueden apuntar a `../_comun/…`.

**Fases:** Guion (Claude escribe `guion.json`; la voz real mide los tiempos) → Prueba en baja (Claude escribe `escenas.py` y
mira hojas de fotogramas) → Entrega. Cada estilo aporta `kit.py`, `ESTILO.md` y `ejemplo_escenas.py`; el resto está en
`_comun/stickman/plantilla/motor` (voz edge-tts, render en paralelo, mezcla, doblaje, ZIP y verificación).

**Imágenes a mano (genérico, `fases.<id>.imagenes`):** la fase termina con una lista (`lista`: id, título, tipo, formato, prompt,
referencias) y la web muestra cada prompt para copiar, sus referencias y un hueco donde soltar el resultado. `al_subir` revisa y
prepara cada imagen (o dice por qué no sirve) y deja `resultado` con la huella del prompt: si el prompt cambia, se avisa. No se
continúa hasta tenerlas todas; se pueden cambiar hasta aprobar la prueba y «Rehacer» la repite sin Claude. Sin API: Flow no tiene
una oficial, la de Gemini cobra por imagen y automatizar la web arriesga la cuenta del usuario. En Stickman, los personajes se
piden en láminas de 1–4 poses sobre magenta; `motor/imagenes.py` recorta y separa. `estilo_imagenes.json` de cada estilo tiene
los textos y las láminas de referencia. Hoy no la usa ningún estilo de la galería; la mantiene probada `apps/server/test/estilo-imagenes`.

**Idiomas:** con narrador, cada idioma adicional lleva audio doblado y .srt, encajados en los tiempos del original. Sin narrador
(B10 por defecto) lleva su propio vídeo con el texto traducido. Los rótulos dibujados en las escenas no se traducen.

### Ajustes tras probar B8 (2026-12-22)
- **Ritmo de imágenes:** en los estilos con imágenes a mano se eligen los *segundos por imagen* (2–10, por defecto 3) y Umbra enseña el total
  y los días de Flow gratis. En `estilo.json`, un campo `numero` con `total` (`de`, `nombre`, `al_dia`). El motor exige entre el 85 % y el 100 %.
- **Movimiento real:** el usuario descarta las imágenes quietas para B8 y elige **personajes 3D animados** hechos en Blender (esqueleto por
  código, contorno negro y color plano, cámara y luces reales), sin trabajo a mano. Aprobó la prueba de 30 s («integrarlo»).

### Estilos 3D (B8, 2026-12-22)
- **Quién hace qué:** Claude escribe `escenas.py`, que se ejecuta dentro de Blender (`pintar.py`), una vez por formato: `PLANOS`, `EFECTOS`, `MUSICA`, `ROTULOS`.
  `mundo.py` (del estilo) da personajes, gestos, objetos, 7 lugares, 6 cielos y 19 tomas de cámara; `kit.py` es su guía. `estudio3d.py` (común) reparte el render
  en 2–3 procesos, sigue donde iba si se corta, y añade el acabado y los subtítulos por palabra. El resto del motor no cambia.
- **Ganchos:** `ESTILO.md` obliga a empezar por el clímax, rebobinar, un plano cada 1,5–2,5 s, un giro cada 5–8 s, silencio en el clímax y pregunta final. La historia
  sigue seis piezas (gancho, quién, obstáculo, una sola regla, tentación, caída); cada línea puede llevar `tono`, que cambia de verdad la voz.
- **Sonido automático:** `Montaje.sonido()` recorre la escena sin dibujarla y apunta pasos, alas y transformaciones en su instante; `ambiente_sonoro` pone mar,
  viento, fuego, pájaros o tormenta. `pista_efectos` mezcla todos en un WAV estéreo, así que caben cientos.
- **Imagen:** `Congela` + ficha de presentación, líneas de velocidad, impacto, gris, desenfoque de cine, caras con sonrisa, dientes, lágrimas y sudor; aire y pájaros en todos los planos.
- **Avisos automáticos** en la hoja: planos largos, primer corte tardío, nadie en cuadro, decorado o personaje que tapa, mano que no llega, toma repetida, pocas tomas distintas, pocos efectos, música que no para. Imagen vacía → error.
- `"fps"` en `estilo.json` (24 en B8; 30 si falta). Los efectos de `sonidos.py` los genera el motor: sin licencias.

## Voces (2026-12-22)

- **Catálogo:** `src/voces/catalogo.json`, 118 voces de edge-tts de los 11 idiomas. Tono, ritmo y entonación se **miden** en el audio
  (`scripts/catalogo_voces.py` lo regenera), porque Microsoft describe casi todas igual. Página `#/voces`: filtros, favoritas y frase propia.
  El mismo componente sirve para elegir el narrador; ahí salen antes las recomendadas (`IDIOMAS`) y las clonadas.
- **Clonación:** VoxCPM2 (Apache 2.0), en local. Se eligió entre tres: habla los 11 idiomas, da 48 kHz y usa 5,8 GB de tarjeta. Descartados
  Chatterbox V3 (sin indonesio) y Qwen3-TTS (sin hindi, árabe ni indonesio); XTTS-v2 no permite uso comercial. Se instala aparte:
  `python scripts/instalar_clonacion.py` → `datos/voces/{entorno,voxcpm2}`.
- **Grabación:** 30 s leídos en la web o un archivo. Se miden ruido, volumen y saturación, y solo se guardan los mejores ≤ 20 s con su texto
  (`datos/voces/clones/<id>`, fuera de git). Hace falta confirmar que la voz es propia o hay permiso. No se borra una voz que use un proyecto.
- **Motor:** `src/voces/motor.ts` mantiene abierto `scripts/clonar.py`, que atiende de una en una; se cierra a los 90 s sin uso o si un trabajo
  de GPU de la cola necesita la tarjeta. Whisper comprueba cada frase (hasta 3 intentos) y da los tiempos por palabra; el ritmo se frena
  hasta el de la grabación original.
- **Narrador:** la voz es `clon-<12 hex>`. Los generadores de cada estilo, si la ven, llaman a `scripts/umbra_clon.py` (`UMBRA_SCRIPTS`,
  `UMBRA_URL`), que pide el audio a Umbra. Con otra voz no cambia nada. Los doblajes siguen con Microsoft. Un estilo nuevo con narrador
  necesita ese mismo desvío.

## Actualizaciones (2026-12-24)

- `version.json` es la versión publicada. Para publicar otra: subir el número y las novedades (en lenguaje sencillo), pasar la prueba de Mac (rama `mac`), `git push` a master y desplegar `apps/nube`. Sin subir el número, nadie recibe el cambio.
- `apps/server/src/actualizar.ts` la compara con la de GitHub cada hora, descarga el paquete en `datos/actualizacion/nueva`, espera a que no haya vídeos, trabajos ni voces en marcha y se cierra.
- `iniciar.cmd` / `iniciar.command` llaman entonces a `scripts/aplicar.mjs` (el de la versión nueva) y vuelven a abrir Umbra. Copia lo que cambia, borra solo lo que vino con la versión anterior y nunca toca `datos/`, `proyectos/` ni lo añadido por la persona. Después pone al día yt-dlp, voces y estilos.
- Si falla la instalación, se cierra la ventana a medias o la versión nueva no abre, vuelve sola a la anterior y lo cuenta.
- Con `.git` (el PC del dueño) no se descarga nada: si hay commits nuevos, el botón solo vuelve a abrir Umbra.
- Botón en Ajustes de Umbra y en la Cuenta de la web o el celular. El dueño ve la versión de cada uno, sin poder cambiarla.
- Las Umbra anteriores a la 1.1 no tienen botón: la primera vez se actualizan a mano.
- **Cierre inesperado** (2026-12-30; `scripts/cierre.mjs`): si Node se cierra por un fallo interno (p. ej. 3221226505), el lanzador lo anota en `datos/cierres.log` (hora, código,
  memoria libre y fases y trabajos en marcha, sin textos de los vídeos) y reabre Umbra, tres veces como mucho en media hora. No retoma vídeos: esperan a «Reintentar».

## Publisher: publicar en YouTube (diseño aprobado 2026-12-26)

El paso que sigue a la creación: con el vídeo terminado, se elige canal y fecha, y Umbra lo sube y lo programa. Solo con la API oficial
(YouTube Data API v3 + OAuth); nunca automatizando YouTube Studio. Desde el PC y el celular, para el dueño y sus conocidos. TikTok, después.

**Decisiones del usuario**
- Sección «Publisher» con **Por publicar, Calendario y Canales**; la cola y el historial van dentro. En español.
- **Publicar:** todo en una página (canal, fecha, textos ya rellenos, miniatura, idiomas, declaraciones).
- **Calendario:** mes (con los pendientes al lado para arrastrarlos) y semana con una fila por canal; un botón cambia de uno a otro.
- **Horario fijo de cada canal** (aprobado 2026-12-28): horas y días, y si es para largos, Shorts o los dos. Al publicar, «Siguiente hueco» viene elegido; «Repartir» puede llenar los huecos y
  el calendario enseña los libres con línea de puntos. No hay cola aparte: cada vídeo lleva su fecha normal de YouTube, y un hueco está ocupado si ya hay uno de ese canal a esa hora. Por eso, al quitar
  un vídeo, su hueco queda libre y los demás no se mueven; cambiar el horario tampoco mueve lo programado. Un hueco sin vídeo se queda vacío. El horario se guarda en el PC; el celular lo cambia con una orden.
- **Miniatura:** un fotograma propuesto o una imagen del usuario.
- **Fecha:** si se elige, `publishAt` va en la propia subida y el PC se puede apagar al terminarla. Si no, una hora después de que YouTube
  termine de procesar, con el PC encendido hasta que quede programado. Se sube en privado, salvo «Subir en oculto» (2026-12-26): lo ve quien tenga el
  enlace y la fecha se le pone después; al ponerla pasa a privado hasta ese día, porque YouTube solo programa vídeos privados.
- **Idiomas:** título y descripción (`localizations`) y subtítulos (`captions.insert`), automáticos. Los **audios**, a elegir en cada vídeo:
  - *Un solo vídeo, con ayuda:* la API no tiene cómo añadir pistas de audio. Umbra abre el vídeo en YouTube Studio y la carpeta de audios; la
    persona los añade y lo marca. El canal necesita las funciones avanzadas, y hay que quitar antes el doblaje automático de ese idioma.
  - *Un vídeo por idioma:* Umbra une vídeo y audio con ffmpeg y sube cada uno al canal elegido, sin pasos a mano.

**Permisos y privacidad**
- Cada canal se conecta una vez, en el PC (OAuth de aplicación de escritorio, `127.0.0.1`, PKCE y `state`). Una conexión = un canal: en la misma cuenta
  de Google puede haber varios. El celular solo manda órdenes; el PC las ejecuta cuando está encendido.
- El permiso se guarda **cifrado en el PC de cada persona** (DPAPI en Windows, Llavero en Mac). Nunca va a la web, al navegador, a los registros ni a una IA.
- Alcance `youtube.force-ssl` (programar y subtítulos lo exigen). También permite borrar vídeos: Umbra no tendrá esa función.
- Cada persona ve solo sus canales y publicaciones; el dueño de la web tampoco ve los de los demás.
- Antes de subir se confirma: derechos, contenido para niños y contenido sintético. Al desconectar un canal se revoca y se borran sus datos.

**Límites de Google (comprobados en su documentación el 2026-12-26)**
- Por proyecto y entre todos: 100 subidas al día, y aparte 10.000 unidades: subtítulo 400, miniatura 50, cambio de fecha 50, consulta 1. Unos 25 subtítulos al
  día en total: los que no quepan esperan en cola al día siguiente.
- Sin verificar la aplicación: aviso al conectar y 100 personas en total. En modo «Testing» el permiso caduca a los 7 días: hay que pasarla a producción.
- Desde el 2026-11-02 una aplicación sin verificar puede publicar en público. Hace falta una página pública de privacidad y condiciones con un contacto.

**Pasos** (un commit por paso; parar antes de tocar Google, la web publicada o un canal real)
1. ✔ Diseño de las pantallas.
2. ✔ Proyecto de Google Cloud, con el usuario, y página de privacidad y condiciones (`apps/publica`: Worker aparte, solo archivos, porque la web está cerrada con
   Access). La credencial de escritorio va en `datos/youtube-app.json`, nunca en el repositorio, que es público; la web se la da sola a cada PC
   conectado con la cuenta activa que no la tiene (secreto `YOUTUBE_APP`, en `/api/nodo/sync`; aprobado 2026-12-26). Nunca llega al navegador ni al celular. Desde ese día la
   aplicación está «En producción» en Google: cada persona conecta sus canales sin que el dueño apruebe correos.
3. ✔ Canales: conectar varios, desconectar; Windows y Mac (en Mac, sin probar). El permiso va cifrado en la base (AES-256-GCM) y su llave la guarda
   DPAPI o el Llavero (`cofre.ts`). Un canal que lleva 7 días sin permiso se olvida solo.
4. ✔ Subida: reanudable, sin duplicados, miniatura, textos traducidos y subtítulos; largos y Shorts (falta la prueba real). Miniatura y subtítulos van cuando
   YouTube termina de procesar (los Shorts lo exigen): **para eso el PC debe seguir encendido** aunque el vídeo ya lleve su fecha. Los textos salen de la entrega
   (tres formatos, ver `material.ts`), con los créditos de música. Si no se sabe si el último trozo llegó, pregunta en vez de repetir.
5. ✔ Programación y calendario en el PC; repartir varios vídeos; los dos modos de audio (falta la prueba real). Se elige siempre: fecha, cuanto antes o dejar
   en privado. Si la fecha pasa antes de empezar a subir, no se publica: pide otra. La fecha no se cambia mientras sube, porque viaja al empezar. El estado de
   cada vídeo se pone al día con YouTube al abrir y cada 6 horas (cumple los 30 días de la página de privacidad). Un vídeo por idioma no repite sus textos
   como traducción en el original; la imagen es la misma, con las letras del idioma original.
6. ✔ Celular, con avisos. Son las mismas pantallas del PC (`RutaPublisher.tsx`); `lugar.ts` cambia lo que es distinto. El PC manda a la web
   nombres de canal, títulos, fechas, estados y miniaturas pequeñas; la web le deja órdenes de una lista cerrada, que caducan a los 2 minutos y se hacen una vez como mucho.
   Conectar o quitar canales y añadir audios, solo en el PC. Avisa al quedar programado o subido, al publicarse, si falla y si hay que volver a conectar un canal.
7. Prueba real con un vídeo privado (con permiso) y versión nueva para todos.

## El celular, igual que el PC (2026-12-27)

El celular sirve para seguir creando vídeos: tiene los mismos apartados y las mismas pantallas que el PC, que es quien trabaja.

- **Una sola versión de cada pantalla:** Estilos, Nuevo, Tendencias, Voces y Publisher son las de `apps/web`. Solo cambia `apps/nube/web/src/lugar.ts`,
  que dice de dónde sale cada cosa. Lo que se mejora en el PC mejora en el celular.
- **Al instante, sin preguntar al PC:** estilos, voces, idiomas y la lista de proyectos, que el PC deja en la web cuando cambian.
- **Preguntando al PC** (Tendencias, muestras de voz, documentos): `src/pantallas.ts` deja un pedido `umbra` y el PC lo contesta. El PC escucha en
  `/api/nodo/espera`, así que suele tardar menos de un segundo. La respuesta se borra al leerla. Con el PC apagado se ve lo guardado y se avisa.
- **Lista cerrada:** `atenderPantalla` (`conector.ts`) solo acepta las rutas de `PERMITIDO` y quita las carpetas del PC de las respuestas. Conectar cuentas,
  claves e instalar programas no están: se hacen en el PC.
- **Todo Umbra (2027-01-02):** también Casting, Productos, Oficina, Limpieza, clonar la voz y borrar proyectos. Los archivos viajan a trozos
  (`/api/subir`, `/api/bajar`) y lo que tarda se empieza y se pregunta por su número (`/api/tareas/<id>`): `apps/server/src/nube/tareas.ts`.
- **Manda el PC:** en cada vuelta cuenta todos los vídeos que sigue (`enlazadas`) y la web borra los que ya no existen en él.
- **Proyectos empezados en el PC:** al abrir uno en el celular se enlaza (`seguir`, `adoptar`) y se sigue desde ahí. Es privado: el administrador no lo ve.
- **Solo en el PC:** los estilos que piden imágenes o clips propios.

## Tendencias: buscar canales de referencia (diseño aprobado 2026-12-27)

Sección propia para encontrar canales de YouTube que destacan, sobre todo faceless y en otros idiomas, y partir de ellos. Método basado en la
skill «Juano.IA» del usuario. El PC hace el trabajo; también se usa desde el celular. El CTR ajeno no es público: se usa cuánto destaca un vídeo frente a la mediana de su canal.

**Recorrido:** buscar → canales → estudiar → ideas → rehacer el vídeo con cambios → Estilos → crear.

**Partes** (un commit por parte; el usuario prueba cada una)
1. ✔ Buscar canales y guardarlos.
2. ✔ NexLev y vidIQ, de las dos formas: botón en Ajustes y conector de la IA de cada persona. Probado con cuentas reales (2026-12-27).
3. ✔ Estudiar un canal, comparar su nicho por idiomas, ideas con la IA y desmontar un vídeo para rehacerlo con cambios (decidido 2026-12-27).
4. ✔ Gemini ve el vídeo entero por su enlace, y se elige qué IA analiza cada vídeo (2026-12-27).

**NexLev y vidIQ** (`fuentes.ts`)
- Umbra se da de alta sola en cada servicio y la persona da el permiso en su web (OAuth, PKCE, `state`). Las direcciones están fijas en el código y no se
  siguen redirecciones. El permiso va cifrado (`publisher/cofre.ts`) y se renueva solo; si lo retiran, se pide conectar otra vez.
- Se habla con ellos por MCP y solo se usan las herramientas de la lista `herramientas` de cada uno.
- **NexLev** da candidatos: una consulta por búsqueda para todos los idiomas y hasta 2 canales más en cada uno. Cuánto destacan lo mide Umbra. No dice
  cuántas consultas quedan: las cuenta Umbra (gratis, 5 al día; se renuevan a las 00:00 UTC) y si NexLev dice que no hay más, se dan por agotadas.
- **vidIQ no se usa al buscar** (decidido 2026-12-27, porque gasta créditos): analiza el canal que elige la persona (`analisis.ts`), 10 créditos: crecimiento
  de 30 días y lo que habrá ganado su mejor vídeo. Lo del mes es ese pago por vista aplicado a las vistas del mes: con Shorts sale de más, y se avisa.
- **Modos:** Automático (NexLev y, si no aporta o no quedan consultas, segunda ronda de la IA), Solo mi IA (siempre dos rondas) y A mi gusto. La segunda
  ronda (`masConsultas`) mira lo encontrado y escribe otras búsquedas. Se elige qué IA trabaja; si se agota, sigue la siguiente y se avisa.
- «Usarlo también en tu IA» abre una ventana con la orden oficial (`claude mcp add` y `login`, `codex mcp add`). Es otro permiso y lo guarda la IA.
  Antigravity y Gemini: sin botón, porque esos servicios no explican cómo se hace.
- Las condiciones de vidIQ admiten este uso (sección 5); las de NexLev no hablan de su MCP y prohíben extraer datos en masa: por eso, pocas consultas.

**Estudiar un canal** (`estudio.ts`, `#/tendencias/canal/<id>`)
- Lee sus últimos 60 vídeos largos. La IA pone a cada uno un tema y una fórmula de título; las cuentas (cuántos, mediana, mejor) las hace Umbra.
- **Mercado** (`mercado.ts`): busca ese nicho en el idioma de la persona y hasta en 4 más, descarta los canales traducidos y mide a los 3 primeros
  rivales: suscriptores, vídeos, ritmo del último mes y vistas de costumbre. Niveles: casi libre, hay hueco, competido y muy competido (fuerte = 100 mil
  suscriptores o 50 mil vistas de costumbre). La búsqueda de canales da ya una primera pista con el mismo criterio.
- **5 ideas para un canal nuevo**, que cruzan tema y fórmula ganadores. Se busca cada una en YouTube y la IA dice qué vídeos cuentan ya lo mismo.
- No usa NexLev ni vidIQ. Clasificar e idear va con un modelo mejor (`preguntar(…, true)`). Repetir un estudio y que falle no borra el anterior.

**Rehacer un vídeo** (`desmontaje.ts`, `#/tendencias/video/<id>`)
- Baja una copia ligera (`prepararEntrada`), la IA lee lo que dice y mira 24 fotogramas, y lo cuenta parte a parte con sus palabras: qué cuenta, qué se
  ve y qué engancha. La copia se borra al terminar.
- La persona escribe qué cambiar o agregar y puede retocar, quitar o sumar partes. Desde una idea del estudio, los cambios llegan ya escritos.
- El plan va al estilo: escrito y a la vista en los que parten de una idea; en los que parten de un vídeo, con el enlace y como `entrada/plan.md`, que
  manda sobre la referencia. Es una versión propia: el plan pide texto, imágenes y voz nuevos, sin copiar frases.
- **Quién lo analiza** (`QuienAnaliza.tsx`; decidido 2026-12-27): se elige en cada vídeo entre todas las IA de la persona, y se dice qué ve cada una.
  «Gemini, vídeo completo» lo ve y lo oye por el enlace, sin bajar nada; las demás leen el texto y miran 24 imágenes.
- **Gemini** (`gemini.ts`): programa oficial `gemini-api`, que se instala con un botón, y la clave gratis de cada persona, solo por entorno y sin guardar la
  petición en Google (`store: false`). Modelos: `gemini-helium`, `gemini-3.8-flash` y `gemini-3.5-flash-lite`; si uno está saturado o agotado, sigue el
  siguiente, y si ninguno puede, otra IA con el texto y las imágenes, con aviso. Baja resolución; 1 imagen por segundo, 1 cada 4 s desde 20 min y 1 cada 10 s desde 1 h.
- La clave gratis admite 8 h de vídeo de YouTube al día y solo vídeos públicos. Umbra cuenta lo gastado (día del Pacífico; solo lo hecho desde Umbra).
  Con más de una hora avisa y la persona decide; si no sabía la duración, para antes de gastar. Google puede usar lo enviado en la versión gratis: se dice.
- **Si YouTube no deja bajar la referencia de un vídeo** (2026-12-30; `ingest/referencia.ts`): pide comprobar que no eres un robot, y eso no se salta ni se
  usan cookies. Gemini ve el vídeo por su enlace y deja `escenas.md`, `transcripcion.txt` y `RESUMEN.md`, sin fotogramas. Si no puede, la página del vídeo
  ofrece instalar `gemini-api` o poner la clave, y, en el mismo proyecto y solo en el PC, pegar la transcripción copiada de YouTube (solo texto) o subir el archivo.
- **`gemini-api` al día** (2026-12-30; `scripts/gemini_api.mjs`): cada actualización de Umbra lo instala o lo actualiza, con la huella que publica Google; si falla, se
  queda el anterior. En la copia de desarrollo, al pulsar «Actualizar». El botón de instalar, en Windows, abre la página de Google con los pasos: Defender bloquea
  la orden que bajaba y ejecutaba el instalador de golpe.
- `tarea.ts`: buscar, estudiar y desmontar comparten turno, una cosa a la vez.

**Cómo busca la parte 1** (`apps/server/src/tendencias/`)
- La IA escribe dos búsquedas por idioma (`ia.ts`). Sin IA se busca con las mismas palabras y se avisa.
- `yt-dlp` lee la búsqueda (vídeos del último año, de más de 3 minutos) y la lista de vídeos de 4 canales por idioma como mucho.
- **Los números se leen sin pedir idioma:** con él, yt-dlp entiende «16 mil» como 16. Los títulos originales vienen de oEmbed; si no coinciden con
  el que enseña YouTube en ese idioma, el canal solo está traducido o doblado y se descarta.
- Lo normal del canal es la mediana de sus últimos 30 vídeos, sin los de la última semana. El orden mezcla cuánto destaca, las vistas y si se repite.
- **Faceless:** la IA mira fotogramas de cuatro vídeos (los que publica YouTube, no las miniaturas): probable, dudoso o sale el creador. Es una estimación.
- **Freno:** consultas de dos en dos y una búsqueda a la vez. Si YouTube pide confirmar que no es un robot, se para y se avisa; nunca se intenta
  saltar. No se piden fichas de vídeos, que es lo que lo provoca. Las normas de YouTube no permiten la lectura automática: riesgo aceptado por el usuario.

## Editor: retocar el vídeo de prueba (diseño aprobado 2026-12-27; los 9 pasos, hechos)

Al terminar la prueba en baja calidad se abre un editor multipista, como CapCut, en el PC y en el celular. La persona edita directamente o señala algo y
pide el cambio a la IA. Solo se vuelve a fabricar el tramo afectado.

**Decidido**
- **Editor propio**, dentro de Umbra. Los editores que se compararon trabajan sobre un vídeo ya hecho; en Umbra la imagen es código (`escenas.js`,
  `escenas.py`) y la IA puede cambiar la escena misma. Se pueden tomar piezas con licencia MIT (OpenReel, FreeCut, `react-timeline-editor`), con su aviso.
  Descartados: OpenCut (en plena reescritura), Concat (AGPL y programa aparte), OpenShot (escritorio), IndieCut (muy pequeño), HyperFrames (otro motor).
- **Diseño multipista:** Imagen, Subtítulos, Voz, Música, Efectos y Encima. En el celular, vídeo arriba, pistas en medio y herramientas abajo.
- **Los cambios para la IA se juntan** y se mandan con «Aplicar cambios». Lo que no necesita IA se ve al instante.
- **Se puede editar todo:** subtítulos, música y efectos, añadir encima, cortar y reordenar.

**Dos capas**
- **Escenas:** el código que dibuja el vídeo, con los tiempos de la voz. Solo lo cambia la IA.
- **Montaje** (`trabajo/edicion/montaje.json`): lo que hace la persona. Nunca toca el original: se puede deshacer y volver al principio.
  Por formato: `clips` (de qué segundo a qué segundo del original, en orden), `subtitulos`, `sonidos`, `encima` y `notas` (lo pedido a la IA).
- Un clip se lleva su voz, sus subtítulos y sus efectos. Por eso cortar o reordenar no regraba la voz ni rehace la imagen. La música va aparte, seguida.

**Qué cuesta cada cambio**

| Cambio | IA | Imagen que se rehace |
|---|---|---|
| Texto, sitio, tamaño o color de un subtítulo | No | Ninguna; en los 5 Stickman, sus segundos |
| Volumen, quitar, mover o añadir un sonido | No | Ninguna |
| Texto, flecha o imagen encima | No | Ninguna |
| Cortar, quitar o reordenar | No | Ninguna |
| Cambiar algo dibujado en unos segundos | Sí | Ese tramo |
| Cambiar lo que dice la voz | No para el texto; sí si hay que adaptar el dibujo | Esa frase; si dura distinto, también lo que va detrás |

**Motor**
- La prueba saca la imagen sin subtítulos, la voz suelta y la mezcla montada.
- `python motor/motor.py retocar --formato F --desde S --hasta S` (`motor/edicion.py`) fabrica solo un rango. La imagen se guarda en piezas de un segundo:
  se cambian las afectadas y se unen sin volver a codificar el resto. El sonido y los subtítulos solo se rehacen si cambian. Todo queda en `out/edicion/<formato>/`,
  con `base.json` para el editor. Si algo falla al dibujar, la prueba anterior sigue entera.
- Los subtítulos y lo de encima se pintan con el mismo código en el editor y en la entrega, para que salgan iguales.
- La primera entrega en alta calidad necesita el render completo de lo que quede en el montaje.

**Pedir un cambio a la IA**
- Señalar (punto o recuadro), flecha, dibujo a mano o un rango en la línea de tiempo, y escribir qué se quiere.
- La IA recibe por cada nota: fotograma con la marca, zona, segundos y la línea del guion que suena. Va por la fase de la prueba, con la IA de la persona.
- Al terminar, Umbra compara fotogramas de fuera del tramo con los de antes. Si algo más cambió, lo dice y deja elegir: aceptar y rehacerlo, o deshacer.
- Antes/después por cada nota, con «Me quedo con este», «Volver al anterior» o pedir otro ajuste.

**Celular:** el editor de la web guarda el montaje y manda una orden nueva al PC, que tiene que estar encendido para fabricar tramos. Subtítulos, cortes y
elementos de encima se ven al instante en el propio celular. El PC valida todo lo que llega: tiempos, tamaños y solo archivos del proyecto.

**Pasos** (un commit por paso; lo que se edita en un paso ya sale en la entrega final en ese mismo paso)
1. Motor: imagen sin subtítulos, pistas separadas, rehacer un rango y unirlo. Prueba real con un proyecto corto, midiendo tiempo y uniones.
2. Editor en el PC: visor, pistas, deshacer y subtítulos.
3. Señalar y aplicar cambios con la IA, con antes/después.
4. Música, efectos y voz.
5. Añadir encima: textos, flechas e imágenes.
6. Cortar y reordenar.
7. Doblajes: aplicar los mismos cortes y volver a traducir los subtítulos cambiados.
8. Celular.
9. 100 vs 100 y Animatomía (Remotion permite rangos; en Animatomía falta ver los planos de Blender) y Positive Music (es un bucle: por estudiar).

Los pasos 1 a 8 son para los 104 estilos del motor común.

**Terminado cuando**
- En un proyecto real, cambiar 3 segundos solo rehace las piezas de ese tramo y las demás quedan idénticas.
- No hay saltos de imagen ni de sonido en las uniones.
- Un subtítulo editado sale en la entrega como se ve en el editor.
- El mismo cambio se puede pedir desde un celular real.

**Comprobado en el paso 1 (2026-12-27)**
- Vídeo real de 12,4 s (Acuarela): prueba entera, 19,4 s; rehacer 3 s, 5,5 s. De 13 piezas cambian 3 y las otras 10 quedan idénticas byte a byte.
- El sonido sale igual que con el motor anterior. Ni fotogramas perdidos ni repetidos en las uniones.
- **Dibujar dos veces el mismo segundo** da casi la misma imagen en los 99 estilos de la biblioteca (4 fotogramas de cada uno, en orden y al revés): 26 idénticos y
  71 con diferencias que no se ven (43 dB o más). `un-bit` (33,8 dB) cambia puntos sueltos de la trama y `libro-desplegable` (35,2 dB) mueve el sol y el árbol
  menos de un píxel. La comparación del paso 3 necesita ese margen.
- **Subtítulos:** en los 99 son una capa por encima de todo y se separan sin cambiar su aspecto. En los 5 Stickman van dentro del acabado
  (`separables: false`): cambiar uno rehace sus segundos, sin IA.

**Cómo quedó (paso 2, 2026-12-27)**
- **Montaje** (`motor/montaje.py`): los tiempos son segundos del original; los de la música, del vídeo ya montado. Lleva la `huella` de la voz: si la voz cambia, el
  montaje no se aplica. Los efectos de la escena se guardan como cambios («este, más bajo»), para que lo que toque la IA siga llegando.
- **La misma capa en todas partes** (`biblioteca/web/capa.js`): la usan el visor (dentro de un `iframe` con las fuentes y el CSS del estilo), la prueba en baja y la
  entrega. `montar` pone el montaje en la prueba; `montar --solo-sonido` solo vuelve a mezclar. Ya no se guardan las pistas de música y efectos sueltas: el editor
  oye la mezcla de verdad.
- **Volver a abrir:** un vídeo aprobado vuelve a la prueba y, al aprobarlo otra vez, se repite solo la fabricación (sin IA). Uno de antes del editor recibe el motor
  nuevo y repite su prueba (`VERSION` en `edicion.py`).
- La interfaz guarda sola con un número de revisión: dos ventanas no se pisan.

**Cómo quedó (paso 3, 2026-12-27)**
- Cada petición lleva los segundos, la zona, el fotograma marcado y la frase que suena. «Aplicar» guarda antes una copia del código (`edicion/antes/`) y, cuando la IA
  termina, la plataforma misma ordena `retocar --comparar --rangos` (no se fía de que la IA lo haga).
- **Volver:** con un solo cambio en la tanda se restaura la copia exacta. Con varios comparten código, así que «Volver» deja pedido a la IA que lo deshaga en la
  próxima tanda; «Deshacer toda la tanda» sí es exacto y al momento.
- **Cambios no pedidos:** se compara el resto del vídeo con lo de antes; si algo cambió, la persona lo acepta o lo deshace.

**Cómo quedó (paso 4, 2026-12-27)**
- Buscador del catálogo en español (los grupos se traducen en `Sonidos.tsx`), con escucha y subida de archivos propios (`trabajo/edicion/sonidos/`).
- La música nueva entra donde está la aguja, corta la que sonaba y dura hasta la siguiente. La mezcla se rehace sola menos de un segundo después de cada cambio.
- **Cambiar lo que dice una frase:** voz nueva y prueba entera otra vez, sin IA. Los demás cambios se mueven con su frase. Si falla, vuelve la voz de antes.

**Cómo quedó (paso 5, 2026-12-27)**
- Texto, flecha, marco, círculo e imagen (`trabajo/edicion/imagenes/`), en píxeles de 1920×1080 o 1080×1920. Se mueven y se estiran en el vídeo y su pista dice cuándo se ven.
- Van unidos al segundo del original: si se corta o se mueve ese trozo, se van con él. Ponerlos no vuelve a dibujar la imagen del vídeo.

**Cómo quedó (paso 6, 2026-12-27)**
- Los trozos (`clips`) son partes del original que no se repiten. Voz, subtítulos, efectos y lo de encima van con su trozo; la música sigue seguida. El .srt sale con
  los tiempos nuevos y nada se vuelve a dibujar.
- «Listo» pone los cambios en la prueba. Si se cierra sin pulsarlo, la página del vídeo avisa; al aprobar, la entrega los lleva igual.

**Cómo quedó (paso 7, 2026-12-28)**
- Antes de la entrega, `proyectos/traducciones.ts` compara los subtítulos del editor con los de la voz, línea a línea. La IA solo trabaja si hay texto nuevo, y solo traduce
  esas entradas. Los cortes, movimientos y volúmenes llegan a los doblajes sin IA.

**Cómo quedó (paso 8, 2026-12-28)**
- El celular abre el mismo editor. Las órdenes van por el canal rápido; el vídeo, el sonido y las imágenes, por el almacén de la web
  (`nube/editor.ts`, ruta `editor/<proyecto>/<versión>/…`): 1 día, fuera de las listas, y cada versión sustituye a la anterior.
- Lo que se sube desde el celular va en trozos de 600 KB, hasta 25 MB. Una música se escucha con una muestra de 25 s.
- La página que pinta los subtítulos llega del PC, pero la web solo le deja usar su propio código (`cabecerasCapa` en `pantallas.ts`).
- En las pistas, deslizar mueve la línea de tiempo y tocar elige; solo se arrastra lo ya elegido.

**Cómo quedó (paso 9, 2026-12-28): estilos que entregan el vídeo ya montado**
- `estilos/_comun/editor/`: `editor.mjs` son los comandos de `estilo.json`; `externo.py` parte la prueba en piezas y usa el mismo montaje. Para otro estilo
  basta con el bloque `editor` de su `estilo.json`: dónde están la prueba, el final, los tiempos y la composición de Remotion.
- **100 vs 100 y Animatomía:** cortes, textos, imágenes, música, efectos y volumen por frase. La IA rehace solo los segundos pedidos (`remotion render --frames`; en
  Animatomía, antes, los planos de Blender que cambiaron). La voz y su música son un solo sonido: no se separan, y una frase no se regraba desde el editor.
- **Entrega:** se fabrica y se comprueba como siempre, y al final `entregar` aplica el montaje al vídeo, los doblajes, los subtítulos, los capítulos y el guion del ZIP. Sin
  cambios en el editor, no toca nada. El render final se guarda enlazado: reabrir y volver a aprobar no lo repite si el código es el mismo.
- **Positive Music:** sin cortes ni IA. Lo que dura toda la prueba se queda todo el vídeo; lo demás sale solo en el primer minuto.
- Si el editor no puede preparar el vídeo (falta la skill de Stickman), la fase sigue igual y solo se pierde el editor.

## Productos: fábrica de productos digitales (2026-12-28, parte 1 en marcha)

Sección «Productos» (título dentro: «Umbra Digital Products»): de una idea a un producto digital terminado, revisado y listo para vender. Parte de un
documento amplio del usuario; se hace por partes y prueba cada una antes de la siguiente.

**Partes**
1. **Crear un producto entero:** ebook o guía, de la idea al PDF y el EPUB.
2. Oportunidades: nichos, competidores, precios y reseñas, siempre con fuente, fecha y confianza. Amplía Tendencias.
3. Más tipos (workbook, plantillas, curso, audiolibro), bundles e idiomas adaptados a cada mercado.
4. Landing page y textos de venta para Hotmart, Whop, Shopify y página propia.
5. Vídeos y anuncios con los estilos de Umbra.

**Decisiones del usuario (2026-12-28)**
- Primero para él, en su PC; luego para sus conocidos y el celular.
- **Editor:** capítulos a la izquierda, texto en el centro y la página diseñada al lado. Guardado automático, deshacer y versiones.
- **Pausas:** el índice con su enfoque, un capítulo de muestra ya diseñado y el libro terminado.
- **Imágenes:** dibujadas por Umbra con código, Google Flow a mano (como Stickman) y fotos gratis: Openverse sin clave (10 búsquedas al día,
  comprobado 2026-12-28) y Pexels con la clave de cada persona. Los créditos de las fotos los pone Umbra.
- **Fuentes:** se elige en cada producto si la IA usa solo el material de la persona o también la web, con la fuente anotada en cada dato.
- **Prueba real:** la guía «Cómo usar Umbra», para sus conocidos.

**Cómo se hará**
- El contenido se guarda por bloques, separado del diseño: corregir un texto o cambiar de estilo no gasta IA. PDF con Typst.
- Los «agentes» del documento son pasos de un mismo flujo, no 16 IA a la vez. Se usan los motores de Ajustes, con su relevo, y se cuenta lo gastado.
- Un producto puede tener varios canales de Publisher o ninguno. Todo queda en el PC; el administrador solo verá cantidades.
- La guía necesita capturas de Umbra: también se podrán subir imágenes propias (supuesto).

**Plantillas ya hechas (pedido del usuario, 2026-12-28; eligió las doce el 2026-12-30)**
- Candidata: **Typst** (Apache-2.0), programa gratuito que maqueta PDF en el PC. Su catálogo tiene 48 plantillas de libro, casi todas MIT o MIT-0.
- Probado con un capítulo de la guía y 21 plantillas de 17 paquetes: todas maquetan, unas 0,1 s por libro de 6 páginas. Programa, 51 MB.
- Doce de serie: Moderna, Naranja, Pestañas, Ondas, Crema, Ornamento, Bauhaus, Informe, Noche, Abismo, Guía corta y Sobria. Cada una necesita un adaptador pequeño: títulos fijos en otro idioma, avisos, tablas e iconos.
- «Buscar más plantillas»: busca en el catálogo público de Typst solo licencias que permiten vender. Al probar una, se baja al PC, la IA escribe su adaptador una vez y se comprueba con el texto del usuario; si sale mal, no se añade. **Hecho** (más abajo, tras el paso 5).
- No hace EPUB (su web lo da como pendiente): lo montaría Umbra con el mismo contenido por bloques.
- Las portadas de Bookly cortan los subtítulos largos y su página de créditos prohíbe la venta: las portadas y los créditos los pone Umbra.
- Maquetas de las siete pantallas, tres estilos propios y las doce plantillas: https://claude.ai/artifact/1vL3Xbv8VK8kDkfKcQNJnV (privado).

**Pasos de la parte 1**
1. Maquetas de las pantallas y de tres estilos de libro, para elegir. **Hecho.**
2. Base: productos, versiones y la sección en el menú. **Hecho** (`apps/server/src/productos/almacen.ts`, `paginas/Productos.tsx` y `Producto.tsx`, `test/productos.test.ts`). La ficha se guarda sola en `plataforma.db`; volver a una versión guarda antes lo actual, y si otra ventana guardó después, no se pisa. Solo en el PC. «Biblioteca» aparecerá cuando tenga contenido.
3. Crear: ficha, material y propuesta de índice (pausa 1). **Hecho** (`productos/leer.ts`, `material.ts`, `indice.ts`; `test/productos-indice.test.ts`). Decidido el 2026-12-29:
   - Un libro parte de una idea propia, de un canal de Publisher o de 5 ideas que propone la IA (no comprueba si se venden).
   - Material: PDF, Word (.docx), texto, imágenes, texto pegado y vídeos de YouTube (solo sus subtítulos). Copias en `datos/productos/<id>/`; 40 por producto, 60 MB cada una. Un PDF escaneado no tiene texto que leer.
   - La IA se elige en cada petición; si se agota, sigue la siguiente. A la IA van hasta 120 000 letras; el resto, como archivos que puede abrir.
   - El índice se edita a mano, se reordena o se cambia con la IA; antes de cada cambio de la IA se guarda una versión. Aprobado, queda cerrado hasta que se vuelve a abrir.
   - Buscar en la web es un interruptor de cada producto y la IA anota las webs que consulta.
4. Editor de texto con la página al lado. **Hecho** (`productos/typst.ts`, `pagina.ts`, `parrafo.ts`; `apps/web/src/libro/`, `paginas/EditorLibro.tsx`; `plantillas/`; `test/productos-editor.test.ts`). Decidido el 2026-12-30:
   - Se abre con el índice aprobado (`#/productos/p/<id>/editor`). Un capítulo son bloques: texto, apartado, pasos, lista, tabla, aviso e imagen. Se guarda solo por capítulos, con deshacer, rehacer y versiones, que ahora llevan también el texto.
   - La página es la real: Typst maqueta el libro entero con la plantilla Moderna (Bookly, MIT, letra Lato incluida) y portada de Umbra. Lo escrito llega como datos, nunca como código. Medido: 0,15 s un libro corto, 0,6 s uno de 77 páginas; de teclear a verlo, unos 0,9 s.
   - Typst se descarga con un botón, una vez, de su GitHub oficial: versión fija y firma SHA-256 comprobada. Queda en `datos/typst/`.
   - La IA cambia un solo bloque y enseña el antes y el después; el libro no cambia hasta que se acepta.
   - Quitar del índice un capítulo escrito guarda antes una versión. Una imagen usada en el libro no se puede quitar del material.
5. Diseño y exportación a PDF y EPUB. **Hecho** (`productos/exportar.ts`, `crearZip` en `zip.ts`; `plantillas/`; `paginas/DisenoLibro.tsx`; `test/productos-exportar.test.ts`). Decidido el 2026-12-30:
   - Página `#/productos/p/<id>/diseno`: doce plantillas, nueve portadas de Umbra, color, imagen de portada, título, autor y tres tamaños (A5, 15 × 23 y A4), con la página real al lado. El diseño va en las versiones, como el texto.
   - Moderna y Pestañas usan Bookly tal cual. Las otras diez son archivos `.typ` propios, adaptados de plantillas libres (autores y licencias en `plantillas/LICENCIAS.txt`): las originales traían textos en otros idiomas, páginas en blanco o medidas fijas de A4.
   - Añadir una plantilla: su `.typ`, su línea en `plantillas.json` y `node scripts/miniaturas-plantillas.mjs` para la muestra.
   - PDF con la plantilla. EPUB 3 escrito por Umbra: lleva la portada, el color y las imágenes; la letra y las páginas las pone cada lector. «Todo junto»: ZIP con los dos, la portada en grande y las imágenes. No gasta IA.
   - Un capítulo sin texto no impide descargar: sale con su título y se avisa antes.
   - El EPUB se comprueba con pruebas propias (XML, enlaces, imágenes), no con epubcheck, que es otro programa.
   - **«Buscar más plantillas», hecho** (`productos/buscador.ts`, `adaptar.ts`, `catalogo.ts`; `libro/MasPlantillas.tsx`; `test/productos-plantillas.test.ts`). Decidido el 2026-12-30: solo libros y guías, se añade sola al terminar y se le pueden pedir cambios.
     - Catálogo: el índice público de Typst, guardado un día. De 953 plantillas quedan 45: licencia que permite vender, última versión, y fuera las de universidades, tesis, otros alfabetos y juegos.
     - La IA recibe el código y las primeras páginas del ejemplo, y escribe un solo `.typ`. Antes de usarlo, Umbra rechaza lo que lea archivos o use paquetes, y maqueta un libro difícil en los tres tamaños. Los errores vuelven a la IA (cuatro intentos) y luego mira el resultado y lo retoca (dos veces como mucho). Si no sale, no se añade.
     - Se guardan en `datos/plantillas/`, con su autor y su licencia. Un cambio guarda la versión anterior y se ve en todos los libros que la usan. No se puede quitar si la usa otro libro.
     - El número de página sale de la página real (`folio()` en `comun.typ`): con el contador, una plantilla que lo pinta en el fondo repetía el 2.
6. Escritura: capítulo de muestra (pausa 2), el resto (pausa 3) y lo gastado. **Hecho** (`productos/escribir.ts`, `componentes/Escritura.tsx`, `test/productos-escribir.test.ts`). Decidido el 2026-12-31:
   - Pestaña «Escritura», al aprobar el índice. En cada libro se elige el tono (cercano, profesional o directo), una nota para la IA, la IA y el capítulo de muestra. Umbra propone el segundo, o el primero vacío si ese ya tiene texto.
   - La muestra se ve en la página real. Se aprueba o se piden cambios; al aprobarla, los demás se escriben seguidos con ella como modelo. Cada uno se guarda al terminar, así que parar, un límite o un cierre no pierden lo hecho.
   - Solo se escriben los capítulos vacíos. Antes de reescribir uno se guarda una versión. Mientras la IA escribe, el editor solo se lee.
   - La IA contesta en Markdown sencillo y Umbra lo pasa a bloques: falla menos que un JSON largo. Si no se entiende o es muy corto, prueba la siguiente IA.
   - Lo que solo sabe la persona queda como [FALTA: …] y se cuenta en la lista. Con la web permitida, cada dato lleva su enlace y pasa a las fuentes del índice.
   - Lo gastado: respuestas, tiempo y, si la IA lo dice, lo que costaría por la API.
7. Imágenes: código, Flow, Openverse, Pexels y propias. **Hecho** (`productos/imagenes.ts`, `svg.ts`, `fotos.ts`, `componentes/Imagenes.tsx`, `ConseguirImagen.tsx`, `test/productos-imagenes.test.ts`). Decidido el 2026-12-31:
   - La IA lee lo escrito y propone una lista (dónde, qué enseña, dibujo, foto, Flow o propia). La persona decide cada una. Desde el editor se consigue también una suelta, con la misma ventana. Nada entra en el libro sin elegirlo.
   - Dibujos: la IA los hace con piezas sencillas y nombres de color. Umbra quita todo lo demás, comprueba que el texto cabe, no se pisa y se lee, y la IA mira cómo queda una vez. Se guardan sin colores: el color del libro y el paso entre «Esquema limpio» y «Trazo a mano» no gastan IA. «Ilustración plana» vale para los dibujos nuevos.
   - Fotos: Openverse sin cuenta (10 búsquedas al día; se guardan una semana) con dominio público, CC0 y CC BY, y un filtro «solo sin condiciones». Sin CC BY-SA: obliga a compartir igual. Pexels, con la clave gratis de cada persona.
   - Los créditos de las fotos que salen van al final del libro, en PDF y EPUB, en todas las plantillas.
   - Google Flow, a mano: Umbra da la petición para copiar y la persona sube el resultado.
   - Los dibujos y las fotos de banco no se le dan a la IA como material de la persona. Al reescribir un capítulo sí se le nombran los suyos, para que los deje en su sitio.
8. Revisión automática del archivo y prueba real con la guía de Umbra. **Hecho** (`productos/revisar.ts`, `componentes/Revision.tsx`, `test/productos-revisar.test.ts`). Decidido el 2026-12-31:
   - Pestaña «Revisión». Umbra comprueba sola y sin gastar IA al entrar, al cambiar el libro y al abrir «Descargar».
   - **Por arreglar** (cierra la descarga hasta resolverlo): capítulo vacío, [FALTA: …], imagen que ya no está, y un PDF o EPUB mal hecho. El servidor lo vuelve a mirar en cada descarga.
   - **Avisos** (no la cierran): imagen sin pie o borrosa en el papel, enlace roto o que solo abre en este ordenador, tabla con palabras más anchas que su columna, símbolos que no están en las letras, formato mal cerrado, párrafos y títulos repetidos, apartados vacíos, capítulos muy cortos y libro sin autor.
   - Los enlaces solo se dan por rotos con un 404, un 410 o un dominio que no existe. No se visitan direcciones de la red de casa.
   - Aparte, con un botón, la IA lee el libro entero: erratas, repeticiones, contradicciones y frases confusas. Se ve el antes y el después y se acepta o descarta cada una. Solo vale si el trozo está, entero y una sola vez, en su bloque. Antes del primer arreglo se guarda una versión. Lo que dice la IA nunca cierra la descarga: puede equivocarse.
   - Las anchuras de las tablas las mide Typst con las letras de cada plantilla (`mide-tabla` en `comun.typ`), solo al revisar.

## Seguridad

- **La puerta** (`apps/server/src/api/puerta.ts`): se aplica a todas las rutas, también a las nuevas. Solo se atiende a `localhost` y `127.0.0.1`, sin peticiones de otras webs. Excepción: las dos páginas de vuelta al dar permiso (Google, NexLev y vidIQ).
- **La interfaz no ejecuta código escrito dentro de la página** (CSP). Una pantalla que cargue algo de otra web nueva (imágenes, por ejemplo) tiene que añadirla ahí.
- **Textos de la IA o de internet:** siempre con `aHtml` (`lugar.ts`), que los limpia. Nunca `marked` directo.
- **Archivos de un proyecto:** los puede haber escrito la IA. HTML y SVG se sirven sin poder ejecutar nada; la vista previa del editor usa el código de `estilos/_comun/biblioteca/web`, no el del proyecto; los identificadores que vengan de un archivo se comprueban.
- **Carpetas de red** (`\\equipo\carpeta`): no se admiten como origen de un vídeo.
- **El motor de los vídeos** (`trabajo/motor`, `proyectos/guardia.ts`): al terminar `preparar` se apunta la huella de cada archivo y se guarda una copia en `datos/motores`. Antes de cada orden `python motor/motor.py …`, lo cambiado, borrado o añadido vuelve a estar como estaba, con un aviso. Para retocar a mano el motor de un proyecto hay que repetir `preparar`. Los proyectos anteriores no tienen huella y siguen igual; 100 vs 100 y Animatomía no usan este motor.
- **Lo que Claude no puede** (`prohibidoClaude`): cambiar Umbra, los estilos, las skills o el motor, ni abrir claves. Un estilo nuevo escribe solo en su carpeta de trabajo.
- **Órdenes pendientes del editor:** en la base de datos, nunca en la carpeta del vídeo.
- **Programas:** Windows no los busca en la carpeta de trabajo (`config.ts`). `npm ci` solo se repite en los estilos cuya plantilla trae librerías.
- **Textos ajenos en una instrucción** (vídeos, sonidos, webs): se dice que son datos. Nombres y etiquetas de Freesound, en una línea y sin signos raros.
- **Imágenes que se suben:** por su firma (`tipoImagen`), no por su nombre.
- **La web:** todo lo que guarda una persona tiene tope por cuenta, y lo que manda un PC se vuelve a escribir campo a campo antes de guardarlo.

## Umbra Casting: personajes en cualquier estilo (decidido 2027-01-01, pasos 1 y 2 hechos)

**Qué es.** Sección propia «Casting» en la barra (icono de claqueta) donde cada persona crea y guarda personajes. Al crear un vídeo, en cualquier estilo, se elige si lleva personajes y cuáles. Sin personajes, todo sigue como hasta ahora.

**Crear un personaje.** Aleatorio, respondiendo preguntas y características, o con imágenes (poses y ángulos). Se le pone nombre, se ve el resultado con su trazo y colores y se corrige hasta que guste.

**Ficha maestra y versiones.** La ficha (rasgos, ropa, accesorios, proporciones, colores e imágenes) vale para todos los estilos. La versión de un estilo se dibuja la primera vez que se usa allí, o con «Ver en este estilo», y queda guardada. Nunca se generan todas de golpe.

**Cómo entra en el estilo**
- **Dibujado con código** (de serie) o, opcional, con imágenes hechas a mano en Google Flow.
- **«Adaptar al estilo»:** conserva rasgos, ropa, accesorios y proporciones; trazo y colores son los del estilo. Se puede marcar un color que no se pierda.
- **«Tal cual»:** la imagen original. Umbra recorta las poses, quita el fondo y las cambia según el guion, con movimiento sencillo. Si falta una pose, da el texto para crearla en Flow.
- Estilos sin sitio natural (térmica, satélite, hoja de cálculo, formas puras): se adapta a ese mundo y se avisa de que saldrá muy simplificado.

**En el vídeo**
- Papel elegido en cada vídeo: protagonista, presentador o apariciones puntuales; la IA sugiere uno.
- Sin tope de personajes, con aviso a partir de 4 principales; lo normal serán 2 o 3. Todos llevan ficha completa si el usuario da los datos. Si el guion pide otro que no se ha dado, Umbra lo crea al azar gastando muy poca IA.
- La ficha de cada personaje, ya en el estilo, se aprueba junto con el guion, sin paradas nuevas.
- Cuenta el narrador. La voz propia por personaje es una etapa posterior.
- Personajes famosos y personas reales: solo un aviso general en Casting.

**Agente de Casting (pedido 2027-01-01, sin construir).** Un personaje nuevo en la Oficina, especializado en crear personajes, con aire de artista o de diseño de moda; nombre, aspecto y rasgos, por decidir con el usuario. Hace todo el trabajo de Casting: entiende las imágenes, escribe la ficha maestra y dibuja la versión de cada estilo. También trabaja en cada vídeo que lleve personajes, entre Vera (guion) y Nico (escenas). Se añade cuando Casting esté terminado.

**Cómo está hecho (paso 2).** Forma A, todo a la vista: una sola página para crear y cambiar, con el dibujo al lado (`#/casting`, `apps/web/src/casting/`, `paginas/Casting.tsx` y `Personaje.tsx`; servidor en `apps/server/src/casting/`).
- **Boceto** (`boceto.ts`): lo dibuja Umbra al momento con la ficha, sin IA. Ya sirve para guardar, y «al azar» tampoco gasta. Será la base de los personajes que invente Umbra.
- **Dibujo con IA** (`dibujar.ts`): seis SVG (frente, perfil, espalda y tres caras que se cambian en `<g id="cara">`). Los colores van por su nombre (`piel`, `ropa-sombra`…): cambiar un color no gasta IA. La IA se mira una vez, pintada en Chrome, y se corrige. Se pueden pedir cambios y volver al de antes. Va con esfuerzo «low»: con «medium» pensaba más de 30.000 tokens sin empezar a dibujar; así, unos 17.000 en total y 2 minutos (medido con Claude Sonnet).
- **Imágenes:** hasta 12, en `datos/casting/<id>/`; la IA las mira para rellenar la ficha y para dibujar. Separar poses de una imagen cualquiera es del paso 4.
- **Plantillas para Google Flow** (pedido del usuario, 2027-01-01): siete láminas con un maniquí (ángulos, gestos, poses, acción, manos y objetos, bocas y ropa; 44 casillas), con su prompt ya escrito para quien tiene una imagen y para quien no. La lista y los prompts están en `laminas.ts`; el maniquí, en `web/src/casting/maniqui.ts`. El fondo es de un color que el personaje no lleve. Lo que devuelve Flow se recorta sin IA (`recortar.ts`): quita el fondo, separa por casillas, dice cuáles faltan y deja repetir una sola. Las poses quedan en `datos/casting/<id>/poses/`, listas para «Tal cual».
- **«Tal cual» en los vídeos de la biblioteca** (probado 2027-01-02 en los 3 pilotos, aún sin conectar con «Nuevo vídeo»): `casting/material.ts` copia las poses al doble de tamaño a `material/` del vídeo y las apunta en `fuentes.json`. `_comun/biblioteca/web/actores.js` da `actor(K, nombre, luz)`: misma altura en todas las posturas, luz y sombra del estilo, respiración, pisada y cambio de pose; en 3D va como recorte de pie (`recorte` en `M.lamina`). Límite: cambia de postura, no mueve brazos ni piernas.
- **«Adaptar al estilo»** (pedido del usuario el 2027-01-02: que no se note añadido; decidió que el estilo manda sobre el parecido, 3D estilizado y probar con acción). No usa las imágenes: redibuja al personaje. `web/cuerpo.js` es un esqueleto 3D con posturas, andar, correr y `anima` (paso de una postura a otra), igual para todos los estilos. `web/personaje.js` lo viste con rasgos (piel, pelo, ropa, músculo, peinado) y lo dibuja de tres maneras: plano con contorno y sombra dura, a pincel (con las líneas del propio estilo) o en piezas facetadas (`M.tramo`, `M.bola`, `M.pieza`). El pelo sigue al movimiento sin guardar estado. **Ley (usuario, 2027-01-02): las señas del personaje se respetan en todos los estilos, también en blanco y negro:** sus prendas, el color de la ropa, el pelo y los complementos (vendas, ir descalzo). El estilo decide cómo se pinta; solo puede cambiar el tono de la piel y de las vendas (`neutros`) y apagar un poco los colores (`apaga`, máximo .35). Resultado aprobado por el usuario, sin más pruebas. Vale para secundarios: el rival y el público de la prueba salen de ahí. Por hacer: sacar los rasgos de la ficha, más peinados y ropa, y enseñar a los agentes a usarlo.

**Elegirlos en un vídeo (hecho 2027-01-02).** Pedido del usuario: respetar todas las características, no solo ropa, color y pelo, y que la propia IA las detecte, para cualquier personaje y cualquier persona.
- **Ficha completa:** cuerpo, silueta, pecho, facciones, proporciones, estatura, pelo, barba, orejas, arriba, abajo, pies, manos, ocho colores y catorce complementos, varios a la vez y cada uno con su color. Lo que no cabe va en palabras («rasgos» y «siempre»). Las fichas de antes se ponen al día solas (`alDia`).
- **Leer las imágenes:** dos miradas. La primera rellena todo; la segunda compara la figura que dibuja Umbra con las imágenes y corrige.
- **Una sola figura:** la de Casting, la que ve la IA y la de los vídeos salen del mismo código (`web/personaje.js`, `web/figura.js`).
- **En el vídeo:** se copian al empezar cada fase hasta aprobar el guion; después quedan fijos aunque cambie la ficha. La IA los recibe en todas sus fases. Los estilos dicen cómo entran con `personajes`.

**Orden propuesto:** 1) pantallas de ejemplo; 2) sección Casting y ficha maestra; 3) personaje en los 3 pilotos (Anime ochentero, Tinta china, Isla poligonal) con «Adaptar al estilo»; 4) «Tal cual» y las imágenes de Flow; 5) papel, varios personajes y aprobación con el guion; 6) el resto de la biblioteca y Stickman; 7) 100 vs 100, Animatomía y Positive Music; 8) celular. Después: voces, vestuario y series.

## Permiso para usar Umbra (2027-01-02)

Nadie usa Umbra sin que el administrador acepte su correo.

- **Permiso firmado:** en cada vuelta (`/api/nodo/sync`) la web firma con Ed25519 un permiso para ese PC (`apps/nube/src/permiso.ts`): 3 días, 30 para el dueño.
  `apps/server/src/acceso.ts` comprueba firma, PC, caducidad y reloj. La clave pública va en `permiso-clave.json`; con `x: null` no se exige nada.
- **Estados:** `abierta`, `entrar`, `comprobando`, `bloqueada` y `caducada`. Fuera de `abierta`, `/api/*` responde 403 salvo salud, versión y `/api/acceso`.
- **Bloquear:** la web contesta 403 con `motivo` y Umbra se cierra en la siguiente vuelta (unos 10 s). Un fallo de internet o de la web nunca la cierra.
- **Parar todo:** `apps/server/src/programas.ts`. Todo programa nuevo se lanza con `vigilar()` y mira `parado()`; lo que tenga cola se apunta con `enganchar()`.
- **Entrar:** Umbra lleva a la web con `?conectar=<puerto>.<secreto>`; aceptada la cuenta, la web devuelve el código por `POST /api/acceso/volver`, nunca en una dirección.
- **Panel:** el PC manda cuántos vídeos tiene en marcha, este mes y en total (`videos_hechos`), nunca cuáles. Se bloquea desde la web o el celular; el PC abre la web.
- **Límite:** protege el uso normal. Quien sepa programar puede modificar su copia, porque el código está en su ordenador.
- **Pruebas:** `acceso.test.ts` (usa `usarClave`) y `apps/nube/test/nube.test.ts`.

### Descargas privadas (2027-01-02, versión 1.14)

- **Solo desde la web:** el paquete está en R2 (`umbra/<versión>.zip` y `.tgz`), sin dirección pública. `apps/nube/src/paquete.ts` lo da a cuentas activas: `/api/umbra/windows`,
  `/api/umbra/mac` y, para actualizar, `/api/nodo/umbra/version` y `/paquete`. Hasta la 1.13 las Umbra se actualizaban desde GitHub.
- **Publicar una versión, en este orden:** cambiar `version.json`, commit, `node publicar.mjs` (en `apps/nube`; sube el paquete de git y se niega si hay archivos privados),
  `npm run build`, migraciones si hay y `npx wrangler deploy`. La web ofrece la versión con la que se desplegó.
- **Mac:** se descarga con el navegador y una línea de Terminal saca de ahí el instalador. `.github/workflows/mac.yml` lo prueba con el mismo paquete y la misma línea.
- **Código fuente:** `umbra-studio` pasa a privado cuando las Umbra antiguas tengan la 1.14. Lo que alguien ya descargó no se puede retirar.
