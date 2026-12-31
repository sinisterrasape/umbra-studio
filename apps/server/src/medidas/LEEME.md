# Medidor: cuánto tarda y qué gasta cada paso (2026-12-31, en pruebas)

Cada turno de IA y cada programa dejan una fila en la tabla `medidas`. Solo apunta: si falla, el vídeo sigue igual. Todo queda en el PC.

- **IA:** tiempo, modelo, tokens que lee por primera vez, que relee y que escribe, lo que ya trae cargado al arrancar (solo Claude) y acciones negadas. Los da cada programa oficial.
- **Programas** (voz, renders, ZIP): tiempo, espera en la cola y si coincidió con otro.
- **Equipo:** procesador, memoria y, solo con NVIDIA, gráfica. Son de todo el ordenador mientras dura el paso: aproximados. En Mac, sin gráfica.
- **Estimación** (`informe.ts`): mediana de los vídeos medidos de la misma familia, en proporción a la duración. Avisa si ninguno dura parecido.
- **Verlo:** desde `apps/server`, `npx tsx scripts/medidas.ts [--desde <Umbra>] [--estimar <estilo> <segundos>]`, o `GET /api/medidas`, `/api/medidas/:id` y `/api/medidas/estimar`. Todavía sin pantalla.
- **Las filas se conservan** al borrar un vídeo, sin título ni contenido: sirven para estimar.
- **Arranque de Claude** (`motores/claude.ts`): cada paso carga solo las herramientas de sus permisos, sin skills, conectores ni notas de la persona. Animatomía conserva los conectores (usa Blender). `test/arranque.test.ts --claude` lo compara con el programa real sin gastar cuenta: de unos 18 mil a 6 mil tokens con 40 skills de ejemplo.
- **Sin probar:** en un Mac, ni con un turno real de ChatGPT o Gemini (sus cuentas salen de su formato conocido).
