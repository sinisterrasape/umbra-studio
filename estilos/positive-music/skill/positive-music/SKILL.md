# Positive Music · reglas del estilo

Vídeos de 1 a 8 h de **sonidos de agua** con música suave opcional sobre un bucle de imagen. Todo el trabajo pesado
lo hacen scripts locales (`scripts/` del estilo); Claude solo decide la **mezcla** y escribe los **metadatos**.

## Mezcla (`mezcla.json`)
La NATURALEZA va al frente y el **agua tiene prioridad**. La música no sale de la biblioteca: la genera ACE-Step
en local a partir de tu descripción, y su volumen lo fija el usuario (opción «Música / naturaleza», en %).

- `pistas`: **1 o 2** sonidos de `sonidos_disponibles.md`, por su `id` exacto (sin inventar ids). Lo que da calidad es
  UNA buena grabación real; sumar aguas distintas suena a ruido, así que nunca pongas dos aguas:
  - **base** (obligatoria): agua → lluvia, arroyo, río, cascada, fuente, bambú, olas o tormenta suave.
  - **detalle** (opcional, volumen 0.2–0.4): pájaros, bosque, viento o una tormenta lejana. Solo si aporta: si la base ya
    trae pájaros o ambiente en su nombre, no pongas detalle. Para dormir, mejor sin pájaros.
  - Que encaje con la imagen (bambú o pila de agua → bambú/fuente/arroyo; cascada → cascada; lluvia → lluvia; de día →
    pájaros; de noche → sin pájaros).
  - Elige entre las primeras de cada lista (las mejor valoradas). A igualdad, las de ≥ 180 s: se repiten menos.
  - El montaje iguala el volumen de cada grabación: el `volumen` del detalle es respecto a la base (0.3 ≈ 10 dB por debajo).
- `musica`: SOLO si la opción «Música» es mayor que 0 %. `texto` en **inglés** (≤ 300 caracteres) para ACE-Step:
  instrumentos suaves + ánimo + tempo lento + «no drums, no vocals». Según el objetivo:
  dormir → «very slow ambient, soft pads, gentle felt piano, 50 bpm»; meditar → «singing bowls, warm drones,
  soft flute»; estudiar → «calm lo-fi piano, soft keys, 70 bpm»; spa → «soft harp, gentle piano, airy pads».
  Con 0 % omite `musica`.

Formato:
```json
{ "pistas": [ { "id": "freesound-123", "volumen": 1.0, "papel": "base" },
              { "id": "freesound-789", "volumen": 0.3, "papel": "detalle" } ],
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
