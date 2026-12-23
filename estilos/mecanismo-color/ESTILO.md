# Mecanismo a color

Lámina 3D de colores planos sobre crema: cada sistema tiene **su color** y lo conserva todo el vídeo. Se entiende qué mueve a qué solo con mirarlo.

- Empieza por el mecanismo entero en marcha; después aísla cada sistema en el orden en que viaja la fuerza (energía → transmisión → control) y termina otra vez con todo.
- **El movimiento es verdad.** Los giros salen de los dientes, los émbolos de su biela, las palancas de su eje. Si algo gira, algo lo empuja y se ve el contacto.
- El rojo (`COLOR.acento`) solo para la pieza de la que habla la voz ahora mismo; luego vuelve a su color.
- El armazón va en gris neutro y puede quitarse o levantarse para ver dentro. Separa capas en altura para despejar, no las hagas transparentes.
- Rótulos pequeños y pocos; una cifra grande (`dato`) para la idea del vídeo. La cámara gira despacio: nunca más de 40° seguidos.
- Sirve también para procesos: una economía, un algoritmo o el corazón como máquina de piezas.

## Funciones (3D; piensa en un objeto de unos 100 de ancho; y hacia arriba)

- Crea las piezas **una vez**, fuera de `dibujar`: `const p = pieza(forma.caja(40,10,20,2), { color, x, y, z, rx, ry, rz, en: grupo })`; `grupo({ y })`. En `dibujar` solo cambias `p.position`, `p.rotation`, `p.visible` según `t`.
- `forma`: `caja(w,h,d,redondeo)`, `cilindro(r,h,rArriba)`, `aro(fuera,dentro,h)`, `esfera(r)`, `placa(contorno,h,agujeros)` con `rect(w,d,radio)`, `torno([[radio,altura]…])` (botellas, copas, cúpulas), `tubo(puntos,r)`, `muelle(r,h,vueltas,grosor)`, `engranaje(dientes,módulo,h,radios)`, `espiral(r0,r1,vueltas,grosor,h)`. `placa`, `aro`, `engranaje` y `espiral` van de y = 0 a h; `caja` y `cilindro`, centrados.
- `engranar(giroA,dientesA,dientesB,ángulo)` para que dos ruedas encajen (distancia = módulo × (zA + zB) / 2). `tenir(pieza,colorA,colorB,k)`, `corte('x'|'y'|'z',valor)` (abre el modelo; llámalo en cada fotograma), `corte(null)`.
- `camara({ mira: [x,y,z], az, el, radio, sube, lado })`: `radio` = lo que debe caber; el mismo valor encuadra bien en los dos formatos. Anímala con `claves`.
- Rótulos: `titular('Texto con *acento*',{ a, x, y, max, size })`, `etiqueta(punto o pieza,'Nombre',{ a, x, y, detalle, num, color })` (x a un lado del objeto), `dato('4.800','×','qué significa',{ a, x, y })`. `a` = 0–1 de aparición; retíralos con `* (1 - seg(…))`.
- `THREE` está disponible para lo que falte.
- Colores: `COLOR.armazon`, `energia`, `transmision`, `control`, `fluido`, `calor`, `acento`.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
