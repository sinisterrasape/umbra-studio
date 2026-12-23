# Plano técnico

El tema se presenta como el plano de una máquina: tinta blanca que se traza en directo sobre papel azul usado. Tono de ingeniero que enseña su cuaderno, con cariño por el detalle.

- **Una hoja, un viaje.** Todo vive en la misma hoja: primero la vista general, luego la cámara baja al detalle y vuelve. No borres y empieces de cero en cada frase.
- Dibuja **en el orden en que se construye** el objeto; cada línea aparece cuando la voz la nombra. Contorno grueso (`LW.out`), detalle (`LW.det`), auxiliares (`LW.hair`): tres pesos, siempre.
- Cuando el objeto está dibujado, **funciona**: gira, bombea, se abre. Lo que se mueve lo hace con lógica mecánica.
- Medidas, globos numerados y cajetín solo con datos del guion. Títulos en mayúsculas y cortos.
- Solo blanco sobre azul. El sello rojo, una vez por vídeo y al final de una idea.
- Para dar volumen, `proj.k = .5` (0 = de frente) y `solid(…, { th: grosor })`. En vertical la hoja es alta: apila vistas (alzado arriba, detalle debajo).

## Funciones (coordenadas del papel: `HOJA`, unas 3200 × 1800)

- `encuadre({ x, y, z })` cámara (sin datos, hoja entera; z 1 = tamaño real; textos de 45 o más si se lee la hoja entera).
- `line(pts, { u, w, dash: 'hidden'|'center'|'phantom', closed })`, `solid(pts, { u, th, w })` (tapa lo de detrás), `hatch(pts, { u, sp })`, `knock(pts)`.
- `rect(x0,y0,x1,y1)`, `circ(x,y,r)`, `ell(…)`, `gearPts(x,y,dientes,módulo,giro)`, `xf(pts,x,y,giro,escala)`, `aMano(pts)`.
- `text(s,x,y,{ size, u, font: FONT.hand|FONT.tech, align, rot })`, `dim(p1,p2,separación,'18 m',{ u, size })`, `balloon(desde,hasta,n,{ u, r })`.
- `marco(u)`, `cajetin(x,y,ancho,filas,{ u, alto })`, `sello('TEXTO',x,y,{ a, size })`, `fxShadow(pts,a,blur)`, `ambientar({ roll: [x, radio] })` (papel que se desenrolla).
- `u` de 0 a 1 es cuánto se ha dibujado; la punta brilla sola.

## Común a la biblioteca (importa todo de `'estilo'`)

- `T[i].inicio/.fin`, `T.palabra(i, 'mil')`, `T.duracion`, `T.length` · `W`, `H`, `V` (vertical) · `elige(horizontal, vertical)`.
- Curvas: `seg(t, a, b)` (0→1), `eo` (frena), `eio` (suave), `back` (rebote), `ss`, `lerp`, `clamp`, `claves(t, [[seg, valor o lista], …])`, `azar(semilla)`, `hash(n)`.
- Zona libre `LIBRE`; subtítulos (los pone el motor) en `SUB`: y 920–1040 en horizontal, y 1380–1580 en vertical. Nada importante ahí.
- Si el tema necesita un objeto que no está, constrúyelo con estas formas: que se reconozca por su silueta y sus 3–5 partes reales, no por un cartel.
