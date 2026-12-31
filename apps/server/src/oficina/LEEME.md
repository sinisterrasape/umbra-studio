# Oficina: quién hace qué (2026-12-31, en pruebas)

Sección propia `#/oficina`, solo en el PC y **apagada de serie** (Ajustes → «Oficina (en pruebas)»; se recuerda en cada navegador). Enseña en 3D o 2D a siete personajes, uno por oficio, con lo que Umbra hace de verdad.

- **Solo enseña.** Lee fases, eventos, trabajos y tareas; no escribe nada ni cambia cómo se hacen los vídeos. «Revisar y aprobar» lleva a la página del proyecto.
- **Servidor** (`apps/server/src/oficina/foto.ts`): `GET /api/oficina/esperan` (quién te necesita) y `/api/oficina/directo` (SSE). Una sola cuenta para todas las páginas, y ninguna si nadie mira.
- **Web** (`apps/web/src/oficina/`): `encendida.tsx` (interruptor, número de la barra cada 5 s y avisos de Windows), `Oficina.tsx` (pantalla), `escena.js` (three.js, en un archivo aparte que solo se descarga al abrirla). Con la pestaña tapada suelta la conexión.
- **Quién es quién:** entrada → Bruno (Director, es código); análisis y Tendencias → Leo; guion → Vera; prueba → Nico; preparar y entrega → Marta; Productos → Teo; limpieza → Dora (`../limpieza/`, sin mesa: barre el pasillo y, si no hay nada que limpiar, reparte café; quieta durante un render). Las máquinas son los trabajos de la cola.
- **Ritmo:** 30 fotogramas por segundo con trabajo, 12 en reposo y 4 mientras la tarjeta gráfica renderiza.
- **Fuera, con su propio plan:** Revisora, memoria, Director con IA y elegir en qué pasos se para cada vídeo.
- **Verla sin gastar:** `npm run build` y, desde `apps/server`, `npx tsx test/oficina-demo.ts` → http://localhost:4329.
