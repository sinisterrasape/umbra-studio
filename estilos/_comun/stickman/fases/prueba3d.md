# Fase · Prueba (Stickman 3D)

El guion está aprobado y la voz ya está medida. Rueda el vídeo entero en `escenas.py`; el usuario verá una prueba en baja resolución.
Lee `ESTILO.md`, `ejemplo_escenas.py`, el texto inicial de `motor/kit.py` (ahí está todo lo que puedes usar), `guion.json`, `voz/tiempos_*.json` y `recursos.md`.
No hace falta leer `motor/mundo.py`: búscalo con Grep solo si necesitas saber cómo está hecho algo. Sigue `analisis.md`, si está: planos,
cámara, luz, brillos, ritmo y sonido que aprobó el usuario.

1. Haz primero la lista de planos: para cada línea, 1–3 planos con toma, lugar, gesto, emoción de la cara, transición y sonido. Después escribe `escenas.py` con `PLANOS`, `EFECTOS` y, si
   procede, `MUSICA` y `ROTULOS`.
   - `escenas.py` se ejecuta una vez por formato: `T` y `VERTICAL` ya son los suyos. Si algo cambia en el Short, usa `if VERTICAL`. El guion del Short tiene
     otras líneas: haz su propia lista de planos.
   - Ata los cortes y las acciones a la voz: `T[i].inicio`, `T.palabra(i, 'texto')`. No escribas segundos del vídeo a mano; dentro de un plano, sí puedes usar `s`.
   - Cada fotograma depende solo de `s` y `u`. Nada de estado acumulado ni `random` sin semilla fija.
   - Los subtítulos los pone el motor. Los rótulos, pocos y cortos.
   - Lo que se ve cumple lo que promete `dibujo` en el guion.
2. **Míralo.** `python motor/motor.py hoja --formato horizontal` revisa todos los planos y crea `revision/hoja_horizontal.png` (24 momentos); ábrela con Read. Tarda cerca
   de un minuto. **Resuelve todos los `AVISO`** (planos largos, decorado que tapa, mano que no llega…). Para una acción, pide los segundos justos: `--t 3.0,3.2,3.4,3.6`.
   Comprueba: se entiende sin sonido; el gancho engancha; caras visibles; manos que tocan de verdad; nadie atraviesa nada; ángulos muy distintos entre
   planos seguidos; las caras cuentan la emoción de cada momento; la historia se entiende solo con las imágenes; nada importante bajo los subtítulos. Corrige y repite hasta que esté bien: al menos dos vueltas por formato.
3. No cambies `guion.json` ni nada de `motor/` ni de la skill. Si una función falta, escríbela en `escenas.py`.
4. Actualiza `ESTADO.md` en pocas líneas.

**No renderices:** al terminar tú, la plataforma hace el vídeo en baja con su sonido (unos 8 minutos por minuto de vídeo). Si falla, recibirás el error aquí.
Termina con un resumen de 3 líneas, y di claramente si algo no quedó como en el guion.

<!-- umbra escribe: escenas.py -->
