# Infografía isométrica

Una sola maqueta de colores planos, sin contornos, vista siempre desde el mismo ángulo. Tono claro y curioso, como una buena lámina de revista.

- **Un mundo, muchas paradas.** Monta el terreno entero y lleva la cámara de una estación a otra; al final, ábrete y enseña el recorrido completo con su ficha.
- Algo **viaja** siempre: un camión, un paquete, el agua. Es el hilo del vídeo y pasa por todos los sitios que cuenta la voz.
- Tres tonos por objeto (arriba claro, izquierda medio, derecha oscuro): los calcula `tri(color)`. Paleta `PAL`: rojo, verde, azul, crema, tierra, piedra, mostaza. El rojo, para lo importante.
- Los edificios **crecen** al nombrarlos (`crecer`). Vida pequeña: nubes, árboles, luces, gente. Nada quieto más de 3 s.
- Cifras con `pin`: una cada vez, clavada en su objeto, y retirada antes de la siguiente. No más de tres rótulos a la vista.
- En vertical usa `sube` para dejar aire arriba al título o la ficha, y haz el terreno más cuadrado.

## Funciones (mundo: x abajo-derecha, y abajo-izquierda, z arriba)

- `ve({ x, y, ancho, sube })` cámara: `ancho` = unidades que caben (terreno de 40: 54 entero, 26–34 de cerca).
- Primero `terreno(x,y,ancho,fondo,color)` y `parcela(x,y,w,d,color)`; luego los objetos; `iso.flush()` antes de rótulos en pantalla.
- Hechos: `casa`, `edificio(x,y,w,d,h,color,{ letrero })`, `arbol(x,y,{ s, redondo })`, `camion(color)`, `nube(x,y,z,s)`, `camino(pts,u)`, `enCamino(pts,u)` → `{ x, y, ang }`; `iso.bill(x,y,z,(g) => person(g,{ h, body, hat }))`.
- Formas: `iso.box(x,y,z,w,d,h,color)`, `iso.prism(pts,z,h,color)`, `iso.cyl(x,y,z,r,h,color,{ axis })`, `iso.cone`, `iso.roof`, `iso.sphere`, `iso.line3(pts3d,color,px)`, `iso.text3(s,x,y,z,{ plane, size, extrude })`; `iso.push(x,y,z,giro,escala)` … `iso.pop()`. Lo cercano tapa lo lejano solo; si dos piezas se cruzan mal, ajusta `{ bias }`.
- Rótulos: `pin(iso,x,y,z,{ title, num, unit, a, up, dir, ns, ts })`, `inset(iso,px,py,cx,cy,r,a,dibujar)` (lupa), `ring(g,x,y,r,a,t)`, `haloText(g,s,x,y,{ font })`, `ficha(x,y,w,titulo,filas,u)`.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
