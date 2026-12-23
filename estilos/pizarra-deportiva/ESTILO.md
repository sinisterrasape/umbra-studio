# Pizarra deportiva

El comentarista para la imagen y te enseña lo que se te había escapado.

- **Juego → pausa → explicación → se reanuda.** La pausa es el corazón: ahí se iluminan zonas y se dibujan flechas.
- Una idea por pausa: quién está libre, dónde está el hueco, qué carrera engaña.
- Amarillo para señalar, siempre. Los equipos, en dos colores claros y distintos.
- Las posiciones se dan en metros del campo (105 × 68): dibuja la jugada con sentido.
- Sirve para ajedrez, batallas, tráfico o cocina: cambia el campo por tu tablero y conserva el resto.
- Equipos y jugadores inventados o descritos sin escudos ni patrocinadores.

Funciones propias: `tele({ x, y, z, incl })` y `campo()` (primero), `luz([[x, y, radio]…], u)`, `jugadores([{ x, y, equipo, n, corre }…])`, `anillo(x, y, u)`, `pase([[x, y]…], u, { alto, color })`, `balon(x, y, alto)`, `nota(texto, x, y, alto, u, { dx, dy })`, `congelado(texto, u)`, `marcador(a, n, b, m, minuto)`, `p(x, y, alto)` → pantalla.

## Taller de dibujo (mismo vocabulario, con la materia de este estilo)

- **Trazados:** `R(x, y, w, h, radio)`, `E(x, y, rx, ry)`, `PL([[x, y]…])` (polígono), `LIN([x, y], [x, y]…)` (abierto), `SU(puntos, cerrado)` (curva suave), `SVG('M…')`, `estrella(x, y, r, puntas, 0.45)`, `poli(x, y, r, lados)`; `une(a, b)`, `mueve(trazado, x, y, escala, giro)`, `enRuta(trazado, 0–1)` → `[x, y, ángulo]` (en radianes; para `giro`, × 57.3).
- **Pintar:** `forma(trazado, 'rojo', { u, borde, w, alfa, materia, volumen })`, `linea(trazado, { color, w, u, discontinua: [14, 10], alfa })`. `u` de 0 a 1 = dibujándose. Colores: nombres de `PAL` o `#hex`.
- **Colocar:** `en(x, y, { escala, giro, espejo, alfa }, () => …)`, `recorta(trazado, () => …)`, `camara({ x, y, z, giro })` al empezar; `capa(0.4)` = lo siguiente se mueve menos (fondo); `pantalla(() => …)` = sin cámara; `nitido(() => …)` = encima del acabado.
- **Texto:** `texto('Hola', x, y, 80, { color, align, max, u, titulo: true, borde, wb, giro, sombra })`; `mide(texto, tamaño)`.
- **Gente:** `persona(x, y, alto, { pose, cara, ropa, pantalon, pelo, colorPelo, piel, anda: t * 7, habla, espejo, mira, lleva: () => … })`, pies en (x, y). Poses: normal, senala, celebra, piensa, duda, corre, sentado, lleva, saluda, triste, cae, empuja, brazos (o `{ d: [hombro, codo], i, pd, pi, inc, cab }` en grados). Caras: normal, feliz, triste, enfado, susto, dormido. Pelo: corto, largo, coleta, mono, calvo, gorra, casco, sombrero. Con gorro o sombrero, `melena: true` (o un color) añade pelo largo. También `gafas`, `barba`, `bigote`, `vestido`, `cabezaExtra: (r, y) => …`, `torso: () => …`.
- **Objetos:** `objeto('casa', x, y, alto, { color, color2, giro, espejo, t, … })`, base en (x, y). Hay: casa, edificio (pisos, columnas, luz 0–1), arbol, pino, palmera, arbusto, flor, planta, hoja, seta, montana, colina, roca, nube, sol, luna, estrella, gota, fuego, rayo, ola, coche, camion, bus, tren, bici, barco, velero, avion, cohete, globo, satelite, planeta, tierra, libro, mesa, silla, cama, lampara (luz), farola (luz), bombilla (luz), reloj (hora), corazon, cerebro, ojo (mira), mano, engranaje (dientes, gira), llave, candado (abierto), taza, botella, manzana, pan, pez, pajaro, gato, perro, mariposa, ordenador, telefono, camara, carta, maleta, caja, regalo, moneda (gira, signo), billete, saco, grafico (valores, crece), lupa, matraz, microscopio, puente, faro (luz), castillo, torre, valla, bandera, trofeo, corona, robot, bocina, virus, atomo, adn, chispa. Pásales `t` para que se muevan. Son la base: **combínalos, cámbialos y dibuja lo propio del tema con formas**; un vídeo hecho solo de objetos sueltos queda pobre.
- **Señalar:** `flecha([x, y], [x, y], { curva: 60, u, color, w })`, `globo('Texto', x, y, 48, { punta: [x, y], u, max })`, `transicion(u, 'iris' | 'barrido' | 'bandas' | 'fundido', color)` (llámala al final; en 0,5 la pantalla está tapada: cambia ahí de escena).

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
