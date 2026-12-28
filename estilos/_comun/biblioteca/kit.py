"""Estilos de la biblioteca: escenas.js se dibuja en Chrome o Edge (web/filmar.mjs). El resto (voz, mezcla, entrega) es del motor común."""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

MOTOR = Path(__file__).resolve().parent; TRABAJO = MOTOR.parent
MAX_SUB = {'horizontal': 58, 'vertical': 56}      # letras por subtítulo (en vertical, dos renglones)
_AVISOS = {}


def _leer(rel): return json.loads((TRABAJO / rel).read_text(encoding='utf8'))


def _node(modo, f, calidad, salida, **mas):
    cfg, op, tiempos = _leer('motor/config.json'), _leer('umbra_opciones.json'), _leer(f'voz/tiempos_{f}.json'); c = os.environ.get('STICKMAN_IDIOMA')
    subs = _leer(f'voz/subtitulos_{f}_{c}.json') if c else tiempos['subtitulos']
    if op['estilo'].get('subtitulos', 'si') != 'si' and op['estilo'].get('narracion', 'si') == 'si': subs = []
    pedido = Path(f'{salida}.pedido.json')
    pedido.write_text(json.dumps({'trabajo': str(TRABAJO), 'raiz': cfg['raiz'], 'modo': modo, 'calidad': calidad, 'fps': cfg['fps'], 'salida': str(salida),
                                  'datos': {'formato': f, 'tiempos': tiempos, 'subtitulos': subs}, **mas}, ensure_ascii=False), encoding='utf8')
    r = subprocess.run(['node', str(MOTOR / 'web/filmar.mjs'), str(pedido)], stderr=subprocess.PIPE, text=True, encoding='utf8', errors='replace')
    if r.returncode: sys.exit(r.stderr.strip()[-2500:] or 'ERROR: no se pudo dibujar el vídeo')
    if r.stderr.strip(): print(r.stderr.strip()[-1500:])


def filmar(f, calidad, n, destino):
    """El vídeo entero sin sonido, con sus subtítulos."""
    d = destino.parent / 'partes'; d.mkdir(exist_ok=True); _node('video', f, calidad, d / 'p', n=n)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', str(d / 'p.txt'), '-c', 'copy', str(destino)], capture_output=True, text=True)
    if r.returncode: sys.exit(f'ERROR: ffmpeg: {r.stderr[-800:]}')
    shutil.rmtree(d)


def piezas(f, calidad, lista):
    """Trozos sueltos y sin subtítulos, para el editor: [(primer fotograma, último + 1, archivo)]."""
    with tempfile.TemporaryDirectory(prefix='umbra-') as d: _node('piezas', f, calidad, Path(d) / 'p', piezas=lista, n=sum(z - a for a, z, _ in lista))


def rotulos(f, calidad, subs, destino):
    """Cada subtítulo en su PNG transparente (00000.png…), como se ve en el vídeo."""
    _node('rotulos', f, calidad, destino / 'p', rotulos=subs)


def _pagina(modo, f, **mas):
    from PIL import Image
    with tempfile.TemporaryDirectory(prefix='umbra-') as d:
        _node(modo, f, 'baja', Path(d) / 'p', **mas); r = json.loads((Path(d) / 'p.json').read_text(encoding='utf8'))
        return r, [Image.open(x).convert('RGB').copy() for x in sorted(Path(d).glob('p_*.jpg'))]


def capturar(f, ts):
    r, im = _pagina('hoja', f, ts=ts); v = {}
    for t, x in r['avisos']: v.setdefault(x, []).append(f'{t:.1f}')
    _AVISOS[f] = [f"{x} ({', '.join(q[:6])} s)" for x, q in v.items()]
    return im


def avisos(f): return _AVISOS.get(f, [])


class _PorFormato:
    def __init__(self, e, clave): self.e, self.clave = e, clave
    def get(self, f, d=None): return self.e.montaje(f)[self.clave] or d


class Escenas:
    """Lo que el motor pide a escenas.js: efectos, música y ambiente."""
    def __init__(self):
        if not (TRABAJO / 'escenas.js').exists(): sys.exit('ERROR: falta escenas.js')
        self.hecho = {}; self.EFECTOS, self.MUSICA, self.AMBIENTE = (_PorFormato(self, k) for k in ('efectos', 'musica', 'ambiente'))
    def montaje(self, f):
        if f not in self.hecho: self.hecho[f] = _pagina('datos', f)[0]['montaje']
        return self.hecho[f]
