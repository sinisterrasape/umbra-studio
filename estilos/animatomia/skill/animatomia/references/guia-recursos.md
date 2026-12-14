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
| IMAGEN REAL, tarjeta, rótulo, etiquetas | `src/hud/` | archivo, cifras, anclas |

## Pendientes conocidos (se construyen cuando un guion los pida)
- Diorama de mitos (marco + escena montada paso a paso), animal «pariente» que explica (modelo + boca),
  panel «a la misma escala» + «● MICROSCOPIO REAL». Cómo los hace la referencia: `momentos_referencia.md`.
