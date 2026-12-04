"""Revisa la narración (public/audio/guion*.json) antes del máster: concordancia de los números escritos en letra,
cifras sin pasar a palabras y errores frecuentes de ortografía. No corrige nada: lista frases sospechosas.

Uso:  python scripts/revisar_numeros.py      (después de `npm run guion`)
"""
import json
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")  # consola de Windows (cp1252): hindi, árabe, japonés…
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FEM = {"casas", "casillas", "personas", "familias", "semanas", "raciones", "noches", "veces", "islas", "horas",
       "carretillas", "norias", "tormentas", "tiendas", "mujeres", "niñas", "camas", "vacas", "cabras", "cosechas"}
MASC = {"mundos", "meses", "años", "días", "habitantes", "bebés", "niños", "barcos", "experimentos", "votos",
        "hombres", "muertos", "puntos", "tipos", "edificios", "granos", "kilos", "metros", "guardias"}
# palabras que suelen escribirse sin tilde por error
TILDES = {"tambien": "también", "dificil": "difícil", "facil": "fácil", "despues": "después", "asi": "así",
          "ademas": "además", "aqui": "aquí", "ahi": "ahí", "mas rapido": "más rápido", "numero": "número",
          "simulacion": "simulación"}

problems = 0


def warn(src: str, i: int, msg: str, text: str):
    global problems
    problems += 1
    print(f"[{src} #{i + 1}] {msg}\n    «{text}»")


for name in ("guion.json", "guion_short.json"):
    p = ROOT / "public" / "audio" / name
    if not p.exists():
        continue
    for item in json.loads(p.read_text(encoding="utf-8")):
        i, t = item["id"], item["text"]
        low = t.lower()
        # «uno»/«veintiuno» delante de un sustantivo: debe ser «un»/«una», «veintiún»/«veintiuna»
        for m in re.finditer(r"\b(\w*uno)\s+(\w+)", low):
            noun = m.group(2)
            if noun in FEM:
                warn(name, i, f"«{m.group(1)} {noun}» → usa la forma femenina (…una {noun})", t)
            elif noun in MASC or noun.endswith("os"):
                warn(name, i, f"«{m.group(1)} {noun}» → usa «…un {noun}» (veintiún, treinta y un)", t)
        # «un» suelto delante de «de cada»/«de los»: ahí es pronombre → «uno» («noventa y uno de cada cien»)
        for m in re.finditer(r"\b(veintiún|y un|un)\s+de\s+(cada|los|las|ellos|ellas)\b", low):
            warn(name, i, f"«{m.group(1)} de {m.group(2)}» → pronombre: «…uno de {m.group(2)}» (veintiuno, treinta y uno)", t)
        # «una»/«veintiuna» delante de un masculino
        for m in re.finditer(r"\b(\w*una)\s+(\w+)", low):
            if m.group(2) in MASC:
                warn(name, i, f"«{m.group(1)} {m.group(2)}» → masculino: «…un {m.group(2)}»", t)
        # «un» delante de femenino plural tras decenas («treinta y un casas»)
        for m in re.finditer(r"\by un\s+(\w+)", low):
            if m.group(1) in FEM:
                warn(name, i, f"«y un {m.group(1)}» → «y una {m.group(1)}»", t)
        # cifras sin escribir (la voz las lee, pero conviene que coincidan con lo que se ve)
        for m in re.finditer(r"\d[\d.,]*", t):
            if not re.search(r"\d+\s*%", t[m.start():m.end() + 2]):
                warn(name, i, f"cifra «{m.group(0)}» escrita con números: pásala a palabras", t)
        for bad, good in TILDES.items():
            if good and re.search(rf"\b{bad}\b", low):
                warn(name, i, f"«{bad}» → «{good}»", t)
        if "  " in t:
            warn(name, i, "doble espacio", t)

print(f"\n{problems} aviso(s)." if problems else "Sin avisos: números y tildes revisados.")
sys.exit(0)
