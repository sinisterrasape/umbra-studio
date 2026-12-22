# B9 · Pizarra (Whiteboard Animation)

Fondo blanco, tinta negra de trazo humano, personajes de cabeza redonda, letra a mano y acentos en rojo. **Dibujar es la acción principal.**

- **Una sola pluma.** Nunca dos trazos a la vez: ni persona y flecha, ni texto y caja. El motor lo comprueba. Deja pausas para mirar.
- Cada trazo aparece cuando la voz dice su idea: usa `T[i].inicio`, `T[i].fin` y `T.palabra(i, 'mil')`.
- Primero el contorno de lo importante, después el detalle y al final su etiqueta. Nada de adornos para llenar.
- Acumula sobre la misma página mientras la idea sea la misma; página nueva (`P.escena`) para la idea siguiente, cada 6–12 s.
- **Al menos un arrastre con sentido por vídeo** (`P.arrastrar`): algo ya dibujado se mueve a donde produce un efecto (una moneda a la hucha, una tarjeta a su sitio). Mientras se arrastra, la pluma espera. Lo que dependa de su nueva posición se dibuja después.
- Personas distintas y con gestos; no repitas la misma figura en cada frase. Dibuja objetos concretos con `curva`, `circulo`, `linea`, `caja`.
- Rojo solo para el resultado o el error. Cifras y rótulos cortos, de 24 a 60 de alto.
- Ritmo: una persona completa pide 0,8–1,2 s; un objeto 0,4–1 s; un rótulo de 6 letras 0,3–0,5 s.
- Zona libre: subtítulos en y > 620 (horizontal) o y > 1020 (vertical). Deja 40 de margen. En vertical, recoloca: apila, no encojas.

Referencias de la skill, si dudas: `references/b9-live-sketch.md` (por rangos) y `assets/b9/reference-index.json`.
