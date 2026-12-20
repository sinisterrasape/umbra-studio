# Plataforma de vídeos por estilos · Diseño v0.1

Aplicación local para crear vídeos con IA: el usuario elige un **estilo**, da un **link o un vídeo descargado**,
aprueba el análisis y el guion, revisa una prueba en baja calidad y recibe la entrega final (horizontal, vertical,
idiomas y subtítulos). «100 vs 100» es el primer estilo; se irán añadiendo más, cada uno a partir de una skill.

## Decisiones tomadas (diciembre 2026)

| Tema | Decisión |
|---|---|
| Usuarios | Primero solo el autor en su PC; diseñada desde el principio para repartirla con un instalador. |
| Motor de IA | **La suscripción de Claude del usuario**, a través de Claude Code instalado y con sesión iniciada en su PC. Sin clave de API. |
| Estilos | Cada estilo = una skill + una ficha `estilo.json`. Añadir un estilo no toca el código de la plataforma. |
| Entrada | Link de cualquier plataforma (YouTube, Instagram, Facebook, TikTok…) o un archivo de vídeo local. |
| Sistema | Windows primero. Mac y Linux, más adelante. |
| Ubicación | `C:\Users\Usuario\Downloads\JOSE\PLATAFORMA`, repositorio propio, separado del canal. |

## Motor: Claude Code en modo no interactivo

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

- descarga de links con `yt-dlp`, o copia del archivo local; datos con `ffprobe`;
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

**Añadir un estilo** = copiar su skill en `estilos/<id>/skill/`, escribir `estilo.json`, una miniatura y las
instrucciones breves de cada fase. La plataforma lo muestra solo en la galería del inicio.

## Interfaz (web local en `http://localhost:4317`, en español)

1. **Inicio:** galería de estilos con miniatura y descripción, y la lista de proyectos.
2. **Nuevo vídeo:** pegar un link o arrastrar un archivo; título opcional; «Qué quieres que fabrique» (formatos,
   idioma y voz con muestras, idiomas adicionales del ZIP con «Escoger todo»).
3. **Proyecto:** línea de fases con su estado; panel de la fase actual (progreso de Claude, documentos para aprobar,
   reproductores de la prueba); botones **Aprobar** y **Pedir cambios** (con cuadro de texto); al final, descarga
   del ZIP.
4. **Ajustes:** herramientas detectadas (`claude` con sesión iniciada, `node`, `ffmpeg`, `yt-dlp`, `python`, GPU),
   carpeta de proyectos y espacio libre.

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

Ollama u otros modelos locales, Mac y Linux, varios usuarios en la misma PC, publicación automática en redes.
