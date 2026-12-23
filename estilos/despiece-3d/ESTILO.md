# Despiece 3D

Foto de estudio en movimiento: fondo oscuro, luz de lado y materiales que se creen. El producto se abre en el aire, pieza a pieza, y se vuelve a cerrar.

- Ritmo: producto entero (deseo) → **se separa** en un eje claro → paseo por las dos o tres piezas que importan → **se cierra** con un golpe → cifra o frase final.
- Las piezas se separan en el orden en que se desmontarían y a distancias parecidas. Casi siempre en vertical: funciona en los dos formatos.
- **Materiales** (`MAT`): metal con metal, plástico mate, goma, cristal, cobre. Uno o dos acentos naranjas en todo el producto. Redondea siempre los cantos (`caja(…, redondeo)`).
- Detalle donde se acerca la cámara: tornillos, ranuras, contactos, estrías. Repite piezas pequeñas con un bucle.
- `desenfoque(9000)` solo en primeros planos; en el despiece entero, todo nítido. Cámara lenta, sin sacudidas.
- No copies logotipos ni marcas; haz el objeto genérico. Datos técnicos solo si están en el guion.

## Funciones (3D; piensa en un objeto de unos 100 de ancho; y hacia arriba)

- Crea las piezas **una vez**, fuera de `dibujar`: `const p = pieza(forma.caja(40,10,20,2), { color, x, y, z, rx, ry, rz, en: grupo })`; `grupo({ y })`. En `dibujar` solo cambias `p.position`, `p.rotation`, `p.visible` según `t`.
- `forma`: `caja(w,h,d,redondeo)`, `cilindro(r,h,rArriba)`, `aro(fuera,dentro,h)`, `esfera(r)`, `placa(contorno,h,agujeros)` con `rect(w,d,radio)`, `torno([[radio,altura]…])` (botellas, copas, cúpulas), `tubo(puntos,r)`, `muelle(r,h,vueltas,grosor)`, `engranaje(dientes,módulo,h,radios)`, `espiral(r0,r1,vueltas,grosor,h)`. `placa`, `aro`, `engranaje` y `espiral` van de y = 0 a h; `caja` y `cilindro`, centrados.
- `engranar(giroA,dientesA,dientesB,ángulo)` para que dos ruedas encajen (distancia = módulo × (zA + zB) / 2). `tenir(pieza,colorA,colorB,k)`, `corte('x'|'y'|'z',valor)` (abre el modelo; llámalo en cada fotograma), `corte(null)`.
- `camara({ mira: [x,y,z], az, el, radio, sube, lado })`: `radio` = lo que debe caber; el mismo valor encuadra bien en los dos formatos. Anímala con `claves`.
- Rótulos: `titular('Texto con *acento*',{ a, x, y, max, size })`, `etiqueta(punto o pieza,'Nombre',{ a, x, y, detalle, num, color })` (x a un lado del objeto), `dato('4.800','×','qué significa',{ a, x, y })`. `a` = 0–1 de aparición; retíralos con `* (1 - seg(…))`.
- `THREE` está disponible para lo que falte.
- Extra: `...MAT.aluminio` (acero, negro, plastico, goma, cobre, laton, placa, cristal, madera, acento, luz) dentro de las opciones de `pieza`; `suelo(y)` (bájalo con la pieza de abajo), `desenfoque(k)`; `pieza.material.emissiveIntensity` para encender luces.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
