# Guía de guion · Animatomía

**Regla general (2026-12-23, decisión del usuario): el vídeo se parece lo más posible a la referencia.** Es la
base comprobada. Se copia el **cómo**: estructura, ritmo, ganchos, tomas, rótulos y recursos. Las frases son
propias (nunca traducidas ni calcadas). Antes de escribir, mira la referencia plano a plano
(`entrada/hoja_fotogramas.jpg`, `entrada/transcripcion.txt`) y sigue su orden de ideas.

## Fórmula (medida en et_2mySnURY y los otros 3 vídeos del canal)
1. **Gancho en los primeros 3 s, en 2.ª persona y con una pérdida concreta:** «Imagina que eres este caracol.
   Tienes dos ojos, pero este gusano te puede costar uno». Etiqueta «TÚ» en el primer segundo.
2. **La amenaza en marcha (3–15 s):** qué te hace, con una imagen que impacta (sello gigante «ZOMBI», cota «+1/3»).
3. **«¿POR QUÉ?» hacia los 15 s** (rótulo o sello) con el depredador que vigila (enfoque o POV).
4. **Bucle abierto antes de los 25 s:** «Y eso no es lo más cruel. Lo más cruel te lo enseño al final», con sello
   amarillo «AL FINAL».
5. **Presentación (25–45 s):** nombre del animal, globo con la región, tamaño con la tarjeta `escala` (uña, moneda),
   y el parásito con la lámina antigua o la IMAGEN REAL. Termina con otra frase gancho («…porque te lo vas a comer tú»).
6. **El ciclo paso a paso (60–70 % del vídeo):** cada paso con su animal en pantalla, rayos X para lo de dentro,
   analogías humanas («como una ensalada sin lavar», «como una mochila de 14 kg») y datos con su fuente.
7. **Re-promesas cada 60–90 s:** «Y esto no es lo peor», «Y aquí viene lo raro», «Pero espera».
8. **Pago con recordatorio en el último tercio:** «¿Te acuerdas de que perder el ojo no era lo más cruel?», y luego
   lo más cruel.
9. **Cierre:** «Tranquilo: a ti no te puede…», una frase final de una línea, el logo y la pantalla final.

`npm run comprobar` exige el bucle abierto antes de los 30 s y el pago con «¿te acuerdas…?». Avisa si falta
«¿POR QUÉ?», si falta el sello «AL FINAL» o si pasan más de 100 s sin re-promesa.

## Lo que se nombra se ve (y en ese momento)
- Cada sustantivo concreto de la locución (animal, objeto, lugar, cifra, órgano) tiene algo en pantalla cuando se
  dice: un actor que entra con `en: P("pájaro")`, una etiqueta, un sello, una cota, una lupa, una tarjeta o una
  IMAGEN REAL. `P("palabra", vez?, ajuste?)` (`import { P } from "../palabras"`) se resuelve con el tiempo real de esa palabra en la voz.
- Ejemplos de la referencia:
  - «trepas un tercio más alto»: tallo + contrapicado + cota «+1/3»;
  - «donde miran los pájaros»: entra el carbonero, con enfoque;
  - «pájaro que hace caca»: el pájaro en la rama, y luego la mancha;
  - «huevos diminutos»: lupa;
  - «lengua llena de dientecitos»: rayos X de la boca con etiquetas;
  - «como la uña de tu pulgar»: tarjeta `escala`.

## Ritmo
- **Algo cambia en pantalla cada 2–3 s** (máximo 3,5 s; `comprobar` lo mide por plano). Puede ser una toma nueva
  dentro del plano (`camara.tomas`), algo que entra al nombrarlo, una etiqueta o un sello.
- Planos de 4–8 s con 2–3 tomas cada uno; corte seco entre planos.
- **Voz a ≈2,7 palabras/s** con pausas naturales: `npm run voz` busca el rate de cada frase solo. Palabras de un
  plano ≈ segundos × 2,7. La duración la marca la historia (la del caracol, ~6 min): no se comprime para que quepa.
- Frases cortas; frase en suspenso antes de cada corte; analogía humana cada 30–40 s.

## Datos y originalidad
- Texto propio, nunca traducido ni calcado. Cada cifra con su fuente (artículo, autores, año) en un gráfico `fuente`.
- La estructura, el orden de ideas y los recursos visuales de la referencia se siguen; los datos se comprueban.
