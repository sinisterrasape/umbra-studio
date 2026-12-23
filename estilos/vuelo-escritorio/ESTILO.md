# Vuelo sobre el escritorio

Una sola toma sobre una mesa real: cada parada es una idea y la línea las une.

- Coloca **todas las piezas del guion sobre la mesa desde el principio**, separadas; la cámara vuela de una a otra (`vuelo`). Al final se aleja y se ve el conjunto.
- Cada parada: una `ficha` o un `movil` con 1–5 palabras y un dibujo claro, más un objeto con volumen.
- La `senda` avanza con la voz y guía la mirada.
- Luz de ventana, colores limpios sobre tapete claro. Pocos objetos de atrezo (`taza`, `lapiz`, `notas`), solo para dar escala.
- La cámara acelera y frena suave, nunca gira más de 25°.
- En vertical, deja las paradas a 9 o más unidades de distancia para que no se vean dos a la vez.

Funciones propias (dentro de `M.fotograma`): `vuelo(t, [[segundo, { x, z, cabe, az, el }]…])` (primero), `mesa({ tapete, madera })`, `ficha('id', x, z, ancho, fondo, (w, h) => dibujo, { giro, u, vivo })`, `movil('id', x, z, (w, h) => pantalla, { giro, u })`, `senda([[x, z]…], u, color)`, `taza`, `lapiz`, `notas(x, z, texto, giro, color)`.

## Taller de dibujo (mismo vocabulario, con la materia de este estilo)

- **Trazados:** `R(x, y, w, h, radio)`, `E(x, y, rx, ry)`, `PL([[x, y]…])` (polígono), `LIN([x, y], [x, y]…)` (abierto), `SU(puntos, cerrado)` (curva suave), `SVG('M…')`, `estrella(x, y, r, puntas, 0.45)`, `poli(x, y, r, lados)`; `une(a, b)`, `mueve(trazado, x, y, escala, giro)`, `enRuta(trazado, 0–1)` → `[x, y, ángulo]` (en radianes; para `giro`, × 57.3).
- **Pintar:** `forma(trazado, 'rojo', { u, borde, w, alfa, materia, volumen })`, `linea(trazado, { color, w, u, discontinua: [14, 10], alfa })`. `u` de 0 a 1 = dibujándose. Colores: nombres de `PAL` o `#hex`.
- **Colocar:** `en(x, y, { escala, giro, espejo, alfa }, () => …)`, `recorta(trazado, () => …)`, `camara({ x, y, z, giro })` al empezar; `capa(0.4)` = lo siguiente se mueve menos (fondo); `pantalla(() => …)` = sin cámara; `nitido(() => …)` = encima del acabado.
- **Texto:** `texto('Hola', x, y, 80, { color, align, max, u, titulo: true, borde, wb, giro, sombra })`; `mide(texto, tamaño)`.
- **Gente:** `persona(x, y, alto, { pose, cara, ropa, pantalon, pelo, colorPelo, piel, anda: t * 7, habla, espejo, mira, lleva: () => … })`, pies en (x, y). Poses: normal, senala, celebra, piensa, duda, corre, sentado, lleva, saluda, triste, cae, empuja, brazos (o `{ d: [hombro, codo], i, pd, pi, inc, cab }` en grados). Caras: normal, feliz, triste, enfado, susto, dormido. Pelo: corto, largo, coleta, mono, calvo, gorra, casco, sombrero. Con gorro o sombrero, `melena: true` (o un color) añade pelo largo. También `gafas`, `barba`, `bigote`, `vestido`, `cabezaExtra: (r, y) => …`, `torso: () => …`.
- **Objetos:** `objeto('casa', x, y, alto, { color, color2, giro, espejo, t, … })`, base en (x, y). Hay: casa, edificio (pisos, columnas, luz 0–1), arbol, pino, palmera, arbusto, flor, planta, hoja, seta, montana, colina, roca, nube, sol, luna, estrella, gota, fuego, rayo, ola, coche, camion, bus, tren, bici, barco, velero, avion, cohete, globo, satelite, planeta, tierra, libro, mesa, silla, cama, lampara (luz), farola (luz), bombilla (luz), reloj (hora), corazon, cerebro, ojo (mira), mano, engranaje (dientes, gira), llave, candado (abierto), taza, botella, manzana, pan, pez, pajaro, gato, perro, mariposa, ordenador, telefono, camara, carta, maleta, caja, regalo, moneda (gira, signo), billete, saco, grafico (valores, crece), lupa, matraz, microscopio, puente, faro (luz), castillo, torre, valla, bandera, trofeo, corona, robot, bocina, virus, atomo, adn, chispa. Pásales `t` para que se muevan. Son la base: **combínalos, cámbialos y dibuja lo propio del tema con formas**; un vídeo hecho solo de objetos sueltos queda pobre.
- **Señalar:** `flecha([x, y], [x, y], { curva: 60, u, color, w })`, `globo('Texto', x, y, 48, { punta: [x, y], u, max })`, `transicion(u, 'iris' | 'barrido' | 'bandas' | 'fundido', color)` (llámala al final; en 0,5 la pantalla está tapada: cambia ahí de escena).

## Maqueta 3D

Se describe entera en cada fotograma, como un dibujo. **Y es arriba**; la base de cada pieza está en `y`. Unidad libre (piensa en metros).

- `M.fotograma(() => { … }, { cielo, sol: { de, color, fuerza }, relleno: [cielo, suelo, fuerza], niebla })` pinta la maqueta; lo que dibujes después con el taller (títulos, flechas) queda encima.
- `M.camara({ mira: [x, y, z], az, el, cabe: radio que se debe ver, fov, sube, lado })` o `{ desde: [x, y, z], mira }`. Sirve igual en 16:9 y 9:16; ánimala con `claves` o `lerp`.
- Piezas: `M.caja · redonda · cilindro · cono · esfera · gema · roca · hexagono · piramide · tejado · aro(x, y, z, ancho, alto, fondo, color, { giro, gx, gz, materia })`. Materias: mate, plastico, metal, luz (brilla), cristal, agua. `M.barra([a], [b], grosor, color)`, `M.torno('id', [[radio, altura]…], color, x, y, z)`, `M.placa('id', trazado, grosor, color, x, y, z)`.
- `M.en(x, y, z, { giro, gx, gz, escala }, () => …)` agrupa; `M.muneco(x, y, z, alto, { ropa, pantalon, pelo, giro, anda: t * 7, brazos: 'arriba' | 'senala' })`.
- `M.lamina('id', x, y, z, ancho, alto, (w, h) => dibujo del taller en w × h píxeles, { px, vivo, giro, gx, mira, luz, pixel })`: cualquier dibujo 2D puesto en el espacio (cartel, pantalla, árbol de papel, suelo con `gx: -90`). Con `vivo: true` se redibuja; si no, solo cuando cambia `clave`.
- `M.foco(x, y, z, color, fuerza, alcance)` (hasta 6), `M.desenfoque(0–3)`, `const [x, y] = M.punto(x, y, z)` para rotular.
- Entran y salen las piezas con su escala o su altura (`lerp`, `eo`, `back`); nada aparece de golpe sin motivo.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
