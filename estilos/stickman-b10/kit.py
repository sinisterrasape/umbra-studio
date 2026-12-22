"""B10 · Escenas de la vida. Unidades del lienzo: 960×540 (horizontal) o 540×960 (vertical); el motor dibuja al doble y suaviza.

  p = pincel(im)                       Painter: p.rect, p.ellipse, p.line, p.poly, p.path, p.glow (mira ESTILO.md)
  im2 = fondo('cuarto', im, pintar)    decorado fijo: se dibuja una vez y se reutiliza
  s = postura(cadera, ...)             cuerpo de huesos fijos: manos y pies llegan a un punto o avisan
  s = andar(t, t0, t1, x0, x1, piso)   camina de x0 a x1 con pies plantados, y se detiene
  actor(im, s, tono)                   figura blanca, sin cara, con halo ('calido' o 'frio')
  im = camara(im, zoom, cx, cy)        acerca todo el plano
"""
import math, sys
from functools import lru_cache
from PIL import Image, ImageChops, ImageDraw, ImageFilter
import letras
sys.path.insert(0, str(letras.SKILL / 'assets/b10/landscape-warm-v1/source/animation'))
from drawing import Painter as _Painter, clamp, ease, mix, color, rgb
from poses import ik, limb, point, fast

BLANCO, CORE = '#f7f7f4', '#f7f7f4'
ACENTO = {'calido': '#f2c35e', 'frio': '#75d8ff', 'verde': '#79e88b', 'rojo': '#ef8267'}
MAX_SUB = {'horizontal': 58, 'vertical': 34}
LIENZO = {'horizontal': (960, 540), 'vertical': (540, 960)}
TORSO, CUELLO, MUSLO, PIERNA, BRAZO, ANTEBRAZO = 102, 41, 55, 55, 52, 56


class Painter(_Painter):
    def __init__(self, im, zoom=1., offset=(0., 0.)): super().__init__(im, zoom, offset); self.scale = min(im.size) / 540
    def clone(self, im): return Painter(im, self.zoom, self.offset)


def lienzo(f, tam): return Image.new('RGB', (tam[0] * 2, tam[1] * 2) if max(tam) <= 1000 else (round(tam[0] * 1.5), round(tam[1] * 1.5)), '#101827')
def pincel(im): return Painter(im)
_FONDOS = {}
def fondo(nombre, im, pintar):
    """pintar(p, ancho, alto) dibuja el decorado; devuelve una copia lista para animar encima."""
    k = (nombre, im.size)
    if k not in _FONDOS:
        b = Image.new('RGB', im.size, '#101827'); p = Painter(b); pintar(p, b.width / p.scale, b.height / p.scale); _FONDOS[k] = b
    im.paste(_FONDOS[k]); return im


def _llega(quien, a, b, r, s):
    d = math.dist(a, b)
    if d > r + s + .5: raise ValueError(f'{quien}: el punto ({b[0]:.0f}, {b[1]:.0f}) queda a {d:.0f} y solo llega a {r + s:.0f}. Acerca el cuerpo o el objeto; los huesos no se estiran')
    return b if d < r + s - .1 else (a[0] + (b[0] - a[0]) * (r + s - .1) / d, a[1] + (b[1] - a[1]) * (r + s - .1) / d)


def postura(cadera, e=1., inclina=0., mira=1, mano=None, mano2=None, pie=None, pie2=None, cabeza=0., codo=1, codo2=1):
    """Cadera en unidades del lienzo y e = escala. inclina: grados del torso hacia donde mira. cabeza: grados extra (+ agacha).
    mano / mano2 / pie / pie2: puntos del lienzo (mano y pie, los cercanos). Sin indicar: brazos caídos, de pie. codo = ±1 cambia hacia dónde dobla."""
    A = math.radians(inclina); h = (cadera[0] + mira * math.sin(A) * TORSO * e, cadera[1] - math.cos(A) * TORSO * e); B = A + math.radians(cabeza)
    c = (h[0] + mira * math.sin(B) * CUELLO * e, h[1] - math.cos(B) * CUELLO * e); pie = pie or (cadera[0] + mira * 12 * e, cadera[1] + 109 * e); pie2 = pie2 or (cadera[0] - mira * 12 * e, cadera[1] + 109 * e)
    mano = mano or (h[0] + mira * 9 * e, h[1] + 104 * e); mano2 = mano2 or (h[0] - mira * 9 * e, h[1] + 104 * e)
    mano, mano2 = _llega('mano', h, mano, BRAZO * e, ANTEBRAZO * e), _llega('mano2', h, mano2, BRAZO * e, ANTEBRAZO * e); pie, pie2 = _llega('pie', cadera, pie, MUSLO * e, PIERNA * e), _llega('pie2', cadera, pie2, MUSLO * e, PIERNA * e)
    J = lambda o, q, r, s, k: ik(o, q, r * e, s * e, k * mira)
    return dict(e=e, mira=mira, cadera=cadera, hombro=h, cabeza=c, cuello=point(c, h, .73), mano=mano, mano2=mano2, codo=J(h, mano, BRAZO, ANTEBRAZO, codo), codo2=J(h, mano2, BRAZO, ANTEBRAZO, codo2),
                pie=pie, pie2=pie2, rodilla=J(cadera, pie, MUSLO, PIERNA, -1), rodilla2=J(cadera, pie2, MUSLO, PIERNA, -1))


def sentado(asiento, piso, e=1., mira=1, **k):
    """Sentado con la cadera en asiento=(x, y) y los pies en el piso."""
    x, y = asiento; alcance = 109 * e; dy = piso - 9 * e - y; dx = min(56 * e, math.sqrt(max(0, alcance ** 2 - dy ** 2)))
    return postura(asiento, e, mira=mira, pie=(x + mira * dx, piso - 9 * e), pie2=(x + mira * max(0, dx - 14 * e), piso - 9 * e), **k)


def andar(t, t0, t1, x0, x1, piso, e=1., paso=.46, **k):
    """Camina entre t0 y t1. Antes y después queda de pie. Devuelve la postura (admite mano, inclina, cabeza…)."""
    mira = 1 if x1 >= x0 else -1; n = max(2, round((t1 - t0) / paso)); zan = (x1 - x0) / n; y = piso - 9 * e
    if abs(zan) > 74 * e: raise ValueError(f'andar: zancada de {abs(zan):.0f}; da más tiempo, menos distancia o más escala (máximo {74 * e:.0f})')
    q = clamp((t - t0) / (t1 - t0)) * n; i = min(n - 1, int(q)); u = q - i if t < t1 else 1.; pies = [x0 + 9 * e * mira, x0 - 9 * e * mira]
    # Cada paso cae media zancada por delante del cuerpo; los dos últimos dejan los pies juntos bajo él.
    for j in range(i + 1):
        f = 1 - j % 2; meta = x0 + zan * (j + 1.5) if j < n - 2 else x1 + (9 if j == n - 1 else -9) * e * mira
        if j < i: pies[f] = meta
        else: g = f; a = pies[f]; sube = math.sin(math.pi * u) * 15 * e; pies[f] = mix(a, meta, ease(u))
    anda = 0 < q < n; suave = min(1, 2.5 * q, 2.5 * (n - q)) if anda else 0; ps = [(pies[0], y), (pies[1], y)]; ps[g] = (pies[g], y - (sube if anda else 0))
    x = x0 + (x1 - x0) * _arranque(clamp((t - t0) / (t1 - t0)), n); lejos = max(abs(p[0] - x) for p in ps); alto = math.sqrt(max(1, (109.6 * e) ** 2 - lejos ** 2))
    cad = (x, y - alto + (2.5 * e * math.sin(math.pi * u) if anda else 0)); balance = math.cos(math.pi * (i + u)) * suave * 30 * e * mira; hx = cad[0] + mira * math.sin(math.radians(4 * suave)) * TORSO * e; hy = cad[1] - 101 * e
    k.setdefault('inclina', 4 * suave); k.setdefault('mano', (hx + balance + 8 * e * mira, hy + 98 * e)); k.setdefault('mano2', (hx - balance - 4 * e * mira, hy + 98 * e))
    return postura(cad, e, mira=mira, pie=ps[0], pie2=ps[1], **k)
def _arranque(q, n): return q - .12 / n * math.sin(2 * math.pi * q)   # sale y frena sin tirones


def actor(im, s, tono='calido', color_cuerpo=CORE):
    """Una sola silueta y después el halo: así no se ven cortes en hombros ni caderas."""
    capa = Image.new('RGBA', im.size); p = Painter(capa); e = s['e']; R = lambda *v: [x * e for x in v]
    limb(p, [s['hombro'], s['codo2'], s['mano2']], R(7.1, 7.1, 6.3), color_cuerpo); limb(p, [s['cadera'], s['rodilla2'], s['pie2']], R(10.1, 8.5, 7.6), color_cuerpo); limb(p, [s['cadera'], s['rodilla'], s['pie']], R(10.8, 9.1, 8), color_cuerpo)
    for x, y in (s['pie2'], s['pie']):
        X = lambda dx, dy: (x + dx * e * s['mira'], y + dy * e)
        p.path([('M', *X(-7, -3)), ('Q', *X(3, -3), *X(7, 0)), ('Q', *X(17, 1), *X(18, 7)), ('Q', *X(18, 9), *X(14, 9)), ('L', *X(-7, 9)), ('Q', *X(-11, 5), *X(-7, -3))], color_cuerpo)
    limb(p, [s['cuello'], s['hombro'], s['cadera']], R(8.8, 10.5, 10.8), color_cuerpo, rounding=.18); limb(p, [s['hombro'], s['codo'], s['mano']], R(7.8, 7.5, 6.7), color_cuerpo)
    x, y = s['cabeza']; r = 33.5 * e; p.ellipse((x - r, y - r, x + r, y + r), color_cuerpo)
    b = capa.getbbox(); k = p.scale; m = round(20 * k)
    if not b: return
    b = (max(0, b[0] - m), max(0, b[1] - m), min(im.width, b[2] + m), min(im.height, b[3] + m)); q = capa.crop(b); mk = q.getchannel('A'); halo = (255, 248, 229) if tono == 'calido' else (150, 226, 236)
    for r, a in ((9, .12), (3.5, .24)) if tono == 'calido' else ((14, .3), (5, .42)): im.paste(halo, b[:2], mk.filter(ImageFilter.GaussianBlur(r * k)).point(lambda v: round(v * a)))
    if tono == 'calido': im.paste((117, 110, 100), b[:2], ImageChops.subtract(mk.filter(ImageFilter.MaxFilter(2 * max(1, round(k * .55)) + 1)), mk).point(lambda v: round(v * .3)))
    im.paste(q, b[:2], mk)


def camara(im, zoom, cx, cy):
    """Acerca el plano hacia (cx, cy) en unidades del lienzo. Úsala con todo ya dibujado."""
    if zoom <= 1.0005: return im
    k = min(im.size) / 540; w, h = im.width / zoom, im.height / zoom; x = clamp(cx * k - w / 2, 0, im.width - w); y = clamp(cy * k - h / 2, 0, im.height - h)
    return im.transform(im.size, Image.Transform.AFFINE, (1 / zoom, 0, x, 0, 1 / zoom, y), Image.Resampling.BICUBIC)


def texto(im, s, x, y, alto=22, color=BLANCO, ancho=None):
    """Texto centrado en (x, y), en cualquier idioma."""
    k = min(im.size) / 540; letras.pegar_texto(im, s, x * k, (y + alto * .36) * k, alto * k, color, 'Poppins-Bold.ttf', ancho and ancho * k)


@lru_cache(maxsize=48)
def _rotulo(lineas, px, destacar, tono, w):
    from tiempos import limpia
    clave = {limpia(x) for d in destacar for x in d.split()}; filas = []
    for l in lineas:
        ps = [l] if letras.compuesto(l) else l.split(' '); e = 0
        ms = [(letras.mascara(q, px, 'Poppins-Bold.ttf'), ACENTO[tono] if limpia(q) in clave else BLANCO) for q in ps if q]; m = round(px * .25); esp = round(px * .28); an = sum(a.width - 2 * m for (a, _), _ in ms) + esp * (len(ms) - 1); filas.append((ms, an))
    M = max(a for _, a in filas) + px * 2; paso = round(px * 1.22); cara = Image.new('RGBA', (M, paso * len(filas) + px * 2)); som = Image.new('L', cara.size); m = round(px * .25); esp = round(px * .28)
    for i, (ms, an) in enumerate(filas):
        x = round((M - an) / 2); base = px + round(px * .85) + i * paso
        for (g, b), c in ms: som.paste(255, (x - m, base - b + max(1, px // 20)), g); cara.paste(rgb(c) + (255,), (x - m, base - b), g); x += g.width - 2 * m + esp
    som = som.filter(ImageFilter.MaxFilter(2 * max(1, px // 26) + 1)).filter(ImageFilter.GaussianBlur(px * .06)); f = Image.new('RGBA', cara.size, (10, 12, 18, 0)); f.putalpha(som.point(lambda v: round(v * .8))); return Image.alpha_composite(f, cara)


TONO_SUB = 'calido'   # escenas.py puede cambiarlo: import kit; kit.TONO_SUB = 'frio'
def acabar(im, t, f, tam, sub):
    im = im.resize(tam, Image.Resampling.LANCZOS)
    if sub:
        w, h = tam; px = round(min(w, h) * (.066 if f == 'horizontal' else .07)); an = lambda s: letras.mascara(s, px, 'Poppins-Bold.ttf')[0].width; ls = letras.partir(sub['texto'], lambda s: an(s) < w * (.7 if f == 'horizontal' else .84)); a = max(an(l) for l in ls)
        if a > w * .88: px = int(px * w * .88 / a)
        c = _rotulo(tuple(ls), px, tuple(sub.get('destacar', [])), TONO_SUB, w); u = (t - sub['inicio']) / min(.24, sub['fin'] - sub['inicio']); z = 1 if u >= 1 else 1.055 - .155 * (1 - u / .4) ** 2 if u < .4 else 1 + .055 * ((1 - u) / .6) ** 2
        if abs(z - 1) > .002: c = c.resize((round(c.width * z), round(c.height * z)), Image.Resampling.LANCZOS)
        im.paste(c, (round((w - c.width) / 2), round(h * (.115 if f == 'horizontal' else .15) - c.height / 2)), c)
    return im
