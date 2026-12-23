---
name: animatomia
description: 'Produce de principio a fin un vídeo «Animatomía»: anatomía animal en 3D narrada en segunda persona («Eres una mantis… y un gusano te obliga a ahogarte»), con estudio azul petróleo, rayos X que dejan ver órganos y parásitos, etiquetas HUD con línea guía, ventana «● IMAGEN REAL», tarjetas de datos, escenarios 3D dinámicos (orilla, fondo del río, bajo el agua…), todo el 3D renderizado en Blender y montado con Remotion, voz neural continua. Úsala cuando el usuario pida un vídeo de Animatomía, «eres un [animal]…», anatomía o parásitos de un animal en 3D, un remake de un vídeo del canal de referencia @faunatomia3d, o «/animatomia», aunque no nombre la skill.'
---

# Animatomía · v1.1 · generador de formato

> **Arranque: sigue `PROTOCOLO.md`.** El vídeo se hace por fases con pausas para aprobar (análisis · guion ·
> prueba en baja · entrega). Este archivo y las guías de `references/` son el manual de consulta: búscalos con
> `grep -n` y lee solo el rango que necesites.

**Lo fijo (ADN del estilo)** — detalle en `references/guia-estilo.md`:
- Narración en **segunda persona** («Eres un…», etiqueta «TÚ» en el primer plano), gancho en los 3 primeros
  segundos, «¿POR QUÉ?» hacia el s12, **lo más cruel al final**, cierre con pregunta al público y SUSCRÍBETE.
- Estudio oscuro azul petróleo (degradado radial `#133942 → #000C14`), polvo desenfocado, luz cálida arriba a la
  izquierda y contorno frío; escenarios 3D cuando la historia sale del estudio.
- **Rayos X**: corte seco a carcasa translúcida (Fresnel) con órganos y parásitos opacos, siempre **dentro** del cuerpo.
- **Regla general: el vídeo se parece lo más posible a la referencia** (base comprobada): se copia el cómo
  (orden de ideas, ganchos y promesas, tomas, rótulos, recursos), no las frases.
- HUD como el vídeo del caracol: etiquetas v1 (barra lateral lima, entran y salen en 0,25 s), sellos de impacto
  (AL FINAL, ZOMBI, contador, neón), cotas, corchetes de enfoque, lupa, tarjetas `escala` y `porcentaje`,
  «● IMAGEN REAL» a pantalla completa o en ventana grande, fuente del dato abajo a la izquierda.
- **Algo nuevo en pantalla cada 2–3 s**: varias tomas por plano (`camara.tomas`: detalle, contrapicado, pov,
  cenital…), y lo que nombra el narrador entra al nombrarlo (`en: P("palabra")`). Nunca cámara al hombro.
- Voz **`es-MX-JorgeNeural`** a **≈2,7 palabras/s** con pausas naturales (`npm run voz` busca el rate solo), con
  técnicas de enganche (ver `references/guia-guion.md`). La duración la marca la historia.
- **Todo el 3D se renderiza en Blender** (Cycles en la GPU); Remotion solo pone HUD, voz, música y cortes.

**Lo que cambia en cada vídeo:** el animal protagonista, la historia (parásito, caza, defensa, reproducción…),
los animales secundarios, los escenarios y **los recursos que pida el guion**.

## LEY de los recursos (decisión de la usuaria, 2026-12-13)
**Todo recurso que el guion requiera se añade.** Cada guion pide cosas distintas: mapa o globo con regiones,
regla u objeto de escala, panel «a la misma escala» + «● MICROSCOPIO REAL», diorama para explicar un mito,
animal «pariente» que explica, otros animales, clips reales, música y efectos. Si el motor no lo tiene, se
construye (en `blender/planos/` y, si hace falta, en el HUD), se reutiliza en vídeos futuros y se documenta aquí.
Catálogo y fuentes: `references/guia-recursos.md`.

## Regla de los modelos y descargas
Modelos 3D, HDRI, texturas y clips reales **se descargan para cada vídeo, se usan y se borran** al terminar
(preguntando antes de borrar: `npm run limpiar-recursos`). **Nunca van a git.** Solo herramientas gratis.
Orden para los animales: (1) Sketchfab (descargable y con licencia libre, por el MCP de Blender si está
conectado); (2) si no hay, links para que el usuario lo descargue; (3) generar gratis en su PC. Organismos
simples (larvas, gusanos, huevos, quistes) se modelan por código en Blender (`comun.py`, generador segmentado).
Créditos CC-BY en la descripción del vídeo.

## Paso 0 · Encuesta (siempre, antes de generar)
Si el usuario pasa un vídeo de referencia: analízalo primero (`PROTOCOLO.md`, A1) y rellena tú la encuesta.
Pregunta solo lo que falte, con opciones cerradas y una recomendada.

```
ENCUESTA INICIAL — Animatomía

1. Animal protagonista (especie) y de qué trata (parásito, caza, defensa, ciclo de vida…):
2. Historia: ¿misma que la referencia con guion propio, o una nueva?
3. Bloques (por defecto: gancho → cómo empieza → dentro de ti → el giro → el desenlace → cierre):
4. Animales secundarios que salen:
5. Escenarios (estudio + 3D: orilla, fondo del río, bajo el agua, hojarasca, cueva, cielo…):
6. Recursos especiales que pide la historia (mapa, escala, microscopio, mito, pariente, clips reales…):
7. Duración (por defecto ~3 min) y título:
8. Idioma y voz (por defecto español, es-MX-JorgeNeural a ≈2,7 palabras/s), formatos (vídeo largo 16:9,
   Short vertical 9:16 o ambos) e idiomas adicionales del ZIP, con lo que lleva cada uno (audio doblado del
   vídeo largo y/o del Short, subtítulos, metadatos). En Umbra Studio ya vienen elegidos en `umbra_opciones.json`:
9. Nombre del canal en el cierre (por defecto ANIMATOMÍA) y pregunta final al público:
10. ¿Algo más?
```

## Cómo es el proyecto (plantilla `template/`)
- `src/guiones/<id>.ts`: el guion. Cada **beat = un plano**: `texto`, `camara {desde, hasta, mira, mira2?, fov?,
  orbita?}`, `escenario`, `luz`, `mantis` (el animal protagonista: `pos`, `rot`, `inclina`, `hasta`, `oculta`,
  `desaparece`), `anim` (`caminar`, `ataque`, `cabeza`, `clip`, `salto`), `rayosX`, `gusano` (lo que hay dentro:
  `capsula`/`larva`/`enrollado` + `crecer`), `actores[]` (`tipo`, `pos`, `hasta`, `luego`, `rot`, `inclinar`,
  `escala`, `en`, `dura`, `fin`, `luz`, `grosor`), `etiquetas[]` (ancla en el cuerpo, punto fijo o
  `{actor: n}`), `rotulo`, `tarjeta`, `graficos[]` (`ciclo`, `polarizada`, `energia`, `semanas`, `fuente`,
  `cierre`), `imagenReal`, `lento`. Ejemplo completo: `references/ejemplo-mantis-gordiano/guion.ts`.
- **Short vertical 9:16:** `export const SHORT: Beat[]` en el mismo guion (`[]` si no hay Short), con planos
  propios (ids `s01`, `s02`…), 30–60 s, gancho en el primer segundo y texto condensado. Puede partir de planos del
  vídeo largo (`vertical()` del ejemplo: cámara más lejos, cajas a la izquierda), pero el encuadre vertical es
  estrecho: mejor de tres cuartos o de frente que de perfil. Cajas de etiqueta en fracción de 1080×1920. Los
  gráficos `ciclo`, `polarizada`, `energia` y `semanas` están pensados para 16:9: en el Short usa etiquetas,
  rótulos, tarjetas, `fuente`, `cierre` e IMAGEN REAL. Composición `Short`; Blender lo renderiza en vertical
  (`npm run blender-baja-short|blender-hd-short`), revisión con `npm run fotogramas -- --short`.
- `src/guion.ts`: tipos, colores (`ESTILO`), `MOTOR_3D = "blender"` y `MODELO` (archivo GLB, orientación a +X,
  largo, anatomía medida para órganos y anclas, crédito).
- `src/tiempos.ts`: duración de cada plano = voz + 0,15 s; si existe `public/audio/tramos_fijos.json`, manda
  (sirve para cambiar la voz sin volver a renderizar Blender). `TRAMOS_LARGO` / `TRAMOS_SHORT`; la variante activa
  (`usarVariante`, `--short` en los scripts) decide qué planos leen cámara, animal y etiquetas.
- `src/sonidos.ts`: efectos y música de cada plano (los usa el vídeo y `scripts/gen_base.py`, que monta la base sin
  voz de los doblajes sin volver a renderizar).
- `scripts/gen_voz.py`: edge-tts por beat, recorta silencios y acorta pausas internas a 0,15 s; con duraciones
  fijas ajusta el rate de cada frase (+5 % a +45 %) para llenar su plano.
- `scripts/exportar_escena.ts` → `out/escena.json`: cámara, animal y actores **por fotograma**, calculados con las
  mismas funciones que anclan las etiquetas. Blender lee eso: lo que renderiza casa con el HUD.
- `blender/planos/video.py` (un plano por llamada), `comun.py` (estudio, luces, DOF, motion blur, AgX, grano,
  cuerpos segmentados), `globo.py`, `regla.py`, `larva_quironomido.py`; `blender/rig_animal.py` + `<animal>.rig.json`
  convierten un GLB estático en uno con esqueleto y clips (`reposo`, `andar`, `zarpazo`, `comer`, `saltar`, `flotar`).
- `scripts/render_blender.mjs` (`npm run blender-baja|blender-hd`, `--short` para el Short): renderiza todos los
  planos con caché por plano.
- **Doblajes y entrega** (`references/guia-localizacion.md`): `localization/<código>.json` por idioma →
  `npm run check` → `npm run bed` / `bed-short` (base sin voz) → `npm run entrega` (`localizar.py`: doblaje
  sincronizado con edge-tts, SRT, metadatos con fuentes y créditos, `out/Entrega_Final.zip` con la misma estructura
  que 100vs100) → `npm run tempos` → `npm run verificar`. Con `umbra_opciones.json`, solo lo elegido.

**Animal nuevo:** descarga el GLB (Sketchfab), `MODELO` con su orientación y largo, mide la anatomía (abdomen,
recorrido del intestino, anclas) y crea `blender/<animal>.rig.json` (huesos y radios; ver el de la mantis).
Si el cuerpo es de otro tipo (vertebrado, cefalópodo, sin patas…), añade sus clips en `rig_animal.py` y avisa
al usuario: es una pieza nueva del motor.

## Tiempos de render medidos (RTX 5050, Cycles, 960×540, 48 muestras)
Estudio 0,8–1,4 s/fotograma · orilla 0,9–1,2 · fondo del río 1,6–2,9 · bajo el agua 2,1–3,4. Vídeo de 2:25
(4.352 fotogramas) ≈ 2 h en baja; en 1080p, 3–4 veces más. Remotion monta el vídeo en ~3 min.

## Ejemplos
- `references/ejemplo-mantis-gordiano/`: mantis religiosa + gusano gordiano (ref. CeQaYbZ9_DY), 22 planos,
  2:25, guion, narración aprobada, duraciones fijas y créditos.
- `references/momentos_referencia.md`: cómo resuelve el canal de referencia la rana «pariente», el globo, el
  mito, la regla, el microscopio y la larva (para copiar el **cómo**, nunca el contenido).

## Historial
- v1.0 (2026-12-14): primera versión, desde las pruebas de la mantis (three.js → Blender, voz de Jorge continua).
- v1.1 (2026-12-14): Short vertical 9:16 (`SHORT`, composición `Short`, Blender en vertical, HUD adaptable),
  doblajes, subtítulos y metadatos por idioma y `Entrega_Final.zip`; idioma, voz, formatos e idiomas elegidos por
  el usuario (`umbra_opciones.json`).
