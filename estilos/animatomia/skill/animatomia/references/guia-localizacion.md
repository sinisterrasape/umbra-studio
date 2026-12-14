# Guía de localización, metadatos y entrega (Animatomía)

Mismo método y misma estructura del ZIP que la skill 100vs100 (`localize.py`), adaptados: `scripts/localizar.py`.
Solo se fabrica lo elegido: en Umbra Studio, `umbra_opciones.json` (raíz del proyecto) dice el idioma principal, la
voz, los formatos y, por idioma adicional, si lleva audio doblado del vídeo largo (`horizontal`), del Short
(`vertical`), `subtitulos` y `metadatos`. Sin ese archivo: los idiomas que tengan su JSON, con todo.

## `localization/<código>.json`

```json
{
  "code": "en", "folder": "01_Ingles",
  "voice": "en-US-GuyNeural", "rate": "+12%",
  "title": "≤ 60 caracteres, gancho en 2.ª persona",
  "alt_titles": ["título A/B 1", "título A/B 2"],
  "hook": ["línea 1 (antes de 'Mostrar más')", "línea 2"],
  "summary": "resumen de 2 líneas",
  "cta": ["👉 pregunta al público…", "🔔 suscríbete…"],
  "chapters_label": "CHAPTERS",
  "chapters": ["un título por cada plano de chapters.json"],
  "fuentes_label": "SOURCES & CREDITS",
  "fuentes": ["fuente de cada cifra", "crédito CC-BY de cada modelo, textura, HDRI y clip (autor, título, link, licencia)"],
  "hashtags": ["#a", "#b", "#c"],
  "tags": ["25 tags distintos, de mayor a menor relevancia"],
  "lines": ["una por plano de GUION (null en el idioma principal)"],
  "short": ["una por plano de SHORT (null en el idioma principal)"],
  "short_meta": { "title": "...", "description": "...", "hashtags": ["#shorts", "..."], "pinned": "comentario fijado" }
}
```

- **Idioma principal:** `lines: null` y `short: null` (su audio sale del máster). Siempre lleva metadatos.
- **Qué rellenar en cada adicional:** `lines` si lleva audio o subtítulos del vídeo largo; `short` si lleva audio o
  subtítulos del Short; título, tags, hashtags, `short_meta`… solo si lleva `metadatos`. `folder`, `voice` y
  `rate`: los de `umbra_opciones.json` (ruso: `piper:ru_RU-dmitri-medium` si edge-tts falla, como en 100vs100).
- **Capítulos (opcional):** `localization/chapters.json` = `{"beats": [índices de GUION que abren bloque]}`, el
  primero 0 y ≥ 10 s entre capítulos. Sin ese archivo, la descripción va sin capítulos.
- **Traducción:** mismo sentido y gancho; frases que quepan en el tiempo de la original (el doblaje acelera hasta
  +60 % y luego usa atempo: por encima de ×1,10 se nota → `npm run tempos` lista las que hay que condensar).
  Árabe y ruso, cortos desde el primer pase. Los textos en pantalla quedan en el idioma principal.

## Orden de la entrega
`npm run check` → (renders HD) → `npm run bed` / `npm run bed-short` → `npm run entrega` → `npm run tempos` →
`npm run verificar`.

## ZIP (`out/Entrega_Final.zip`)
`01_MASTER_VIDEO/` (vídeo largo, SRT, guion) · `02_IDIOMAS/<carpeta>/` (audio_<código>.wav, subtítulos de largo y
Short, metadatos) · `03_SHORTS/` (short_01.mp4, audios_shorts/<carpeta>/, SRT del principal, metadatos de Shorts) ·
`RESUMEN.txt`. Cada pista dura exactamente lo mismo que su vídeo y suena al mismo volumen.
