"""El motor común insiste con una voz que falla a ratos sin perder frases, y se rinde pronto con una muerta: python test/voz-insiste.py"""
import json, os, random, sys, tempfile, types
from pathlib import Path
os.environ['UMBRA_ESPERAS_VOZ'] = '0,0,0'
MOTOR = Path(__file__).resolve().parents[3] / 'estilos/_comun/stickman/plantilla/motor'; sys.dont_write_bytecode = True; sys.path.insert(0, str(MOTOR))
pedidas = []; random.seed(4)
class Falsa:
    def __init__(self, texto, voz, **k): self.t, self.v = texto, voz
    async def stream(self):
        pedidas.append(self.t)
        if self.v == 'muerta' or random.random() < 7 / 8: raise RuntimeError('close code 1006')
        yield {'type': 'audio', 'data': b'x'}
        yield {'type': 'WordBoundary', 'offset': 0, 'duration': 1e7, 'text': 'a'}
sys.modules['edge_tts'] = types.SimpleNamespace(Communicate=Falsa)
import nucleo as N
N.medir = lambda f: 1.2
N.ff = lambda *a, **k: Path(a[-1]).write_bytes(b'')
N.TRABAJO = Path(tempfile.mkdtemp()); frases = [f'frase {i}' for i in range(12)]; mal = 0
def ok(n, c, x=''):
    global mal; print('✔' if c else '✘', n, '' if c else x); mal += not c
def hasta(voz, veces):
    for i in range(veces):
        try: return N.hablar(frases, voz, 0), i
        except SystemExit as e: ultimo = str(e)
    return ultimo, veces
r, reintentos = hasta('a-ratos', 6)
ok(f'con 7 fallos de cada 8 acaba diciendo todas ({len(pedidas)} peticiones, {reintentos} reintentos a mano)', isinstance(r, list) and len(r) == 12, r)
hechas = len(pedidas); N.hablar(frases, 'a-ratos', 0)
ok('lo ya dicho no se vuelve a pedir', len(pedidas) == hechas)
pedidas.clear(); r, _ = hasta('muerta', 1)
ok(f'con una voz muerta se rinde pronto ({len(pedidas)} peticiones)', isinstance(r, str) and 'VOZ_NO_RESPONDE muerta' in r and len(pedidas) <= 48, r)
sys.exit(mal)
