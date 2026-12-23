# Guía de recursos · LEY: todo lo que el guion pida se añade

Cada guion pide elementos distintos. En la fase de análisis se listan; en el guion se asignan a planos; en la
prueba se consiguen o se construyen. Lo nuevo se queda en el motor para los siguientes vídeos.

## Fuentes (solo gratis) y para qué sirve cada una
| Fuente | Para qué | Cómo |
|---|---|---|
| **Sketchfab** | animales concretos y modelos detallados (protagonista, presas, depredadores) | MCP de Blender (`search_sketchfab_models` / descarga) o link para que el usuario lo baje; solo descargables CC0/CC-BY |
| **Poly Haven** | HDRI de iluminación, texturas PBR (rocas, arena, madera), assets realistas base | MCP de Blender o descarga directa (CC0) |
| **Poly Pizza** | props rápidos y estilizados, low-poly ligeros (fondos, iconos 3D) | MCP de Blender (CC0/CC-BY) |
| **Código (Blender)** | larvas, gusanos, huevos, quistes, órganos, regla, globo, diorama | `blender/planos/comun.py` y los módulos de recursos |
| **Wikimedia Commons** | clips y fotos reales para «● IMAGEN REAL» y «● MICROSCOPIO REAL» | descarga con licencia libre y crédito |
| **Natural Earth** | mapas y fronteras para el globo (dominio público) | github.com/nvkelso/natural-earth-vector |

El MCP de Blender solo funciona con Blender abierto y el addon conectado («Connect to MCP server», puerto 9876).
El render del vídeo es siempre por script y sin interfaz: lo elegido con el MCP se apunta en `ESTADO.md`
(fuente, id, licencia, crédito, archivo) y se descarga a `public/modelos/temp/` o `blender/temp/`.

## El animal protagonista: fiel a la especie (como la referencia)
1. Busca **la especie exacta** por nombre científico en Sketchfab (MCP de Blender, solo descargables CC0/CC-BY).
2. Compárala con 2–3 fotogramas del animal en la referencia (`entrada/fotogramas/`): silueta, proporciones, forma de
   la concha o del cuerpo, color, brillo y translucidez.
3. Retócala en Blender hasta que se parezca. En el caracol ámbar, por ejemplo: concha alargada, fina y translúcida,
   piel con textura de celdas (Voronoi), tentáculos largos y saco con bandas verde y amarillo y punta roja con puntos.
4. Si no hay modelo de la especie, se modela por código siguiendo esos fotogramas: nunca un pariente genérico.
   Atajo probado (caracol ámbar, 2026-12-23: Sketchfab no tenía *Succinea*): se toma un modelo rigado del pariente
   («Snail» de misfit410), se borra la pieza que no encaja (la concha redonda) y se rehace por código con su forma
   real (helicoespiral logarítmica: vueltas, expansión y traslación medidas a ojo en los fotogramas), con los pesos
   medios de la pieza original para que siga a los mismos huesos y valgan los mismos clips. Ejemplo completo:
   `template/blender/ejemplos/caracol_ambar.py` (render de comprobación con `--vista`).
5. Guarda una ficha en `ESTADO.md` (fuente, licencia, crédito y en qué se retocó) y, si se reutiliza, en `modelos/`.

## Catálogo actual del motor
| Recurso | Dónde | Parámetros |
|---|---|---|
| Estudio con bokeh, luces, DOF, motion blur, grano | `blender/planos/comun.py` | colores, luces, enfoque |
| Cuerpo segmentado (larvas, gusanos, orugas) con cerdas, pseudopatas, ganchos | `comun.py` | segmentos, colores, cerdas |
| Orilla con piedra, fondo del río, bajo la superficie | `video.py` (+ `Escenarios.tsx` en three.js) | luz, niebla |
| Larva de quironómido + quiste | `larva_quironomido.py` | segmentos, colores |
| Globo con regiones resaltadas | `globo.py` | `continente:Asia`, `pais:France,Italy`, vistas |
| Regla con organismo y objeto de referencia | `regla.py` | cm, color, objeto |
| Rayos X con órganos y parásito | `video.py` + `src/escena/rayosx.ts` | fase, crecimiento |
| Mosquito, trucha, huevos, gusano libre | `video.py` / `Animales.tsx` | GLB temporal o código |
| Gráficos HUD: ciclo, polarizada, energía, semanas, fuente, cierre | `src/hud/Graficos.tsx` | textos |
| IMAGEN REAL (ventana o pantalla completa), tarjeta, rótulo, etiquetas v1/v2 | `src/hud/` | archivo, cifras, anclas, `fin` |
| Sellos (caja, gigante, contador, neón), cotas 3D, corchetes de enfoque, lupa | `src/hud/Sellos.tsx` | `sellos`, `medidas`, `enfoques`, `lupa` |
| Tarjetas `escala` (dedo, moneda, arroz, pelo frente al animal) y `porcentaje` (pictogramas que se encienden) | `src/hud/Tarjetas.tsx` | ilustraciones en `ILUSTRACIONES` |
| Tomas de cámara (10 presets) dentro del plano | `src/escena/camara.ts` | `camara.tomas` |
| Anclas a palabras de la voz | `src/tiempos.ts` + `scripts/gen_voz.py` | `en: P("palabra")` |
| Entrada «pop» de los actores al nombrarlos | `scripts/exportar_escena.ts` | `entrada` |
| Clips libres de Wikimedia con crédito | `scripts/bajar_real.py` | `npm run real` |
| Sonidos: pop, ding, golpe (sello), whoosh (toma), rayos | `scripts/gen_sfx.py` | — |

## Pendientes conocidos (se construyen cuando un guion los pida)
- Diorama de mitos (marco + escena montada paso a paso), animal «pariente» que explica (modelo + boca),
  «● MICROSCOPIO REAL», maniquí holográfico «a tu escala». Cómo los hace la referencia: `momentos_referencia.md`.
