# Fase · Prueba (Stickman)

El guion está aprobado y la voz ya está medida. Dibuja y anima el vídeo entero en `escenas.py`; el usuario verá una prueba en baja resolución.
Lee `ESTILO.md`, `ejemplo_escenas.py`, la cabecera de `motor/kit.py` y las funciones que vayas a usar, `guion.json` y `voz/tiempos_*.json`. Sigue `analisis.md`, si está: planos,
cámara, luz, brillos, ritmo y sonido que aprobó el usuario.

1. Escribe `escenas.py` con `dibujar(im, t, formato)` (dibuja en `im` el fotograma del segundo `t`; puede devolver otra imagen) y `EFECTOS`.
   - Ata cada acción a la voz con `tiempos.cargar(formato)`: `T[i].inicio`, `T[i].fin`, `T.palabra(i, 'texto')`. No escribas segundos a mano.
   - Cada fotograma depende solo de `t`: se dibujan en paralelo y sin orden. Nada de estado acumulado ni `random` sin semilla fija.
   - Los subtítulos los pone el motor. No los dibujes y deja libre su zona.
   - Con los dos formatos, compón cada uno para su lienzo (posiciones, tamaños, apilado). Nunca recortes ni encojas el otro.
   - Lo que se dibuja cumple lo que promete `dibujo` en el guion. Lo que toque el personaje, lo toca de verdad.
2. Efectos: 4–10 por vídeo, ligados a contactos visibles (id de `recursos.md`, volumen 0.15–0.6). Sin pitidos en cada corte.
3. **Míralo.** `python motor/motor.py hoja --formato horizontal` crea `revision/hoja_horizontal.png` (12 momentos); ábrela con Read. Para una acción,
   pide los segundos justos: `--t 3.0,3.2,3.4,3.6`. Comprueba: textos dentro del lienzo y sin solaparse, manos y pies en su sitio, nada tapa los
   subtítulos, cada escena se entiende sin sonido, no hay planos vacíos ni quietos más de 2–3 s. Corrige y repite hasta que esté bien, al menos una
   vez por formato elegido.
4. No cambies `guion.json` ni nada de `motor/` ni de la skill. Si una función falta, escríbela en `escenas.py`.
5. Actualiza `ESTADO.md` en pocas líneas.

**No renderices:** al terminar tú, la plataforma hace el vídeo en baja con su sonido. Si falla, recibirás el error aquí. Termina con un resumen de
3 líneas, y di claramente si algo no quedó como en el guion.

<!-- umbra escribe: escenas.py -->
