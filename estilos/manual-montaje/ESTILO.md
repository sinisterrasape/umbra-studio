# Manual de montaje

El tema explicado como las instrucciones de un mueble: números enormes, dibujo de línea y casi ninguna palabra. Funciona con cosas reales y, con humor seco, con ideas («cómo montar una amistad»).

- **Un paso, una acción.** Número grande → la pieza nueva entra en **amarillo** (`PAL.neu`) → encaja → en el paso siguiente ya es blanca. El amarillo solo significa «esto es lo nuevo».
- Una sola línea negra, caras planas y mucho papel vacío. Sin sombras, degradados ni más colores: rojo solo para la cruz, azul solo para el visto.
- Recursos del género: lista de piezas con «4×», línea de puntos que guía la pieza, «clic», lupa con el detalle, mal/bien, y la persona que duda y luego sonríe.
- Las ideas abstractas también son piezas: la confianza, una viga; una mentira, un tornillo que sobra. Que se entienda sin leer.
- Texto dibujado mínimo: números y «×». Lo demás lo dice la voz.
- En vertical, apila (piezas arriba, montaje en medio) y agranda.

## Funciones (mundo en cm: y hacia arriba)

- `const v = vista({ cx, cy, ancho, az })`: `cx, cy` = píxeles donde cae el (0,0,0); `ancho` = cm que caben. Añade piezas y termina con `v.flush(g)`.
- `box(v,[x0,y0,z0],[x1,y1,z1],PAL.part|PAL.neu|PAL.metal,{ xf, bias })`, `cyl(v,p0,p1,r,pal)`, `prism(v,cara,fondo,pal)`, `blob(v,[[p,r]…],color)`, `poly3(v,pts,color)`; `rotAbout(pivote,eje,ángulo)` para `xf`. `bias` mayor = más delante.
- `entra(u,[dx,dy,dz])` desplazamiento que falta, `add3`, `dashed3(v,a,b)`, `planeArrow(v,origen,U,V,largo,ancho)`, `turnArrow(v,centro,eje,ref,r,a0,a1)`, `arrow2(g,pts,ancho)`, `clickMark(g,x,y,r)`.
- `paso(n,u)`, `cuantos(4,x,y,u)`, `recuadro(x,y,w,h,u,(x,y,w,h) => …)`, `lupa(px,py,x,y,r,u,fn)`, `cross`/`tick(g,x,y,tam)`, `persona(x,y,alto,'normal'|'duda'|'bien',{ espejo })`, `letra(s,x,y,tam)`.
- `v.grow` (0–1) dibuja las piezas línea a línea; `setGhost(1)` … `setGhost(0)` deja una pieza en puntos (la que falta).

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
