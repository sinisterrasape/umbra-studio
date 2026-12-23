# B8 · Mitología griega (3D)

Mitos contados como una película animada: personajes 3D de **cuerpo de palo**, cara redonda, túnica y pelo esculpido, con contorno negro y luz de dibujo animado, en decorados griegos completos. Todo lo dibuja Blender en este PC; el usuario no hace imágenes. **El objetivo es que nadie pueda dejar de mirar.**

## Guion
- **La primera línea es el gancho** (2–3,5 s): el instante más tenso del mito, sin nombres ni contexto, con algo que no encaja. «Este rey está a punto de perder a su hija… por un abrazo». Nunca «Hoy os contaré…», «En la antigua Grecia…» ni el título.
- **Antes de escribir, decide la historia** en seis piezas, y ponlas en este orden: **1)** gancho (el clímax, sin explicar) · **2)** quién es y qué quiere o qué lo tiene atrapado · **3)** el obstáculo, con alguien en contra · **4)** una idea o un regalo con **una sola regla** · **5)** funciona, alegría… y la tentación de romper la regla · **6)** la caída, lo que se pierde, un dato final que sorprenda y la pregunta. El público debe querer a alguien antes de que le pase algo.
- Une las líneas con «pero» y «por eso», nunca con «y luego». Cada línea cambia algo: una decisión, un peligro, una pista. Si se puede quitar sin que se note, quítala.
- **Dos hilos abiertos a la vez:** la pregunta grande del gancho («¿por qué va a morir?») se contesta solo en el clímax; entre medias, preguntas pequeñas («¿cómo saldrán?», «¿cuál es la regla?») que se responden 5–8 s después.
- **Siembra y recoge:** el objeto que mata o salva aparece antes, de pasada (la cera, la copa, el hilo).
- Detalles que se ven y se oyen («una gota de cera») en vez de adjetivos («algo terrible»).
- Después del gancho se vuelve atrás: planteamiento en **una o dos** líneas («Es Midas. Un dios le concedió un deseo…»).
- **Cada 5–8 s, un gancho nuevo:** un cambio de suerte, un «y funcionó…», «hasta que…», «pero nadie le dijo…». Deja una pregunta abierta antes de cerrar la anterior. Regla de tres para lo que se repite («La manzana. El árbol. ¡Hasta el suelo!»).
- Frases cortas, de 4 a 14 palabras, para decir en voz alta. `pausa` pequeña (.15–.35), salvo **un** silencio largo (.8–1.4) justo después del clímax.
- **`tono`** en cada línea donde cambie la emoción (cambia de verdad la voz): `tension`, `susurro`, `energia`, `triste`, `epico`, `ironia`. Sin él, voz normal. Nunca más de tres seguidas con el mismo. Ejemplo: `{ "texto": "…", "tono": "susurro", "pausa": 1.4 }`.
- Medida: 30 s ≈ 7–8 líneas; 60 s ≈ 14–15. Si la historia no cabe, quita personajes, no emoción.
- Final: consecuencia a la vista, una frase con moraleja o ironía y, como última línea, una pregunta corta al espectador («¿Y tú, qué pedirías?»).
- 1 a 3 personajes, reconocibles por color y silueta. Hechos fieles a una versión conocida del mito; si hay varias, «cuentan que», y dilo en `resumen`.
- `dibujo`: divide cada línea en **los planos que tendrá** (uno cada 1,5–2,5 s), con acción, encuadre y qué cambia: «Contrapicado: alza el rayo / A ras de suelo: la grieta llega a sus pies». Aprovecha lo que hay: transformarse en oro, piedra o hielo, volar, caer, correr, tormentas, objetos que se tocan.
- Hay personas, dioses, gigantes, cíclopes, minotauro, medusa y figuras con alas. Animales de cuatro patas o monstruos grandes: solo si la historia los necesita, y en planos breves (sombra, cabeza, garra), porque hay que modelarlos a mano. Sin multitudes. Violencia, solo sugerida (sombra, reacción, corte).
- `destacar`: 1–2 palabras por línea; salen en dorado.
- En el Short, lo mismo en menos líneas: gancho, deseo o error, giro y consecuencia.

## Animación
- **Ritmo:** un plano cada 1,5–2,5 s; ninguno pasa de 4 s, salvo el del silencio. El primer corte, antes de 2 s. Corta **en la palabra** que nombra lo que se ve (`T.palabra`).
- **Gancho:** 2–3 planos muy cortos del clímax (p. ej. `rasante`, `rostro`, `detalle`), congelas justo antes del desenlace, `Rebobina` y un rótulo («Unas horas antes»). El desenlace se ve entero más tarde, desde otro ángulo.
- **Ángulos:** nunca dos tomas seguidas iguales ni del mismo tamaño. Alterna `rostro` → `general`, `rasante` → `cenital`, `hombro` → `vertigo`. En un vídeo de 30 s usa al menos 10 tomas distintas, y cambia `lado`. Poder: `contra`. Fragilidad: `cenital` o `grua`. Miedo: `vertigo`. Descubrir un objeto: `detalle`. Decisión o amenaza: `ojos`. Descubrir dónde está: `revela`. Triunfo: `arco`. Esperanza: `nadir`.
- **Transiciones:** `latigo` o `zoom` cuando sube la energía, `destello` en la magia, `corte` en lo demás. Más de la mitad, `corte`.
- **Presenta al protagonista** justo tras el rebobinado: `Congela` de 1 s con su `ficha`. Una vez por vídeo, dos como mucho.
- **Contraste:** justo antes del desastre, el momento más feliz (`rie`, `lineas`, música épica). Después, casi todo se apaga: `gris`, `lento`, silencio.
- **Impacto:** el golpe principal lleva `golpe`, `tiembla`, partículas y sonido en el mismo instante. `lineas` solo con velocidad o susto.
- **Profundidad:** pon algo delante o detrás de quien habla (columna, brasero, otro personaje) y mueve la cámara para que se note.
- **Final en bucle:** la última imagen recuerda a la primera (mismo objeto, lugar o mirada).
- **Actuación:** nadie está quieto: gesto con `s`, `mira=` a quien habla o al objeto, reacción de cara en cada giro. Lo que se toca, se toca con `toca=`. Los objetos importantes cambian: caen, brillan, se transforman.
- **Color con sentido:** el cielo cambia con la historia (`ocaso` → `tormenta` en la caída). Usa al menos 2 lugares o 2 cielos.
- **Sonido:** los pasos, las alas, las transformaciones y el ambiente van solos. Tú pones 15–25 efectos en 30 s, por capas: `subida` o `riser_grave` antes del golpe, `golpe` o `temblor` en el impacto y, encima, el sonido real de la biblioteca (piedra, metal, tela, agua, puerta). `coro` para lo divino, `cuerda` para el peligro, `campana` para la muerte, `caida` para quien cae. En el clímax la música se corta (`MUSICA` con un hueco de 1–1,5 s) y se oyen dos o tres `latido`. De 3 a 6 tramos: tensa en el gancho, curiosa al presentar, épica en el triunfo, triste al final; cambia **en el corte**. Volumen de los efectos: .15–.6.
- Deja libre la franja de los subtítulos (horizontal: 15 % inferior; vertical: del 70 % al 86 % del alto). La cara y lo importante, por encima. En vertical, los personajes uno delante de otro, no muy separados.
