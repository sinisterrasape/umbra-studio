# Mapa explicado

El mapa es el protagonista y la cámara, el narrador: aleja para entender, acerca para descubrir.

- **La geografía explica**: montañas, estrechos, ríos, distancias. Muestra primero el obstáculo y después la ruta.
- Un solo mapa que se recorre (`viaja` entre vistas) vale más que muchos mapas sueltos.
- Rutas de luz (`luz`) para lo que se mueve; `resalta` para un país; `distancia` calcula los kilómetros reales en línea recta.
- Tres o cuatro rótulos por plano. Mares en azul, lugares en blanco.
- Comprueba coordenadas y distancias; si algo es aproximado, escribe «unos».
- Fronteras actuales: en temas disputados o históricos, dilo.

Funciones propias: `mapa(v, { paleta })` (primero), `luz([[lon, lat]…], v, u, { color, w, barcos })`, `vuelo([lon, lat], [lon, lat], v, u)`, `resalta(país, v, u, color)`, `lugar([lon, lat], nombre, v, u, { tipo, dx, dy, align })`, `distancia([lon, lat], [lon, lat], v, u, { texto })`, `cifra(valor, frase, x, y, u, { align, color })`.

## Taller de dibujo (mismo vocabulario, con la materia de este estilo)

- **Trazados:** `R(x, y, w, h, radio)`, `E(x, y, rx, ry)`, `PL([[x, y]…])` (polígono), `LIN([x, y], [x, y]…)` (abierto), `SU(puntos, cerrado)` (curva suave), `SVG('M…')`, `estrella(x, y, r, puntas, 0.45)`, `poli(x, y, r, lados)`; `une(a, b)`, `mueve(trazado, x, y, escala, giro)`, `enRuta(trazado, 0–1)` → `[x, y, ángulo]` (en radianes; para `giro`, × 57.3).
- **Pintar:** `forma(trazado, 'rojo', { u, borde, w, alfa, materia, volumen })`, `linea(trazado, { color, w, u, discontinua: [14, 10], alfa })`. `u` de 0 a 1 = dibujándose. Colores: nombres de `PAL` o `#hex`.
- **Colocar:** `en(x, y, { escala, giro, espejo, alfa }, () => …)`, `recorta(trazado, () => …)`, `camara({ x, y, z, giro })` al empezar; `capa(0.4)` = lo siguiente se mueve menos (fondo); `pantalla(() => …)` = sin cámara; `nitido(() => …)` = encima del acabado.
- **Texto:** `texto('Hola', x, y, 80, { color, align, max, u, titulo: true, borde, wb, giro, sombra })`; `mide(texto, tamaño)`.
- **Gente:** `persona(x, y, alto, { pose, cara, ropa, pantalon, pelo, colorPelo, piel, anda: t * 7, habla, espejo, mira, lleva: () => … })`, pies en (x, y). Poses: normal, senala, celebra, piensa, duda, corre, sentado, lleva, saluda, triste, cae, empuja, brazos (o `{ d: [hombro, codo], i, pd, pi, inc, cab }` en grados). Caras: normal, feliz, triste, enfado, susto, dormido. Pelo: corto, largo, coleta, mono, calvo, gorra, casco, sombrero. Con gorro o sombrero, `melena: true` (o un color) añade pelo largo. También `gafas`, `barba`, `bigote`, `vestido`, `cabezaExtra: (r, y) => …`, `torso: () => …`.
- **Objetos:** `objeto('casa', x, y, alto, { color, color2, giro, espejo, t, … })`, base en (x, y). Hay: casa, edificio (pisos, columnas, luz 0–1), arbol, pino, palmera, arbusto, flor, planta, hoja, seta, montana, colina, roca, nube, sol, luna, estrella, gota, fuego, rayo, ola, coche, camion, bus, tren, bici, barco, velero, avion, cohete, globo, satelite, planeta, tierra, libro, mesa, silla, cama, lampara (luz), farola (luz), bombilla (luz), reloj (hora), corazon, cerebro, ojo (mira), mano, engranaje (dientes, gira), llave, candado (abierto), taza, botella, manzana, pan, pez, pajaro, gato, perro, mariposa, ordenador, telefono, camara, carta, maleta, caja, regalo, moneda (gira, signo), billete, saco, grafico (valores, crece), lupa, matraz, microscopio, puente, faro (luz), castillo, torre, valla, bandera, trofeo, corona, robot, bocina, virus, atomo, adn, chispa. Pásales `t` para que se muevan. Son la base: **combínalos, cámbialos y dibuja lo propio del tema con formas**; un vídeo hecho solo de objetos sueltos queda pobre.
- **Señalar:** `flecha([x, y], [x, y], { curva: 60, u, color, w })`, `globo('Texto', x, y, 48, { punta: [x, y], u, max })`, `transicion(u, 'iris' | 'barrido' | 'bandas' | 'fundido', color)` (llámala al final; en 0,5 la pantalla está tapada: cambia ahí de escena).

## Mapas de verdad (contornos reales, nombres en español)

- `encuadra(['Francia', 'Alemania'], .7)` → vista que los contiene; `vista({ centro: [lon, lat], ancho: grados })`; `vista({ tipo: 'globo', centro, r })`; `viaja(vistaA, vistaB, u)` para volar de una a otra.
- `traza('Colombia', v)` → contorno para `forma()`/`linea()`; `tierras(v, ['los que no'])` → todos los demás de una vez; `paises()` → `[{ nombre, centro, … }]`; `pais('Perú')`.
- `const [x, y] = v.punto([-74.08, 4.61])` (**longitud, latitud**, en ese orden) para ciudades; `ruta([lon, lat], [lon, lat], v)` → arco para `linea({ u })`; `km(a, b)` = distancia real.
- Las fronteras son las de hoy: si el guion es histórico, dilo con colores y rótulos, no inventes fronteras.
## Mapa físico

- `relieve(K, v, { paleta: 'noche' | 'dia' | 'papel' })` pinta a pantalla completa la vista plana `v`: costas reales, cordilleras y desiertos en su sitio, relieve sombreado. Encima van rutas, países y rótulos con `v.punto([lon, lat])`.
- Funciona de unos 4° de ancho a todo el mundo. El detalle fino del relieve es ilustrativo: no lo uses para afirmar la altura de un punto.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
