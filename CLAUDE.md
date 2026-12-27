# Umbra Studio by ShadowYield Networks (plataforma de vídeos por estilos) — reglas del proyecto

- Diseño aprobado: `DISEÑO.md`. Avance y siguiente paso: `ESTADO.md` (máx. 40 líneas, actualizar al cerrar cada paso).
- Stack: Node + TypeScript. `apps/server` (Hono, better-sqlite3, tsx) y `apps/web` (React + Vite). Arranque: `npm start` → http://localhost:4317.
- Motor de IA: cada usuario conecta los suyos en Ajustes (`apps/server/src/motores/`), en este orden: Claude (`claude -p`), Google Antigravity (`agy`), ChatGPT (`codex exec`) y Gemini CLI con clave gratis; si uno se agota, sigue el siguiente. Siempre el programa oficial sin modificar, en el ordenador y con la cuenta de esa persona; nunca una cuenta para varias. **Nunca leer, copiar ni reenviar credenciales** (la sesión se consulta con la orden de estado de cada programa). Única clave: la de Gemini, que escribe el usuario, va en `datos/claves.json` y solo se pasa a los programas oficiales de Google: Gemini CLI y `gemini-api` (este, para ver vídeos; aprobado 2026-12-27). Sin Agent SDK. Excepción aprobada (2026-12-26): el permiso de YouTube de Publisher, que da Google por OAuth, se guarda cifrado en el PC de cada persona y solo se usa con la API de YouTube. Lo mismo para NexLev y vidIQ en Tendencias (aprobado 2026-12-27): permiso OAuth de cada persona, cifrado en su PC y enviado solo a su servicio.
- Estilos en `estilos/<id>/` (`estilo.json` + `fases/*.md` + `skill/`). Añadir un estilo no debe tocar el código.
- `proyectos/` y `datos/` no van al repositorio.
- No modificar nada en `..\YOUTUBE\Simulación`. `PROTOCOLO.md` de la skill se lee con grep y rangos, nunca entero.
- Interfaz y mensajes en español. Un commit por paso; sin push ni repositorio remoto sin preguntar.
- Pruebas reales (un `claude -p` corto con haiku, un `ffmpeg` real, un link corto). Pedir permiso antes de pruebas que consumen renders o mucho uso de la suscripción.
- **Antes de cambiar nada, preguntar:** ante cualquier petición o pregunta del usuario, hacerle primero preguntas cerradas con opciones (una recomendada) y, si hay alternativas visuales, enseñar ejemplos; implementar solo después de su respuesta.
