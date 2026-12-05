# Umbra Studio by ShadowYield Networks (plataforma de vídeos por estilos) — reglas del proyecto

- Diseño aprobado: `DISEÑO.md`. Avance y siguiente paso: `ESTADO.md` (máx. 40 líneas, actualizar al cerrar cada paso).
- Stack: Node + TypeScript. `apps/server` (Hono, better-sqlite3, tsx) y `apps/web` (React + Vite). Arranque: `npm start` → http://localhost:4317.
- Motor de IA: solo el CLI oficial `claude -p … --output-format stream-json --verbose`. Nunca la API ni el Agent SDK con clave, y **nunca leer, copiar ni reenviar las credenciales de Claude** (para saber si hay sesión: `claude auth status`).
- Estilos en `estilos/<id>/` (`estilo.json` + `fases/*.md` + `skill/`). Añadir un estilo no debe tocar el código.
- `proyectos/` y `datos/` no van al repositorio.
- No modificar nada en `..\YOUTUBE\Simulación`. `PROTOCOLO.md` de la skill se lee con grep y rangos, nunca entero.
- Interfaz y mensajes en español. Un commit por paso; sin push ni repositorio remoto sin preguntar.
- Pruebas reales (un `claude -p` corto con haiku, un `ffmpeg` real, un link corto). Pedir permiso antes de pruebas que consumen renders o mucho uso de la suscripción.
- **Antes de cambiar nada, preguntar:** ante cualquier petición o pregunta del usuario, hacerle primero preguntas cerradas con opciones (una recomendada) y, si hay alternativas visuales, enseñar ejemplos; implementar solo después de su respuesta.
