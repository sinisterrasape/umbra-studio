# ESTADO del MVP

**Paso actual:** 2 · lanzador de `claude -p`
**Hecho:** 1 · monorepo (`apps/server`, `apps/web`), `npm start`, `iniciar.cmd`, pantalla Ajustes con herramientas detectadas.

## Notas
- `claude auth status` devolvió `loggedIn: false` (OAuth caducado, 2026-12-04): el usuario debe hacer `/login`.
- faster-whisper no está instalado: la transcripción usa subtítulos de yt-dlp; Whisper es opcional.
- npm 11 exige aprobar scripts de instalación (`allowScripts` en package.json: better-sqlite3, esbuild).
