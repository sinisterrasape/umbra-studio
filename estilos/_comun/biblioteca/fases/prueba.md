# Fase · Prueba (biblioteca de estilos)

El guion está aprobado y la voz ya está medida. Dibuja y anima el vídeo entero en `escenas.js`; el usuario verá una prueba en baja resolución.
Lee `ESTILO.md`, `ejemplo_escenas.js`, `guion.json` y `voz/tiempos_*.json`. Si dudas de una función, busca su cabecera en `motor/web/` con Grep. Sigue `analisis.md`, si está: planos,
cámara, luz, brillos, ritmo y sonido que aprobó el usuario.

1. Escribe `escenas.js`: módulo que importa de `'estilo'` y exporta `dibujar(t, formato)` (pinta el fotograma del segundo `t`) y `EFECTOS`
   (lista `[segundo, id, volumen]`, o `{ horizontal: […], vertical: […] }`).
   - Ata cada acción a la voz: `T[i].inicio`, `T[i].fin`, `T.palabra(i, 'texto')`. No escribas segundos a mano.
   - Cada fotograma depende solo de `t`: varios navegadores los dibujan sin orden. Nada de estado acumulado, `Math.random`, `Date`, `await`,
     temporizadores, imágenes de internet ni librerías nuevas. El azar, con `azar(semilla)` o `hash(n)`.
   - Los subtítulos los pone el motor. No los dibujes y deja libre su zona (`SUB`).
   - Con los dos formatos, compón cada uno para su lienzo con `elige(horizontal, vertical)`: posiciones, tamaños, encuadres. Nunca recortes el otro.
   - Lo que se ve cumple lo que promete `dibujo` en el guion. Organiza el código en una función por escena o por objeto.
   - Ningún nombre de autor, programa, marca de agua ni logotipo en la imagen, tampoco en cajetines o fichas.
2. Efectos: 4–10 por vídeo, ligados a contactos visibles (id de `recursos.md`, volumen 0.15–0.6). Sin pitidos en cada corte.
3. **Míralo.** `python motor/motor.py hoja --formato horizontal` crea `revision/hoja_horizontal.png` (12 momentos) y avisa de textos cortados o encima de
   los subtítulos; ábrela con Read. Para una acción, pide los segundos justos: `--t 3.0,3.2,3.4,3.6`. Comprueba: el objeto se reconoce sin sonido, nada
   se solapa, los rótulos señalan lo que dicen, no hay planos vacíos ni quietos más de 2–3 s, y se nota el sello del estilo. Un aviso de texto cortado
   solo vale si es un rótulo que entra o sale de cuadro con la cámara. Corrige y repite hasta que esté bien, al menos una vez por formato elegido.
4. No cambies `guion.json` ni nada de `motor/`. Si una función falta, escríbela en `escenas.js`.
5. Actualiza `ESTADO.md` en pocas líneas.

**No renderices:** al terminar tú, la plataforma hace el vídeo en baja con su sonido. Si falla, recibirás el error aquí. Termina con un resumen de
3 líneas, y di claramente si algo no quedó como en el guion.

<!-- umbra escribe: escenas.js -->
