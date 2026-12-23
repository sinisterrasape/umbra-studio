# Guía de estilo · ADN visual de Animatomía

Medido en las referencias (4 vídeos del canal @faunatomia3d: ejG60V0Lc58, vLeCx7fSBs0, CeQaYbZ9_DY, et_2mySnURY;
368 planos analizados) y ajustado en las pruebas de la mantis (2026-12-13/14).

## Ritmo
- 11–13 cortes por minuto; planos de 2,4–14 s. 74–98 % del vídeo es render 3D; el resto, clips reales y gráficos.
- **Algo nuevo en pantalla cada 2–3 s** (toma, actor que entra al nombrarlo, etiqueta, sello); máximo 3,5 s.
- Voz a ≈2,7 palabras/s con pausas naturales; el corte cae al acabar la frase. Golpe sonoro en el corte a rayos X,
  «pop» en cada etiqueta, «ding» en rótulos y tarjetas, música suave de fondo.

## Color y luz
- Estudio: degradado radial `#133942` (centro) → `#000C14` (borde), viñeta, motas de polvo desenfocadas (bokeh
  `#7FE3FF`). Luz principal cálida arriba-izquierda + contorno azul frío. Sombra de contacto suave en suelo invisible.
- Rayos X: carcasa Fresnel del color del vídeo (`#7DFF9A` verde en la mantis; el canal usa cian, verde o ámbar),
  órganos opacos y planos: intestino `#EF5B24`, parásito `#E3CB93`.
- Tarjetas: panel `#0C0F14` con borde `#354353`, título cian `#80E7FE` espaciado, cifra amarilla `#FFC548`,
  ilustración plana (dedo con uña, caracolitos). IMAGEN REAL: **a pantalla completa** (`pantalla: "completa"`) o en
  una ventana grande abajo a la derecha (40 % de ancho); chip con punto rojo `#FF484F`.
- Exteriores: atardecer coherente en todo un bloque; bajo el agua turquesa denso con rayos y partículas.

## HUD (como el vídeo del caracol; `ESTILO.etiqueta = "v1"`)
- **Etiquetas v1:**
  - caja gris oscura `#12171F` redondeada con borde fino y **barra de color a la izquierda** (lima `#A7F058`);
  - título blanco en mayúsculas extra-negritas (Montserrat);
  - punto + línea guía lima que se dibuja en 0,25 s;
  - **salen** con un fundido de 0,25 s a los 3,5 s (o en `fin`) y se encadenan en el mismo sitio.

  La v2 (corchetes) sigue disponible con `ESTILO.etiqueta = "v2"`.
- **Sellos** (`sellos`), con golpe de escala y sonido:
  - `caja`: amarillo «AL FINAL», rojo «TE LO VAS A COMER TÚ», inclinada −3°;
  - `gigante`: «ZOMBI» en lima;
  - `contador`: «2 OJOS»;
  - `neon`: «COMIDA RÁPIDA / ABIERTO».
- **Cotas** (`medidas`) entre dos puntos 3D con texto («+1/3»). **Corchetes de enfoque** (`enfoques`) sobre ojos o
  sobre un depredador. **Lupa** (`lupa`) que amplía el vídeo del plano sobre algo diminuto.
- **Rótulo grande** con brillo («¿POR QUÉ?»), sin caja. Fuente del dato abajo a la izquierda.
- Nada de HUD tapa la cabeza ni la zona de la que se habla.

## Cámara (`camara.tomas`: varias tomas por plano, como la referencia)
- Presets en `src/escena/camara.ts`:
  - `general` (3/4 que se acerca), `pushin`;
  - `detalle` (macro, fov 28);
  - `contrapicado` (el animal trepando, alto), `picado`, `cenital` (huevos, placa);
  - `travelling` (lateral), `orbita` (~50°);
  - `pov` (desde los ojos de otro animal: el pájaro que mira), `libre`.
- Entre tomas, viaje de 0,45 s con un «whoosh» suave (o `corte: true`).
- No repitas el mismo tipo seguido; al menos 4–5 tipos por minuto (`comprobar` avisa).
- Siempre en movimiento, con aceleración y frenado suaves. Sin cámara al hombro. Desenfoque de fondo real.

## Escenario
- **Estudio limpio de la referencia:** fondo azul petróleo, la hoja gigante como suelo que se pierde en la niebla y
  bokeh pequeño y tenue. **Nada de hojas ni ramas delante de la cámara ni colgando encima.**
- El mismo fondo en todo el vídeo, también en los planos del pájaro (rama sobre el fondo azul; nunca fondo blanco).

## Rayos X
- Corte seco del animal opaco a la carcasa translúcida (mismo encuadre). Carcasa fresnel tenue del color del vídeo.
- **Órganos de colores planos y saturados (atlas médico)**, `ESTILO.organos`: intestino naranja `#EF5B24`,
  glándula marrón, estómago naranja claro, músculo rosa, parásito verde-amarillo, larvas amarillas. Nunca todo
  crema o blanco: tienen que leerse a la primera.
