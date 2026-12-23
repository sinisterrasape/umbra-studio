# Pictogramas

Una señal de aeropuerto con vida propia. Humor seco: figuras sin cara que hacen exactamente lo que dice la voz.

- **Un panel de color por idea** (`panel`): azul informa, verde sale bien, rojo prohíbe, amarillo avisa. Cambio en seco.
- Figuras blancas sin cara (`picto`): la postura lo dice todo. Exagera ángulos.
- Objetos en silueta de un solo color, gruesos, sin detalle interior.
- Rótulos cortos con tono de norma: «No insista». La gracia está en lo oficial.
- Bucles: correr, girar, caer una y otra vez como una señal animada.

Funciones propias: `panel(color)` (primero), `picto(x, y, alto, { pose, anda, color, falda, d, i, pd, pi, inc, lleva })`, `senal('cuadro' | 'circulo' | 'prohibido' | 'aviso', x, y, r, u, () => …)`, `flechon(x, y, tamaño, giro, u)`, `rotulo(texto, x, y, tamaño, u, { max, lineas })`.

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
