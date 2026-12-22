"""B8 · Mitología griega. Imágenes pintadas (las hace el usuario) movidas por código. Unidades: 1280×720 (horizontal) o 720×1280 (vertical).

  n, a, b = plano(t, [0, T[1].inicio, T[2].inicio], T.duracion)     qué plano toca (desde 0), cuándo empieza y cuándo acaba
  cam = camara(t, [(a, 640, 360, 1), (b, 800, 300, 1.5)])           (segundo, centro x, centro y, zoom ≥ 1); va suave de una a otra y se detiene
  cam = temblor(cam, t, t0, dur=.4, fuerza=10)                      sacudida corta (golpe, trueno)
  fondo(im, 'templo', cam, p=1)                                     p = profundidad: 1 = mismo suelo que los personajes; .3–.6 = lejano (solo si no se ve el suelo)
  c = figura(im, 'zeus', x, y, alto, cam, pose=2)                   personaje u objeto entero; (x, y) = centro de los pies
       otros: ancla='centro' · espejo=True · giro=grados · estira=1.02 · p=1.4 (delante) · alfa · luz='#ffd9a0' (tiñe) · sombra=False
              material='oro'|'piedra'|'sombra'|'hielo', cambio=0–1, origen=(.5, 1)   transforma la figura desde ese punto
  c.en(.2, .1)                                                      punto del lienzo que corresponde a ese lugar de la figura (0–1, 0–1)
  busto(im, 'zeus-busto', x, alto, cam, pose=1)                     primer plano: el corte queda siempre por debajo del cuadro
  num, e = pose(t, [(0, 1), (T.palabra(2, 'rayo'), 3)])             cambia de pose con un pequeño impulso: figura(..., pose=num, estira=e)
  respira(t)                                                        vida mínima en reposo: estira=respira(t)
  luz(im, x, y, radio, color, fuerza, cam) · rayo(im, a, b, t, cam) · tono(im, color, u) · vineta(im, u)
  particulas(im, t, 'polvo'|'brasas'|'lluvia'|'nieve', cantidad)
  seg(t, a, b) 0→1 suave · mix(a, b, u) · clamp(x)
"""
import math, random
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
import letras

LISTAS = Path(__file__).resolve().parents[1] / 'imagenes/listas'
LIENZO = {'horizontal': (1280, 720), 'vertical': (720, 1280)}
MAX_SUB = {'horizontal': 52, 'vertical': 44}
LETRA = 'C:/Windows/Fonts/georgiab.ttf'
AVISOS = {}
MATERIAL = {'oro': ('#3a1f04', '#b8740f', '#ffe06a'), 'piedra': ('#26262b', '#85858c', '#e4e3df'), 'sombra': ('#050508', '#15141d', '#2f2c3d'), 'hielo': ('#12324d', '#6fb6d9', '#f2fcff')}


def clamp(x, a=0., b=1.): return max(a, min(b, x))
def mix(a, b, u): return a + (b - a) * u
def seg(t, a, b): u = clamp((t - a) / max(1e-6, b - a)); return u * u * u * (u * (6 * u - 15) + 10)
def rgb(c): return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else tuple(c)
def lienzo(f, tam): _TAM[0] = LIENZO[f]; return Image.new('RGB', tam, '#0b0d14')
def _k(im): return im.width / (1280 if im.width > im.height else 720)
def _wh(im): return (1280, 720) if im.width > im.height else (720, 1280)


class Cam:
    def __init__(self, x, y, zoom, tam): 
        w, h = tam; self.tam = tam; self.zoom = max(1., zoom); mx, my = w / 2 / self.zoom, h / 2 / self.zoom   # nunca enseña fuera del fondo
        self.x, self.y = clamp(x, mx, w - mx), clamp(y, my, h - my)
    def ver(self, x, y, p=1.):
        """Punto del mundo → punto del lienzo, y escala a esa profundidad."""
        w, h = self.tam; z = 1 + (self.zoom - 1) * p; return (x - (w / 2 + (self.x - w / 2) * p)) * z + w / 2, (y - (h / 2 + (self.y - h / 2) * p)) * z + h / 2, z


def camara(t, claves):
    """claves: [(segundo, x, y, zoom), …]. El lienzo es el del formato que se está dibujando."""
    tam = _TAM[0]; a = claves[0]
    for b in claves[1:]:
        if t >= b[0]: a = b; continue
        if t > a[0]: u = seg(t, a[0], b[0]); return Cam(mix(a[1], b[1], u), mix(a[2], b[2], u), a[3] * (b[3] / a[3]) ** u, tam)
        break
    return Cam(a[1], a[2], a[3], tam)
_TAM = [(1280, 720)]
def temblor(cam, t, t0, dur=.4, fuerza=10):
    if not t0 <= t < t0 + dur: return cam
    q = (1 - (t - t0) / dur) ** 2 * fuerza; return Cam(cam.x + q * math.sin((t - t0) * 71), cam.y + q * math.sin((t - t0) * 93 + 1), max(cam.zoom, 1 + fuerza / 250), cam.tam)
def plano(t, cortes, fin):
    n = max([i for i, c in enumerate(cortes) if c <= t + 1e-6], default=0); return n, cortes[n], cortes[n + 1] if n + 1 < len(cortes) else fin
def pose(t, cambios):
    n = max([i for i, c in enumerate(cambios) if c[0] <= t + 1e-6], default=0); u = (t - cambios[n][0]) / .28
    return cambios[n][1], 1 + (.055 * math.sin(math.pi * u * 1.5) * (1 - u) if n and 0 <= u < 1 else 0)
def respira(t, fase=0., cuanto=.007): return 1 + cuanto * math.sin(t * 2.1 + fase)


# ---------- imágenes ----------
def _ruta(nombre, n):
    if (LISTAS / f'{nombre}_{n}.png').exists(): return LISTAS / f'{nombre}_{n}.png'
    for x in ('.png', '.jpg'):
        if (LISTAS / f'{nombre}{x}').exists():
            if n != 1: raise ValueError(f'«{nombre}» solo tiene una pose y pides la {n}')
            return LISTAS / f'{nombre}{x}'
    hay = sorted(p.stem for p in LISTAS.glob('*.*') if p.suffix != '.json'); raise ValueError(f'no existe la imagen «{nombre}» (pose {n}). Hay: {", ".join(hay) or "ninguna"}')
@lru_cache(maxsize=24)
def _base(nombre, n, material=None):
    im = Image.open(_ruta(nombre, n)); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB')
    if material:
        o, m, c = MATERIAL[material]; q = ImageOps.colorize(ImageOps.autocontrast(im.convert('RGB').convert('L'), 1).point(lambda v: round(255 * (v / 255) ** 1.5)), o, c, m).convert('RGBA'); q.putalpha(im.getchannel('A')); return q
    return im
@lru_cache(maxsize=48)
def _nivel(nombre, n, nivel, material=None):
    im = _base(nombre, n, material); return im if not nivel else im.resize((max(1, im.width >> nivel), max(1, im.height >> nivel)), Image.Resampling.BOX)
def _afin(im, src, S, ancla, punto, giro=0., sy=1., espejo=False):
    """Trozo visible de src colocado: escala S (px por px), ancla en src → punto en im. Devuelve (trozo, esquina)."""
    g = math.radians(giro); co, si = math.cos(g), math.sin(g); s = -1 if espejo else 1; esq = []
    for x, y in ((0, 0), (src.width, 0), (0, src.height), (src.width, src.height)):
        a, b = (x - ancla[0]) * S * s, (y - ancla[1]) * S * sy; esq.append((punto[0] + a * co - b * si, punto[1] + a * si + b * co))
    x0, y0 = max(0, math.floor(min(e[0] for e in esq)) - 1), max(0, math.floor(min(e[1] for e in esq)) - 1); x1, y1 = min(im.width, math.ceil(max(e[0] for e in esq)) + 1), min(im.height, math.ceil(max(e[1] for e in esq)) + 1)
    if x1 <= x0 or y1 <= y0: return None, None
    A, B = co / S * s, si / S * s; D, E = -si / (S * sy), co / (S * sy); dx, dy = x0 - punto[0], y0 - punto[1]
    return src.transform((x1 - x0, y1 - y0), Image.Transform.AFFINE, (A, B, A * dx + B * dy + ancla[0], D, E, D * dx + E * dy + ancla[1]), Image.Resampling.BICUBIC), (x0, y0)


def fondo(im, nombre, cam=None, p=1., luz=None, desenfoque=0.):
    k = _k(im); w, h = _wh(im); cam = cam or Cam(w / 2, h / 2, 1, (w, h)); b = _base(nombre, 1)
    if (b.width > b.height) != (w > h): raise ValueError(f'el fondo «{nombre}» no es del formato de este vídeo')
    cx, cy, z = cam.ver(w / 2, h / 2, p); S = max(w * k / b.width, h * k / b.height) * z * 1.001; n = max(0, math.floor(math.log2(1 / S))) if S < 1 else 0; q = _nivel(nombre, 1, n)
    t, o = _afin(im, q, S * b.width / q.width, (q.width / 2, q.height / 2), (cx * k, cy * k))
    if desenfoque: t = t.filter(ImageFilter.GaussianBlur(desenfoque * k))
    im.paste(ImageChops.multiply(t, Image.new('RGB', t.size, rgb(luz))) if luz else t, o); return im


class Caja:
    def __init__(self, x, y, ancho, alto, espejo): self.x, self.y, self.ancho, self.alto, self.espejo = x, y, ancho, alto, espejo
    def en(self, u, v): return self.x + (1 - u if self.espejo else u) * self.ancho, self.y + v * self.alto


def figura(im, nombre, x, y, alto, cam=None, pose=1, p=1., ancla='pies', espejo=False, giro=0., estira=1., alfa=1., luz=None, sombra=True, material=None, cambio=1., origen=(.5, 1)):
    k = _k(im); w, h = _wh(im); cam = cam or Cam(w / 2, h / 2, 1, (w, h)); b = _base(nombre, pose); X, Y, z = cam.ver(x, y, p); an = alto * b.width / b.height
    S = alto * z * k / b.height; n = max(0, math.floor(math.log2(1 / S))) if S < 1 else 0; q = _nivel(nombre, pose, n)
    f = S * 1.5 / k                                            # ampliación en el vídeo final (1080p); solo avisa, nunca para la entrega
    if f > 1.9: AVISOS[nombre] = max(f, AVISOS.get(nombre, 0))
    if material and cambio > 0:
        m = _nivel(nombre, pose, n, material)
        if cambio >= 1: q = m
        else:
            yy, xx = np.mgrid[0:q.height, 0:q.width]; d = np.hypot(xx - origen[0] * q.width, yy - origen[1] * q.height); R = math.hypot(q.width, q.height) * 1.1; f = R * .06
            q = Image.composite(m, q, Image.fromarray((np.clip((cambio * (R + f) - d) / f, 0, 1) * 255).astype(np.uint8)))
    if sombra and ancla == 'pies' and Y < h + 40: _sombra(im, X * k, Y * k, an * z * k * .42, alfa)
    t, o = _afin(im, q, S * b.height / q.height, (q.width / 2, q.height if ancla == 'pies' else q.height / 2), (X * k, Y * k), giro, estira, espejo)
    if t:
        a = t.getchannel('A')
        if alfa < 1: a = a.point(lambda v: round(v * clamp(alfa)))
        c = t.convert('RGB'); im.paste(ImageChops.multiply(c, Image.new('RGB', c.size, rgb(luz))) if luz else c, o, a)
    return Caja(x - an / 2, y - (alto if ancla == 'pies' else alto / 2), an, alto, espejo)


def busto(im, nombre, x, alto, cam=None, pose=1, **o):
    """Primer plano pegado al borde inferior; con la cámara en marcha el corte sigue fuera del cuadro."""
    w, h = _wh(im); cam = cam or Cam(w / 2, h / 2, 1, (w, h)); bajo = cam.y + h / 2 / cam.zoom
    return figura(im, nombre, x, max(h, bajo) + alto * .02, alto, cam, pose, sombra=False, **o)


def _sombra(im, x, y, r, alfa):
    r = max(4, r); a, b = round(r * 1.3), max(3, round(r * .3)); m = _gota().resize((2 * a, 2 * b)); im.paste((14, 10, 18), (round(x - a), round(y - b * .9)), m.point(lambda v: round(v * .5 * clamp(alfa))))
@lru_cache(maxsize=1)
def _gota(): y, x = np.mgrid[-1:1:200j, -1:1:200j]; return Image.fromarray((np.clip(1 - np.hypot(x, y), 0, 1) ** .8 * 255).astype(np.uint8))


# ---------- luz y ambiente ----------
def luz(im, x, y, radio, color='#ffc56b', fuerza=.6, cam=None, p=1.):
    k = _k(im); z = 1
    if cam: x, y, z = cam.ver(x, y, p)
    r = round(radio * z * k); 
    if r < 2 or fuerza <= 0: return im
    x0, y0 = round(x * k) - r, round(y * k) - r; caja = (max(0, x0), max(0, y0), min(im.width, x0 + 2 * r), min(im.height, y0 + 2 * r))
    if caja[2] <= caja[0] or caja[3] <= caja[1]: return im
    m = _gota().resize((2 * r, 2 * r)).crop((caja[0] - x0, caja[1] - y0, caja[2] - x0, caja[3] - y0)); c = rgb(color)
    im.paste(ImageChops.screen(im.crop(caja), Image.merge('RGB', [m.point(lambda v, q=q: round(v * q / 255 * clamp(fuerza))) for q in c])), caja[:2]); return im
def tono(im, color, u):
    """Tiñe todo el cuadro (noche, destello blanco, fundido a negro)."""
    if u > 0: im.paste(Image.blend(im, Image.new('RGB', im.size, rgb(color)), clamp(u)))
    return im
@lru_cache(maxsize=4)
def _vin(tam): y, x = np.mgrid[-1:1:tam[1] * 1j, -1:1:tam[0] * 1j]; return Image.fromarray((np.clip((np.hypot(x * .85, y * .85) - .55) / .75, 0, 1) ** 1.4 * 255).astype(np.uint8))
def vineta(im, u=.5): im.paste((6, 6, 14), (0, 0), _vin(im.size).point(lambda v: round(v * clamp(u)))); return im
def rayo(im, a, b, t, cam=None, grosor=5, color='#ffe45c', p=1.):
    """Rayo quebrado de a a b (puntos del mundo); cambia de forma 12 veces por segundo."""
    k = _k(im); z = 1
    if cam: (ax, ay, z), (bx, by, _) = cam.ver(*a, p), cam.ver(*b, p); a, b = (ax, ay), (bx, by)
    r = random.Random(int(t * 12) * 7 + 3); L = math.dist(a, b); n = max(4, int(L / 45)); nx, ny = -(b[1] - a[1]) / max(1, L), (b[0] - a[0]) / max(1, L); pts = []
    for i in range(n + 1): d = 0 if i in (0, n) else r.uniform(-1, 1) * L * .055; u = i / n; pts.append(((mix(a[0], b[0], u) + nx * d) * k * 2, (mix(a[1], b[1], u) + ny * d) * k * 2))
    ramas = [[pts[i], (pts[i][0] + r.uniform(-1, 1) * L * .3 * k, pts[i][1] + r.uniform(.2, 1) * L * .3 * k)] for i in range(2, n - 1, 3)]
    for g, c in ((2.6, '#3a2a08'), (1.6, color), (.6, '#fffdf0')):
        m = Image.new('L', (im.width * 2, im.height * 2)); d = ImageDraw.Draw(m)
        for q, f in [(pts, 1)] + [(x, .5) for x in ramas]: d.line(q, fill=255, width=max(1, round(grosor * z * g * f * k * 2)), joint='curve')
        im.paste(rgb(c), (0, 0), m.reduce(2))
    return luz(im, *b, L * .45, color, .45)
def particulas(im, t, tipo='polvo', cantidad=40):
    """Se dibujan por encima de todo. Mismo segundo, mismas partículas."""
    vx, vy, tam, col, al = {'polvo': (9, -7, (1.2, 2.6), '#ffe9c0', .4), 'brasas': (14, -70, (1.4, 3.4), '#ff9a3c', .9), 'lluvia': (-140, 900, (1, 1.6), '#bcd3ea', .45), 'nieve': (18, 60, (1.6, 3.6), '#ffffff', .8)}[tipo]
    k = _k(im); w, h = _wh(im); m = Image.new('L', im.size); d = ImageDraw.Draw(m); r = random.Random(11)
    for _ in range(cantidad):
        x0, y0, s, f = r.uniform(0, w), r.uniform(0, h), r.uniform(*tam), r.uniform(0, 6.3); v = r.uniform(.6, 1.3)
        x = (x0 + vx * v * t + 14 * math.sin(t * 1.3 + f)) % (w + 40) - 20; y = (y0 + vy * v * t) % (h + 40) - 20; a = round(255 * al * (.55 + .45 * math.sin(t * 2.4 * v + f)))
        if tipo == 'lluvia': d.line(((x * k, y * k), ((x - 5) * k, (y + 32) * k)), fill=a, width=max(1, round(s * k)))
        else: d.ellipse(((x - s) * k, (y - s) * k, (x + s) * k, (y + s) * k), fill=a)
    im.paste(rgb(col), (0, 0), m); return im


# ---------- subtítulos ----------
@lru_cache(maxsize=48)
def _rotulo(lineas, px, destacar):
    from tiempos import limpia
    clave = {limpia(x) for d in destacar for x in d.split()}; m = max(2, round(px * .25)); esp = round(px * .27); filas = []
    for l in lineas:
        ms = [(letras.mascara(q, px, LETRA), '#ffd76a' if limpia(q) in clave else '#fbf6ea') for q in ([l] if letras.compuesto(l) else l.split(' ')) if q]; filas.append((ms, sum(a.width - 2 * m for (a, _), _ in ms) + esp * (len(ms) - 1)))
    W = max(a for _, a in filas) + 2 * px; paso = round(px * 1.3); H = paso * len(filas) + px; cara = Image.new('RGBA', (W, H)); s = Image.new('L', (W, H))
    for i, (ms, an) in enumerate(filas):
        x = round((W - an) / 2); y = round(px * 1.25) + i * paso
        for (g, b), c in ms: s.paste(255, (x - m, y - b), g); cara.paste(rgb(c) + (255,), (x - m, y - b), g); x += g.width - 2 * m + esp
    s = s.filter(ImageFilter.MaxFilter(2 * max(1, round(px * .055)) + 1)); s = ImageChops.lighter(s, s.filter(ImageFilter.GaussianBlur(px * .16))); f = Image.new('RGBA', (W, H), (16, 9, 14, 0)); f.putalpha(s); return Image.alpha_composite(f, cara)


def acabar(im, t, f, tam, sub):
    if sub:
        w, h = tam; px = round(min(w, h) * (.049 if f == 'horizontal' else .058)); an = lambda s: letras.mascara(s, px, LETRA)[0].width; ls = letras.partir(sub['texto'], lambda s: an(s) < w * .84); a = max(an(l) for l in ls)
        if a > w * .9: px = int(px * w * .9 / a)
        c = _rotulo(tuple(ls), px, tuple(sub.get('destacar', []))); y = h * (.9 if f == 'horizontal' else .84); u = clamp((t - sub['inicio']) / .12)
        im.paste(c, (round((w - c.width) / 2), round(y - c.height / 2)), c.getchannel('A').point(lambda v: round(v * u)) if u < 1 else c)
    return im
