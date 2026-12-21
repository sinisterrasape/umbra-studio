# Positive Music · reglas del estilo

Vídeos de 1 a 8 h de música suave y/o sonidos de la naturaleza sobre un bucle de imagen. Todo el trabajo pesado lo
hacen scripts locales (`scripts/` del estilo); Claude solo decide la **mezcla** y escribe los **metadatos**.

## Mezcla (`mezcla.json`)
- 2–4 pistas de la biblioteca (`sonidos_disponibles.md`), por su `id` exacto. Sin inventar ids.
- Una **base** continua de naturaleza (lluvia, fuente, río, olas, viento…) a volumen alto (0.7–1.0).
- Con «Música suave + naturaleza»: **una** pista de música (piano, pads o cuencos) a 0.5–0.8. Con «Solo sonidos
  naturales»: ninguna pista de música (el script las quita igualmente).
- Opcional: un **detalle** suave (pájaros, fuego, bosque) a 0.2–0.4. Nada de truenos fuertes para dormir.
- Que encaje con la imagen: agua en la imagen → fuente/bambú/río; bosque → pájaros/viento; chimenea → fuego.
- Prefiere pistas largas (≥ 180 s): se repiten menos dentro del bloque de 3 min.

Formato:
```json
{ "pistas": [ { "id": "freesound-123", "volumen": 0.9, "papel": "base" },
              { "id": "freesound-456", "volumen": 0.6, "papel": "musica" },
              { "id": "freesound-789", "volumen": 0.3, "papel": "detalle" } ],
  "nota": "por qué esta mezcla (1 línea)" }
```

## Metadatos (`metadatos.md`), en el idioma elegido
- `# Título` (≤ 100 caracteres): beneficio + sonido + duración, p. ej. «Relaxing Piano & Bamboo Water Sounds for Deep
  Sleep · 3 Hours». Sin mayúsculas gritadas ni emojis de más (máx. 1).
- `## Descripción` (3 párrafos cortos): qué se oye, para qué sirve (dormir/estudiar/meditar/spa) y una invitación a
  suscribirse. Sin promesas médicas («cura», «sana el insomnio»).
- `## Etiquetas`: 15–25 etiquetas separadas por comas (≤ 450 caracteres en total).
- `## Créditos`: no lo escribas; lo añade el montaje con los autores de Freesound.
