"""Lista las frases dobladas que necesitan acelerarse más de x1.10 para caber en su hueco.

Uso (después de `npm run entrega`, que deja las voces en localization/cache):
  python scripts/tempos.py [en hi pt ...]      (sin argumentos: todos los idiomas doblados)

Para cada frase listada, condensa el texto en ese idioma (mismo sentido, menos sílabas) y vuelve a
ejecutar `npm run entrega`: solo se regeneran las frases cambiadas. Por encima de x1.10 se nota.
"""
import json
import sys

sys.stdout.reconfigure(encoding="utf-8")  # consola de Windows (cp1252): hindi, árabe, japonés…
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import localizar as L  # noqa: E402

LIMIT = 1.10
# solo los idiomas y formatos con audio doblado (lo elegido en Umbra; sin umbra_opciones.json, todos)
codes = sys.argv[1:] or [c for c in L.ORDER if c != L.MAIN and (L.needs(c)["main_audio"] or L.needs(c)["short_audio"])]
worst = 0.0
for code in codes:
    d = json.loads((L.LOC / f"{code}.json").read_text(encoding="utf-8"))
    if d.get("lines") is None:
        continue  # idioma principal
    base = int(d["rate"].rstrip("%"))
    for kind, texts, tlf in (("main", d["lines"], "timeline.json"), ("short", d["short"], "timeline_short.json")):
        if not L.needs(code)["main_audio" if kind == "main" else "short_audio"]:
            continue
        tl = json.loads((L.AUDIO / tlf).read_text(encoding="utf-8"))
        st = [b["voiceStart"] / L.FPS for b in tl["beats"]]
        total = tl["total"] / tl.get("fps", L.FPS)
        for i, t in enumerate(texts):
            end = st[i + 1] if i + 1 < len(st) else total
            avail = end - L.GAP - st[i]
            best = None
            for p in (L.CACHE / code / kind).glob(f"{i:03d}_*"):
                r = int(p.name.split("_")[1])
                if L.cache_path(code, kind, i, t, d["voice"], r) == p and (best is None or r > best[0]):
                    best = (r, p)
            if not best:
                continue
            tempo = len(L.decode(best[1], af=L.TRIM)) / L.SR / avail
            worst = max(worst, tempo)
            if tempo > LIMIT:
                print(f"{code} {kind} #{i} x{tempo:.2f} (rate {best[0]:+d}%, hueco {avail:.1f}s): {t}")
print(f"peor aceleración: x{worst:.2f}" + ("  ✓" if worst <= LIMIT else "  → condensa las frases listadas"))
