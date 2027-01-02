"""Estilos de la biblioteca: escenas.js se dibuja en Chrome o Edge (web/filmar.mjs). El resto (voz, mezcla, entrega) es del motor común."""
import hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

MOTOR = Path(__file__).resolve().parent; TRABAJO = MOTOR.parent
MAX_SUB = {'horizontal': 58, 'vertical': 56}      # letras por subtítulo (en vertical, dos renglones)
_AVISOS = {}


def _leer(rel): return json.loads((TRABAJO / rel).read_text(encoding='utf8'))


def _node(modo, f, calidad, salida, subs=None, encima=(), **mas):
    cfg, op, tiempos = _leer('motor/config.json'), _leer('umbra_opciones.json'), _leer(f'voz/tiempos_{f}.json')
    if subs is None: subs = tiempos['subtitulos']
    if op['estilo'].get('subtitulos', 'si') != 'si' and op['estilo'].get('narracion', 'si') == 'si': subs = []
    gente = {a: x['rasgos'] for a, x in _leer('personajes.json')['personajes'].items()} if (TRABAJO / 'personajes.json').exists() else {}
    pedido = Path(f'{salida}.pedido.json')
    pedido.write_text(json.dumps({'trabajo': str(TRABAJO), 'raiz': cfg['raiz'], 'modo': modo, 'calidad': calidad, 'fps': cfg['fps'], 'salida': str(salida),
                                  'datos': {'formato': f, 'tiempos': tiempos, 'subtitulos': subs, 'encima': encima, 'personajes': gente}, **mas}, ensure_ascii=False), encoding='utf8')
    r = subprocess.run(['node', str(MOTOR / 'web/filmar.mjs'), str(pedido)], stderr=subprocess.PIPE, text=True, encoding='utf8', errors='replace')
    if r.returncode: sys.exit(r.stderr.strip()[-2500:] or 'ERROR: no se pudo dibujar el vídeo')
    if r.stderr.strip(): print(r.stderr.strip()[-1500:])


def filmar(f, calidad, cuadros, destino, subs, encima):
    """El vídeo final sin sonido: los fotogramas del original que quedan en el montaje, en su orden, con sus subtítulos y lo añadido encima."""
    d = destino.parent / 'partes'; d.mkdir(exist_ok=True); _node('video', f, calidad, d / 'p', subs, encima, cuadros=cuadros, n=len(cuadros))
    r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', str(d / 'p.txt'), '-c', 'copy', str(destino)], capture_output=True, text=True)
    if r.returncode: sys.exit(f'ERROR: ffmpeg: {r.stderr[-800:]}')
    shutil.rmtree(d)


def piezas(f, calidad, lista):
    """Trozos sueltos y sin subtítulos, para el editor: [(primer fotograma, último + 1, archivo)]."""
    with tempfile.TemporaryDirectory(prefix='umbra-') as d: _node('piezas', f, calidad, Path(d) / 'p', piezas=lista, n=sum(z - a for a, z, _ in lista))


def cuadros(f, ts):
    """Fotogramas sueltos en baja y sin subtítulos, para comparar."""
    return _pagina('cuadros', f, ts=ts)[1]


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
        if f not in self.hecho:      # leerlos abre el navegador: se guardan mientras no cambie nada de lo que miran
            c = TRABAJO / f'out/sonidos_{f}.json'; h = hashlib.sha1(b'|'.join(x.read_bytes() for x in [TRABAJO / 'escenas.js', TRABAJO / 'umbra_opciones.json', TRABAJO / f'voz/tiempos_{f}.json', *sorted((MOTOR / 'web').glob('*.js'))])).hexdigest()
            d = json.loads(c.read_text(encoding='utf8')) if c.exists() else {}
            if d.get('huella') != h: d = {'huella': h, 'montaje': _pagina('datos', f)[0]['montaje']}; c.parent.mkdir(exist_ok=True); c.write_text(json.dumps(d), encoding='utf8')
            self.hecho[f] = d['montaje']
        return self.hecho[f]
