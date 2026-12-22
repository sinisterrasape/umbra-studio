"""Tiempos reales de la voz para escenas.py:  from tiempos import cargar;  T = cargar('horizontal')

T.duracion            segundos del vídeo
T[i].inicio / .fin    la línea i del guion (desde 0) · T[i].texto · len(T)
T.palabra(i, 'mil')   segundo exacto en que se dice esa palabra en la línea i (n=1 para su segunda aparición)
Ata cada acción a estos valores, nunca a segundos escritos a mano: si cambia la voz, el dibujo la sigue.
"""
import json, unicodedata
from functools import lru_cache
from pathlib import Path

TRABAJO = Path(__file__).resolve().parents[1]


def limpia(s): return ''.join(c for c in unicodedata.normalize('NFC', s).casefold() if c.isalnum())


class Linea:
    def __init__(self, d): self.inicio, self.fin, self.texto, self.palabras, self.destacar = d['inicio'], d['fin'], d['texto'], d['palabras'], d.get('destacar', [])


class Tiempos:
    def __init__(self, d): self.duracion = d['duracion']; self.lineas = [Linea(x) for x in d['lineas']]; self.subtitulos = d['subtitulos']
    def __len__(self): return len(self.lineas)
    def __getitem__(self, i): return self.lineas[i]
    def palabra(self, i, texto, n=0):
        v = [a for a, _, w in self.lineas[i].palabras if limpia(w) == limpia(texto)]
        if len(v) <= n: raise ValueError(f'La línea {i} no dice «{texto}» ({n + 1}ª vez): {self.lineas[i].texto}')
        return v[n]
    def subtitulo(self, t): return next((s for s in self.subtitulos if s['inicio'] <= t < s['fin']), None)


@lru_cache(maxsize=4)
def cargar(formato):
    f = TRABAJO / 'voz' / f'tiempos_{formato}.json'
    if not f.exists(): raise SystemExit(f'Falta {f.name}: ejecuta «python motor/motor.py voz»')
    return Tiempos(json.loads(f.read_text(encoding='utf8')))
