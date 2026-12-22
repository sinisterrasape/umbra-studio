# B7 · Teatro de píxeles (Pixel Theater)

Pixel art de verdad: 320×180 ampliado ×6, sin suavizar. Personaje blanco de línea fina, cabeza redonda, con **1–2 accesorios pequeños** que dicen quién es (gorra, bolso, delantal) y que se mueven pegados a su cuerpo.

- **Todo en la rejilla:** coordenadas enteras, líneas de 1 píxel (`px_line`), círculos con `px_circle`. Nada de rotaciones ni degradados suaves (usa `bayer_gradient`).
- Mínimo **4 escenas o planos distintos** por vídeo (con menos de 20 s, 3): decorado con el personaje, metáfora, y primer plano de un objeto que se toca (botón, reloj, teléfono) con `zoom_crop_stage` o dibujado en grande.
- Cada escena: causa → acción que toca algo → consecuencia visible → reacción. El personaje camina, alcanza, duda, se gira; no se queda quieto hablando.
- Paleta propia en cada lugar, contenida; el personaje siempre se distingue del fondo. Sin terror ni líneas de televisión.
- Pasos: `draw_hero(img, x, suelo, walk_t=t…)` al caminar y `walk_t=None` al parar. Manos con `hand_offsets` hacia el objeto que toca.
- Final: una imagen de cierre tranquila que resuelva la historia; puede ser un cielo con una frase corta escrita letra a letra (`EndingPlan` en `scripts/b7_reflective_ending.py` de la skill).
- Texto con `texto()` (en mayúsculas, 7 píxeles de alto). En vertical caben ~26 letras; no aprietes.
- Zona libre: subtítulos en y ≥ 160 (horizontal) o y ≥ 256 (vertical). En vertical, recoloca en alto: botón encima del reloj, personaje debajo.

Referencias de la skill, si dudas: `references/b7-pixel-theater.md` y `references/b7-native-portrait.md` (por rangos); funciones en `scripts/b7_pure_pixel_kit.py`.
