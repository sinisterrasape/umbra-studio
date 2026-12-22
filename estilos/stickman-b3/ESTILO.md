# B3 · Televisión antigua (Retro TV)

Emisión nocturna: campo negro, siluetas blancas y grises sin cara, un solo acento rojo y brillo de tubo CRT (lo pone el motor). Tono de aviso oficial, sobrio, algo inquietante si el tema lo pide.

- **Mucho negro.** Uno o dos sujetos grandes y limpios por plano. Blanco para lo cercano, gris (`MID`) para lo lejano o en sombra, con un hueco negro que los separe. Rojo solo para REC, peligro o lo que se tacha.
- Cada plano explica **una** relación que cambia: antes → proceso que se ve → después. Una puerta que se abre, un brazo que alcanza, una fila que se apaga. El ruido o un zoom no cuentan como acción.
- Alterna: escena con cámara de vigilancia (`draw_cam_hud`), detalle grande de un objeto o una mano, y esquema con título corto.
- Las líneas y flechas unen cosas concretas: salen del borde de una y llegan al borde de la otra.
- Movimiento contenido y con apoyo: pies en el suelo, manos que tocan de verdad. Entradas de 0,3–0,6 s y pausa para leer.
- Los cortes son secos y coinciden con el cambio de idea. Un plano cada 3–6 s.
- Texto con `texto()`, en mayúsculas y corto; nada de cajas de colores ni iconos de presentación.
- No imites un organismo, una cadena ni un aviso oficial reales.
- Zona libre: subtítulos en y 610–690 (horizontal) o y 1030–1130 (vertical). Margen de 60. En vertical, apila sujeto y texto.

Referencias de la skill, si dudas: `references/b3-television.md` y `references/b3-semantic-motion.md` (por rangos); funciones en `scripts/b3_crt_engine.py`.
