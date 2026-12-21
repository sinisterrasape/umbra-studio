# Positive Music · reglas del estilo

Vídeos de 1 a 8 h de **sonidos de agua** con música suave opcional sobre un bucle de imagen. Todo el trabajo pesado
lo hacen scripts locales (`scripts/` del estilo); Claude solo decide la **mezcla** y escribe los **metadatos**.

## Mezcla (`mezcla.json`)
La NATURALEZA va al frente y el **agua tiene prioridad**. La música no sale de la biblioteca: la genera ACE-Step
en local a partir de tu descripción, y su volumen lo fija el usuario (opción «Música / naturaleza», en %).

- `pistas`: 2–4 sonidos de `sonidos_disponibles.md`, por su `id` exacto (sin inventar ids):
  - **base** (1, volumen 0.9–1.0): agua continua → lluvia, arroyo, río, cascada, fuente o bambú.
  - **capa** (0–1, volumen 0.4–0.7): otra agua que complemente (lluvia + arroyo, cascada + lluvia…) o una
    tormenta suave con truenos lejanos (también vale para dormir si es suave).
  - **detalle** (0–1, volumen 0.15–0.3): pájaros, bosque o viento suave. Nada brusco.
  - Que encaje con la imagen (bambú en la imagen → bambú/fuente; cascada → cascada; lluvia → lluvia…).
  - Prefiere pistas largas (≥ 180 s): se repiten menos dentro del bloque de 3 min.
- `musica`: SOLO si la opción «Música» es mayor que 0 %. `texto` en **inglés** (≤ 300 caracteres) para ACE-Step:
  instrumentos suaves + ánimo + tempo lento + «no drums, no vocals». Según el objetivo:
  dormir → «very slow ambient, soft pads, gentle felt piano, 50 bpm»; meditar → «singing bowls, warm drones,
  soft flute»; estudiar → «calm lo-fi piano, soft keys, 70 bpm»; spa → «soft harp, gentle piano, airy pads».
  Con 0 % omite `musica`.

Formato:
```json
{ "pistas": [ { "id": "freesound-123", "volumen": 1.0, "papel": "base" },
              { "id": "freesound-456", "volumen": 0.5, "papel": "capa" },
              { "id": "freesound-789", "volumen": 0.2, "papel": "detalle" } ],
  "musica": { "texto": "calm meditation music, soft felt piano, warm ambient pads, slow 60 bpm, peaceful, no drums, no vocals" },
  "nota": "por qué esta mezcla (1 línea)" }
```

## Metadatos (`metadatos.md`), en el idioma elegido
- `# Título` (≤ 100 caracteres): beneficio + sonido + duración, p. ej. «Gentle Rain & Bamboo Water Sounds for Deep Sleep ·
  3 Hours» (con música: «… with Soft Piano»). Sin mayúsculas gritadas ni emojis de más (máx. 1).
- `## Descripción` (3 párrafos cortos): qué se oye, para qué sirve (dormir/estudiar/meditar/spa) y una invitación a
  suscribirse. Sin promesas médicas («cura», «sana el insomnio»).
- `## Etiquetas`: 15–25 etiquetas separadas por comas (≤ 450 caracteres en total).
- `## Créditos`: no lo escribas; lo añade el montaje con los autores de Freesound.
