"""Vuelca un módulo de textos por idioma (D = {...}) en localization/<code>.json sin tocar voz ni velocidad.

Uso (desde la carpeta del proyecto, después de `npm run guion`):
  python -I scripts/build_loc.py <modulo.py> [<modulo.py> ...]

Cada módulo define D con: code, title (≤60), alt_titles, hook, summary, cta, chapters_label, chapters,
params_label, params, disclaimer, hashtags (3–5), tags (25 únicas), lines y short (texto con una frase
por línea, en el mismo orden que guion.ts / short.ts) y short_meta. El idioma principal lleva lines/short = None.
Escribir los textos como módulos .py (fuera del proyecto) es más cómodo que editar el JSON a mano.
"""
import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOC = ROOT / "localization"
AUDIO = ROOT / "public" / "audio"
KEEP = ("code", "folder", "voice", "rate", "voice_note")

n_main = len(json.loads((AUDIO / "guion.json").read_text(encoding="utf-8")))
n_short = len(json.loads((AUDIO / "guion_short.json").read_text(encoding="utf-8")))
n_chap = len(json.loads((LOC / "chapters.json").read_text(encoding="utf-8"))["beats"])

for mod in sys.argv[1:]:
    D = runpy.run_path(mod)["D"]
    p = LOC / f"{D['code']}.json"
    old = json.loads(p.read_text(encoding="utf-8"))
    out = {k: old[k] for k in KEEP if k in old}
    out.update({k: v for k, v in D.items() if k not in KEEP or k == "code"})
    for k in ("lines", "short"):
        if isinstance(out.get(k), str):
            out[k] = [l.strip() for l in out[k].strip().split("\n") if l.strip()]
    c = D["code"]
    assert len(out["title"]) <= 60, (c, "title", len(out["title"]))
    if out.get("lines") is not None:
        assert len(out["lines"]) == n_main, (c, "lines", len(out["lines"]), n_main)
        assert len(out["short"]) == n_short, (c, "short", len(out["short"]), n_short)
    assert len(out["tags"]) == 25 and len(set(out["tags"])) == 25, (c, "tags", len(out["tags"]), len(set(out["tags"])))
    assert 3 <= len(out["hashtags"]) <= 5, (c, "hashtags")
    assert len(out["chapters"]) == n_chap, (c, "chapters", len(out["chapters"]), n_chap)
    p.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("ok", c)
