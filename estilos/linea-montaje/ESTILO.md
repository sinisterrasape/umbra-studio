# Línea de montaje

Cualquier proceso contado como una visita a una fábrica en sección: la digestión, un correo, una idea. Tinta gruesa, colores planos y operarios diminutos que se lo toman muy en serio.

- **Un producto recorre la fábrica** de izquierda a derecha y cambia en cada estación. La cámara va con él; cada estación es una frase o dos del guion.
- Dibuja **un solo mundo ancho** (unos 1200 por estación) y mueve la cámara. Nada de cortar a fondos sueltos.
- Cada estación: sala con su color, placa numerada, **una máquina con un movimiento claro** que hace el trabajo de verdad (prensa, tritura, clasifica) y uno a tres operarios que empujan, giran o señalan.
- La metáfora se entiende sin leer: si es un estómago, la cuba tiene su forma; si es un filtro, algo se queda fuera.
- Colores con oficio: rojo = acción o peligro, amarillo = estructura y números, verde azulado = máquinas, rosa = tubos y cuerpo, azul noche = fondo de la nave.
- Humor pequeño: uno que descansa, otro que llega tarde. En vertical, acércate más y usa dos alturas (la cinta arriba, los operarios debajo).

## Funciones (`g` es el lienzo; mundo en píxeles; dibuja de atrás hacia delante)

- `camara({ x, y, z })` centro y zoom, al empezar. `en(x,y,{ giro, escala, espejo, alfa },() => …)`.
- Trazados `R(x,y,w,h,r)`, `E(x,y,rx,ry)`, `PL(pts)`, `SVG('M…')` → `forma(trazado,color,grosor)`, `sombra(trazado)`, `recortar(trazado,fn)`; `linea(pts,w,color,{ u, discontinua, fija })`.
- Fábrica: `sala(x,y,w,h,marco)` → `{ x, y, w, h, suelo }`, `forjado`, `cinta(a,b,avance)`, `caballete(x,arriba,suelo)`, `tubo(pts,w,color,claro)`, `ruta(pts,u)` → `[x, y, ángulo]` (mover cosas por tubos), `engranaje(x,y,r,dientes,giro,color)`, `indicador(x,y,r,v)`, `lampara(x,y0,y1)`, `caja(x,y,w,h,color,{ texto })`, `humo(x,y,t)`.
- `operario(x,y,{ s, anda: t*7, delante: [hombro,codo], atras, espejo, bata, casco, lleva: () => … })`: pies en (x, y); brazos 0 = cuelga, 90 = al frente, 180 = arriba.
- Rótulos: `cartel(x,y,ancho,'TÍTULO',{ sub, size })`, `placa(x,y,'ESTACIÓN',{ num, size })`, `llamada(px,py,x,y,'TEXTO',{ a, size })`, `texto(s,x,y,size,{ align, color, max })`. Colores en `C` (papel, tinta, fondo, pared, rosa, rojo, sol, verde, crema…, con variantes O oscura y C clara).

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
