# ESTADO del MVP

**Paso actual:** estilos **Stickman** (`DISEÑO.md`). **B8 ya es 3D y automático** (Blender; `stickman-b8/mundo.py` + `kit.py`, y `estudio3d.py`, `pintar.py` y `sonidos.py` en el motor común), probado con Claude simulado y con un mito escrito a mano (Ícaro). Ampliado el 2026-12-22: historia en seis piezas, `tono` de voz por línea, sonido y ambiente automáticos, 19 tomas, fichas y efectos. Siguiente: el usuario lo prueba desde Umbra con Claude real; después, B1, B2, B4, B5 y B6 (decidir cuáles van en 3D). Sin probar con Claude real: B8, B7, B3 y B10.
**Voces (2026-12-22):** página `#/voces` (118 voces con filtros) y voz clonada en local con VoxCPM2, también como narrador (`src/voces/`, `scripts/clonar.py`, `umbra_clon.py`). Falta que el usuario grabe la suya y haga un vídeo entero con ella.
**También pendiente:** Positive Music, paso 5 (E2E con el clip del usuario; la de 1 h, con permiso) y la E2E de 100 vs 100.
**Hecho:** pasos 1–7 de `DISEÑO.md` (salvo esa prueba). Arranque: `npm start` o `iniciar.cmd` → http://localhost:4317.
- **Otro PC:** clonar `github.com/sinisterrasape/umbra-studio` (público) y abrir `iniciar.cmd`: `scripts/instalar.ps1` instala lo que falte (winget: Node, Git, Python 3.12, FFmpeg, Claude Code; Blender; pip: yt-dlp, edge-tts, numpy, curl_cffi, faster-whisper, piper-tts; voz rusa de Piper). Manual: iniciar sesión en Claude y, para clonar voces, `python scripts/instalar_clonacion.py` (~10 GB). `proyectos/` y `datos/` no van en git.
## Qué hay
- `apps/server/src`: `claude/lanzador.ts` (claude -p, stream-json, --resume, límite y sin sesión), `jobs/cola.ts`
  (SQLite, 1 GPU + 8 CPU, logs por trabajo), `ingest/entrada.ts` (links: ficha, y a la vez subtítulos y copia ligera ~360p; ffprobe, audio, 24 fotogramas
  + hoja, subtítulos o Whisper), `estilos/cargador.ts`, `proyectos/motor.ts` (fases, pausas, aprobar/cambios,
  comandos locales, verificar, entregables), `api/app.ts` (REST + SSE + vídeo con Range).
- Marca: «Umbra Studio by ShadowYield Networks» (logo en `marca/` y `apps/web/public/marca/`). Tema arcade CRT pixel (`estilos.css`, fuentes @fontsource Press Start 2P y VT323), barras por bloques (`componentes/Bloques.tsx`) y sonidos 8 bits silenciables (`sonido.ts`).
- `apps/web/src`: Bienvenida `#/` (PRESS START, Enter o Espacio), Estilos `#/estilos` (galería + partidas) con ✖ Borrar (diálogo con tamaño; borra carpeta,
  historial de Claude en ~/.claude/projects y filas; valida ruta = proyectos<id>, rechaza enlaces/uniones; para lo que esté en marcha), Nuevo (link, ruta o arrastrar archivo), Proyecto (línea de fases,
  documento, vídeos, imágenes a mano (`proyectos/imagenes.ts`, `componentes/PanelImagenes.tsx`), Aprobar / Pedir cambios / Reintentar (sigue desde el comando local que falló, etapa `local:N`) / Cancelar, chat en vivo), Ajustes.
- `estilos/100vs100`: `estilo.json` (análisis → guion → prueba → entrega), `fases/*.md`, `skill/` (copia sin .git
  ni `localization/cache`).
- `estilos/animatomia` (2026-12-14): segundo estilo, anatomía animal 3D (Blender renderiza el 3D, Remotion el HUD/voz).
  Skill = copia de github.com/sinisterrasape/skill-animatomia; necesita Blender 4.2+ en el PC (variable BLENDER).
- Las fases se lanzan con `--setting-sources user` para que este CLAUDE.md no entre en ellas.
- Fiel al workflow de la skill: el proyecto lo crea su `nuevo_video.py` (campo `crear` de estilo.json); subtítulos
  de yt-dlp de UN idioma por petición (`<idioma>-orig`, según info.json); PYTHONIOENCODING=utf-8 en todo.
- `estilos/stickman-b*` + `estilos/_comun/stickman` (motor, plantilla y fases comunes) + `estilos/grupos.json`: una tarjeta que abre su galería (`#/grupo/stickman`). Entrada «idea». Skill en `datos/skills/stickman` (~800 MB, fuera de git): `python scripts/instalar_stickman.py`. Derivado de una skill MIT (`LICENCIA-skill-MIT.txt`).
- **Opciones de entrega por vídeo** (2026-12-14): formatos, idioma, voz (muestras en datos/muestras) e idiomas
  adicionales; `proyectos/opciones.ts`, `componentes/OpcionesEntrega.tsx`, comandos condicionales en estilo.json y
  `umbra_opciones.json`. Animatomía ya tiene Short 9:16, doblajes, subtítulos y ZIP (skill v1.1).

## Pruebas (`apps/server/test`, con `npx tsx`)
- `lanzador.test.ts` (simulador; `--real` usa el CLI), `cola.test.ts` (ffmpeg real), `entrada.test.ts [link]`,
  `estilos.test.ts`, `motor.test.ts`, `borrado.test.ts`, `reintento.test.ts` (flujo completo por API), `opciones.test.ts`, `clones.test.ts`, `medio.test.ts`, `sonidos.test.ts` (Freesound falso; `--real`), `positive-music.test.ts` (scripts con ffmpeg), `stickman.test.ts basico|imagenes|3d` (vídeo real con Claude simulado; necesita la skill, internet y Blender). `servidor-demo.ts`: demo en :4318 (con «demo-bucle»). Verificado: YouTube, Instagram, Facebook y archivo local.

## Pendiente / avisos
- Arrancar SIEMPRE con iniciar.cmd (si es hijo de una sesión de Claude, muere al cerrarla). La web avisa y se reconecta.
- Inicio de sesión integrado («Conecta tu cuenta de Claude», `claude auth login --claudeai`, sondeo cada 3 s; una fase
  parada «sin sesión» sigue sola al conectar).
- TikTok: `curl_cffi` instalado; descarga OK (algunos posts, bloqueados por región). Whisper solo de respaldo.
- Probado: `nuevo_video.py` + `npm ci` y bundle de Remotion (`test/crear-estilo.test.ts`). Sin probar: `npm run preparar` y renders (llegan en la prueba E2E).
- Después del MVP: instalador, Tauri. Animatomía (2026-12-23): prueba E2E del caracol (et_2mySnURY) hecha desde Umbra (3 min) y primer minuto rehecho plano a plano como el original; **pausada** con 6 diferencias anotadas en Obsidian (órganos de rayos X, pájaro desenfocado, huevos/lupa, ensalada, lámina pequeña, caca y lengua sin animar).
- Sin probar en el PC: el Short de Animatomía en Blender; cambios de la skill (también `gen_voice.py` y `gen_voz.py` con clones) skill-animatomia ya al día (v1.2, 2026-12-23); skill-100vs100 aún sin copiar.
