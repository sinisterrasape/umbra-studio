# Trazador

Una pluma mecánica dibuja sobre papel real, con luz de tarde y su sombra. Hipnótico y preciso: el espectador se queda para ver **qué está dibujando**.

- **La pluma manda.** Todo lo que aparece lo ha trazado ella, en orden, y se queda. Retrasa lo que revela el dibujo: primero el contorno, al final la pista que lo explica.
- La cámara acompaña: de cerca y rasante mientras dibuja lo importante; cenital y entera para entenderlo. Movimientos lentos, sin cortes bruscos.
- Pocas tintas: negra para la estructura, parda o gris para el relleno, **roja solo para la respuesta** (la ruta, el punto, la cifra).
- Dibuja con líneas: curvas de nivel, rayados, circuitos, retratos por contornos, gráficas. Nada de manchas rellenas.
- Reparte los trazos por la línea de voz que los cuenta; un trazo largo dura 1–3 s. Los rellenos grandes pueden ir sin pluma (`pluma: false`) o ya dibujados.
- Mapas y gráficas: que la forma sea reconocible y las cifras, del guion. Si no tienes las coordenadas reales, no lo presentes como mapa exacto.

## Funciones (papel en mm: `HOJA`, 480 × 270 o 270 × 480; y hacia abajo)

- `trazar(pts,{ a, b, tinta, w, cerrado, pluma })` (a y b en segundos; sin ellos, ya está dibujado), `enSerie([pts…],a,b,{ tinta, w })`, `escribir(s,x,y,mm,{ a, b, tinta, align })`.
- `circulo(x,y,r)`, `rayado(polígono,separación,ángulo)`, `curvas(altura,[x0,y0,x1,y1],niveles,paso)` → `[{ nivel, pts }]` (calcúlalas una vez, fuera de `dibujar`).
- `camara({ x, y, ancho, inclina, giro })`: inclina 0 = cenital, 30–50 = de cerca; `punta(t)` → `{ x, y }` para seguir la pluma (después de declarar los trazos). `esperar(x,y)`.
- `rotulo(s,x,y,px,{ u, alfa })` texto limpio en pantalla. Tintas: negra, roja, parda, azul, gris, verde.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
