# Oficina de Umbra (prueba aislada)

Enseña en 3D y en 2D quién hace qué en tu Umbra. **Solo mira**: no aprueba, no cancela y no escribe nada. Vive en la rama `claude/command-center`; Umbra no la conoce.

- **Abrir:** doble clic en `abrir.cmd`, o `node apps/command-center/servidor.mjs` → http://localhost:4327. Umbra tiene que estar abierta.
- **Verla dentro de Umbra (maqueta):** doble clic en `ver-en-umbra.cmd`, o `node apps/command-center/umbra/maqueta.mjs` → http://localhost:4329. Son las pantallas reales de `apps/web`, que no se modifican: los cambios (`CAMBIOS` en `umbra/maqueta.mjs`) se aplican al vuelo. Arriba se elige el sitio: sección propia, Inicio o Proyectos. Los proyectos son simulados, dura 3 horas y no deja actualizar, publicar ni conectar cuentas.
- **Cómo mira:** cada segundo comprueba que Umbra está abierta, lee `datos/plataforma.db` en solo lectura y cierra el archivo (`lector.mjs`). Con Umbra cerrada no toca sus archivos.
- **Quién es quién:** `EQUIPO` y `DE_FASE` en `lector.mjs`; colores y aspecto en `web/escena.js`.
- **Sin instalar nada:** usa three.js, esbuild y better-sqlite3 de la Umbra principal, por estar dentro de su carpeta.
- **Ritmo:** 30 fotogramas por segundo con trabajo, 12 en reposo y 4 mientras la tarjeta gráfica renderiza un vídeo.
- **Pruebas:** `node --test apps/command-center/test/`. Para verla moverse sin gastar: `npx tsx apps/command-center/test/ensayo.mts` abre una Umbra de mentira en :4319 (IA simulada, datos temporales); se mira con `PLATAFORMA_DATOS=<ruta que imprime> PLATAFORMA_PORT=4319 OFICINA_PORT=4328`.

**Límites conocidos:** Tendencias y Productos solo cuentan el paso en que van; la Revisora todavía no existe; los avisos de Windows llegan solo con la página abierta.

**Si no convence:** `git worktree remove .claude/worktrees/command-center` y `git branch -D claude/command-center`.
