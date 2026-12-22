# B10 · Escenas de la vida (Slice of Life)

Historia corta y cotidiana contada con gestos: una figura blanca, redondeada y **sin cara**, en un lugar con luz y detalle. Por defecto **no hay narrador**: el texto animado, la música y los sonidos cuentan la historia.

- Dos tonos: **cálido** (pared crema, madera, luz de lámpara) o **frío** (noche azul, luz de pantalla). Elige según la historia (o la opción del usuario) y mantenlo. Con el frío: `actor(im, s, 'frio')` e `import kit; kit.TONO_SUB = 'frio'`.
- Un personaje, un espacio completo y pocos objetos útiles. En el primer segundo ya está haciendo algo.
- Arco: hábito o deseo → el coste crece y se ve → un instante de darse cuenta → una elección → imagen final que se queda 2–3 s.
- **El cuerpo cuenta:** antes de alcanzar algo mira, inclina el torso y lleva la mano; lo toca, lo mueve y se recoloca. Sin gestos en el aire ni balanceo eterno. Emoción con cabeza, espalda y pausas.
- Huesos fijos: `postura`, `sentado` y `andar` avisan si una mano no llega; entonces acerca el cuerpo o el objeto. El objeto sostenido usa el mismo punto que la mano (`s['mano']`).
- Al caminar usa `andar`: los pies quedan clavados. Paso normal: 0,4–0,5 s y zancada de 35–60 por escala.
- Fondo rico pero en calma: ventana, lámpara (`p.glow`), cuadro, planta, muebles con sombra. Ordena por capas: fondo, mueble de detrás, actor, mueble de delante, objetos en la mano.
- El tiempo que pasa se ve grande: reloj, luz de la ventana, vapor que se apaga, platos que se acumulan.
- Cámara: plano general → detalle del contacto → reacción. Usa `camara()` con motivo, nunca un zoom infinito.
- Texto: frases de 2 a 8 palabras; marca 1–2 palabras por frase en `destacar`. Aparece arriba: deja libre el 25 % superior.

Painter (`p`): `rect((x,y,xx,yy), color, borde, grosor, radio)`, `ellipse(caja, color)`, `line(puntos, color, grosor, caps=True)`, `poly(puntos, color)`,
`path([('M',x,y),('C',…6),('Q',…4),('L',x,y)], fill=, stroke=, width=)`, `glow(x, y, radio, color, fuerza)`. Todos admiten `a=` (opacidad).
Referencias de la skill, si dudas: `examples/b10-window/README.md`, `references/b10-performance-direction.md` y el decorado de `assets/b10/landscape-warm-v1/source/animation/setpiece.py`.
