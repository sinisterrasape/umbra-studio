"""B9 · Pizarra. Lienzo de 1280×720 (horizontal) o 720×1280 (vertical); todas las coordenadas van en esas unidades.

  P = Pizarra('horizontal')
  P.escena(0)                                       página limpia desde ese segundo
  P.trazo('ana', persona(200, 215, 'feliz'), 0.1, 1.0)     dibuja una lista de (puntos, rol) entre dos segundos
  P.texto('t', '1000 €', 640, 300, 30, 1.1, 1.6, ROJO)     letra a mano, centrada en x, desde y (arriba), alto de mayúscula
  P.arrastrar('ficha', (240, 0), 5.0, 6.2)          selecciona, mueve y suelta un grupo ya dibujado
  P.pintar(im, t)
Hay UNA sola pluma: si dos cosas se escriben a la vez, el motor avisa con el segundo exacto.
"""
import math, unicodedata
from PIL import Image, ImageDraw
import letras
import b9_sketch_kit as K
from b9_sketch_kit import make_circle, arc_pts, ease_in_out, lerp

TINTA, ROJO, GRIS = K.INK, K.RED, K.GRAY
MAX_SUB = {'horizontal': 58, 'vertical': 30}
LIENZO = {'horizontal': (1280, 720), 'vertical': (720, 1280)}


def lienzo(f, tam):
    w, h = LIENZO[f]; s = 3 if max(tam) > 1000 else 2
    return Image.new('RGB', (w * s, h * s), K.CANVAS_BG)


# ---------- letra a mano con tildes ----------
AB = {k: (v[0], v[1]) for k, v in K._letters().items()}
def _caja(ls): xs = [x for l in ls for x, _ in l]; ys = [y for l in ls for _, y in l]; return min(xs), max(xs), min(ys), max(ys)
def _tilde(marca, x, y):
    return {'\u0301': [[(x - .05, y - .1), (x + .11, y - .3)]], '\u0300': [[(x + .05, y - .1), (x - .11, y - .3)]],
            '\u0302': [[(x - .13, y - .1), (x, y - .27), (x + .13, y - .1)]], '\u0303': [[(x - .2, y - .12), (x - .1, y - .22), (x + .02, y - .16), (x + .12, y - .12), (x + .22, y - .21)]],
            '\u0308': [arc_pts(x - .11, y - .17, .03, .03, 0, 360, 6), arc_pts(x + .11, y - .17, .03, .03, 0, 360, 6)], '\u030a': [arc_pts(x, y - .2, .08, .08, 0, 360, 10)]}.get(marca)
def _glifo(ch):
    if ch in AB: return AB[ch]
    if ch in '¿¡':
        ls, a = AB['?' if ch == '¿' else '!']; x0, x1, y0, y1 = _caja(ls); r = [[(x0 + x1 - x, y0 + y1 - y + .22) for x, y in l] for l in ls]; AB[ch] = (r, a); return AB[ch]
    if ch == '€': AB[ch] = ([arc_pts(.46, .5, .33, .5, -48, -312, 18), [(0, .4), (.5, .4)], [(0, .6), (.46, .6)]], .82); return AB[ch]
    if ch == '$': ls, a = AB['S']; x0, x1, y0, y1 = _caja(ls); m = (x0 + x1) / 2; AB[ch] = (list(ls) + [[(m, y0 - .1), (m, y1 + .1)]], a); return AB[ch]
    if ch in '()': AB[ch] = ([arc_pts(.32, .5, .22, .6, 120, 240, 10) if ch == '(' else arc_pts(0, .5, .22, .6, -60, 60, 10)], .36); return AB[ch]
    if ch == '=': AB[ch] = ([[(.06, .42), (.44, .42)], [(.06, .64), (.44, .64)]], .52); return AB[ch]
    if ch == ';': AB[ch] = (list(AB[':'][0])[:1] + list(AB[','][0]), AB[','][1]); return AB[ch]
    if ch == 'ß': AB[ch] = AB['B']; return AB[ch]
    d = unicodedata.normalize('NFD', ch)
    if len(d) == 2 and d[0] in AB:
        ls, a = AB[d[0]]; x0, x1, y0, y1 = _caja(ls)
        if d[1] == '\u0327': AB[ch] = (list(ls) + [[((x0 + x1) / 2, y1), ((x0 + x1) / 2 + .08, y1 + .12), ((x0 + x1) / 2 - .05, y1 + .24)]], a); return AB[ch]
        if d[0] in 'ij': ls = [l for l in ls if _caja([l])[3] - _caja([l])[2] > .2]; x0, x1, y0, y1 = _caja(ls)
        m = _tilde(d[1], (x0 + x1) / 2, y0)
        if m: AB[ch] = (list(ls) + m, a); return AB[ch]
    return None
CAMBIOS = str.maketrans({'“': '"', '”': '"', '«': '"', '»': '"', '‘': "'", '’': "'", '–': '-', '—': '-', '…': '.', '\u00a0': ' '})
def _a_mano(s):
    s = unicodedata.normalize('NFC', s.replace('…', '...')).translate(CAMBIOS)
    return s, all(_glifo(c) for c in s)


# ---------- figuras: devuelven [(puntos, rol)] · roles: contour, scenery, object, detail, fine ----------
def curva(a, b, c, n=16): return [((1 - u) ** 2 * a[0] + 2 * u * (1 - u) * b[0] + u * u * c[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * b[1] + u * u * c[1]) for u in [i / n for i in range(n + 1)]]
def circulo(cx, cy, r, ry=None, rol='contour'): return [(make_circle(cx, cy, r, ry, seed=int(cx) % 7), rol)]
def linea(*pts, rol='object'): return [(list(pts), rol)]
def caja(x, y, w, h, rol='object'): return [([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], rol)]
def flecha(a, b, rol='object'):
    t = math.atan2(b[1] - a[1], b[0] - a[0]); p = [(b[0] - 15 * math.cos(t + s), b[1] - 15 * math.sin(t + s)) for s in (.55, -.55)]
    return [([a, b], rol), ([p[0], b, p[1]], rol)]
def cabeza(cx, cy, r=40, animo='normal', pelo=None, mira=1):
    P = circulo(cx, cy, r, r * 1.03)
    if pelo == 'coleta': P += [(curva((cx - r * .75, cy - r * .68), (cx + r * .1, cy - r * .45), (cx + r * .35, cy - r * .95)), 'object'), (curva((cx - r * .86, cy - r * .5), (cx - r * 1.35, cy - r * 1.1), (cx - r * 1.75, cy - r * .2)), 'object')]
    if pelo == 'corto': P += [(curva((cx - r * .3, cy - r * .98), (cx - r * .25, cy - r * 1.5), (cx + r * .25, cy - r * 1.42)), 'object'), (curva((cx, cy - r), (cx + r * .15, cy - r * 1.35), (cx + r * .55, cy - r * 1.2)), 'object')]
    for e in (-.18, .36): P.append(([(cx + mira * r * e, cy - r * .22), (cx + mira * r * e, cy + r * .06)], 'contour'))
    if animo == 'sorpresa': P.append((make_circle(cx + mira * r * .1, cy + r * .48, r * .13, r * .17, steps=12), 'object'))
    else:
        k = {'feliz': .38, 'normal': 0, 'triste': -.27}[animo]; P.append((curva((cx - mira * r * .16, cy + r * .45), (cx + mira * r * .1, cy + r * (.45 + k)), (cx + mira * r * .4, cy + r * .45)), 'object'))
    return P
def persona(cx, cy, animo='normal', mano_d=None, mano_i=None, pelo=None, mira=1, e=1):
    """Persona de pie: cabeza en (cx, cy), pies unos 251·e más abajo. mano_d / mano_i: punto al que llega cada mano."""
    n = cy + 40 * e; h = n + 110 * e; X = lambda dx, dy: (cx + dx * e, n + dy * e)
    return cabeza(cx, cy, 40 * e, animo, pelo, mira) + [(curva(X(0, 0), X(-5, 55), X(0, 110)), 'contour'),
        (curva(X(-1, 22), X(-38, 42), mano_i or X(-30, 88)), 'contour'), (curva(X(0, 22), X(30, 58), mano_d or X(42, 80)), 'contour'),
        ([X(0, 110), X(-20, 160), X(-24, 210), X(-38, 211)], 'contour'), ([X(0, 110), X(18, 158), X(22, 210), X(38, 210)], 'contour')]


class Pizarra:
    def __init__(self, formato): self.f = formato; self.w, self.h = LIENZO[formato]; self.E = []; self.S = []; self.M = {}; self.t = 0; self.cache = {}
    def escena(self, t):
        if self.E and t < self.t - 1e-3: raise ValueError(f'La escena empieza en {t:.2f} s pero la pluma sigue escribiendo hasta {self.t:.2f} s')
        self.E.append(t); self.t = t
    def _turno(self, gid, t0, t1):
        if not self.E: raise ValueError('Empieza con P.escena(0)')
        if t0 < self.t - 1e-3: raise ValueError(f'«{gid}» empieza en {t0:.2f} s pero la pluma está ocupada hasta {self.t:.2f} s')
        if t1 - t0 < .05: raise ValueError(f'«{gid}» necesita más tiempo ({t0:.2f}–{t1:.2f} s)')
        self.t = t1
    def _colocar(self, gid, paths, t0, t1, color, ancho=None, ondula=.5):
        largo = [max(6, sum(math.dist(a, b) for a, b in zip(p, p[1:]))) ** .65 for p, _ in paths]; pausa = min(.03, (t1 - t0) * .25 / len(paths)); util = t1 - t0 - pausa * len(paths); t = t0
        for (p, rol), l in zip(paths, largo):
            d = util * l / sum(largo)
            self.S.append({'esc': len(self.E) - 1, 'gid': gid, 'start': t, 'end': t + d, 'pts': K.sample_organic(p, seed=len(self.S) + 3, wobble=ondula), 'color': color, 'width': ancho or K.PEN_WIDTHS[rol]}); t += d + pausa
    def trazo(self, gid, paths, t0, t1, color=TINTA): self._turno(gid, t0, t1); self._colocar(gid, paths, t0, t1, color)
    def texto(self, gid, s, cx, y, alto, t0, t1, color=TINTA):
        self._turno(gid, t0, t1); limpio, mano = _a_mano(s)
        if not mano: self.S.append({'esc': len(self.E) - 1, 'gid': gid, 'start': t0, 'end': t1, 'letras': s, 'cx': cx, 'y': y, 'alto': alto, 'color': color}); return
        P = []; c = 0
        for ch in limpio:
            ls, av = _glifo(ch); P += [[(x * alto + c, v * alto + y) for x, v in l] for l in ls]; c += (av + .04) * alto
        if not P: raise ValueError(f'«{gid}»: texto vacío')
        xs = [x for l in P for x, _ in l]; dx = cx - (min(xs) + max(xs)) / 2
        if min(xs) + dx < 12 or max(xs) + dx > self.w - 12: raise ValueError(f'«{s}» se sale del lienzo: hazlo más pequeño o muévelo')
        self._colocar(gid, [([(x + dx, v) for x, v in l], 'label') for l in P], t0, t1, color, max(2.2, alto * .11), .12)
    def arrastrar(self, gid, delta, t0, t1):
        """La pluma se detiene; el cursor selecciona el grupo, lo mueve por un arco suave y lo suelta."""
        self._turno(gid, t0, t1); n = len(self.E) - 1; pts = [p for s in self.S if s['gid'] == gid and s['esc'] == n for p in s.get('pts', [])]
        if not pts: raise ValueError(f'arrastrar: no hay nada dibujado llamado «{gid}» en esta escena')
        x0, x1, y0, y1 = _caja([pts]); self.M.setdefault((n, gid), []).append({'t0': t0, 't1': t1, 'd': delta, 'caja': (x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18)})
    def _desp(self, n, gid, t):
        x = y = 0
        for m in self.M.get((n, gid), []):
            a, b = m['t0'] + (m['t1'] - m['t0']) * .25, m['t1'] - (m['t1'] - m['t0']) * .18; u = ease_in_out((t - a) / (b - a)); largo = math.hypot(*m['d'])
            x += m['d'][0] * u; y += m['d'][1] * u - math.sin(math.pi * u) * largo * .08
        return x, y
    def _uno(self, im, d, s, t, o, ss):
        if 'pts' in s: K.draw_stroke(d, s, t, o, ss=ss); return
        m, b = letras.mascara(s['letras'], round(s['alto'] * 1.35 * ss)); u = min(1, (t - s['start']) / (s['end'] - s['start']))
        w = round(m.width * u); q = Image.new('L', m.size); x = m.width - w if letras.rtl(s['letras']) else 0; q.paste(m.crop((x, 0, x + w, m.height)), (x, 0))
        im.paste(s['color'], (round((s['cx'] + o[0]) * ss - m.width / 2), round((s['y'] + s['alto'] + o[1]) * ss - b)), q)
    def pintar(self, im, t):
        ss = im.width // self.w; n = max([i for i, a in enumerate(self.E) if a <= t], default=0); C = self.cache
        if C.get('n') != n or C.get('t', 0) > t or C['im'].size != im.size: C.update(n=n, im=im.copy(), hecho=set())
        C['t'] = t; bd = ImageDraw.Draw(C['im']); vivos = []
        for k, s in enumerate(self.S):
            if s['esc'] != n or s['start'] >= t or k in C['hecho']: continue
            if (n, s['gid']) in self.M or s['end'] > t: vivos.append(s)
            else: self._uno(C['im'], bd, s, t, (0, 0), ss); C['hecho'].add(k)
        im.paste(C['im']); d = ImageDraw.Draw(im)
        for s in vivos: self._uno(im, d, s, t, self._desp(n, s['gid'], t), ss)
        for (e, gid), ms in self.M.items():
            for m in ms:
                if e != n or not m['t0'] <= t < m['t1'] + .25: continue
                x, y, w, h = m['caja']; i = self._desp(n, gid, m['t0']); ox, oy = self._desp(n, gid, t); g = (x + w * .6 + ox, y + h * .62 + oy); sel = m['t0'] + (m['t1'] - m['t0']) * .15
                if sel <= t < m['t1'] - .06: K.draw_handles(d, (x + ox, y + oy, w, h), ss=ss)
                if t < sel: u = ease_in_out((t - m['t0']) / (sel - m['t0'])); g = (lerp(g[0] + 130, g[0], u), lerp(g[1] + 90, g[1], u))
                if t > m['t1']: g = (g[0] + 80 * (t - m['t1']) / .25, g[1])
                K.draw_cursor(d, *g, ss=ss)


def acabar(im, t, f, tam, sub):
    im = im.resize(tam, Image.Resampling.BOX)
    if sub:
        e = tam[0] / LIENZO[f][0]; limpio, mano = _a_mano(sub['texto']); alto = 27 if f == 'horizontal' else 26; y = 636 if f == 'horizontal' else 1044
        cabe = lambda s: sum(_glifo(c)[1] + .015 for c in s) * alto < LIENZO[f][0] * .9 if mano else len(s) < MAX_SUB[f] * .7
        for i, l in enumerate(letras.partir(limpio if mano else sub['texto'], cabe)):
            yy = y + i * alto * 1.65 - (alto * .4 if f == 'horizontal' and i == 0 and not cabe(sub['texto'] if not mano else limpio) else 0)
            if mano:
                s4 = 4; banda = Image.new('L', (tam[0] * s4, round(alto * 2.2 * e) * s4)); d = ImageDraw.Draw(banda); c = 0; P = []
                for ch in l:
                    ls, av = _glifo(ch); P += [[(x * alto + c, v * alto + alto * .45) for x, v in q] for q in ls]; c += (av + .015) * alto
                dx = LIENZO[f][0] / 2 - c / 2; an = max(1, round(2.3 * e * s4)); r = an / 2
                for q in P: d.line([((x + dx) * e * s4, v * e * s4) for x, v in q], fill=255, width=an, joint='curve')
                for q in P:
                    # Remate redondo; los puntos (de la i, dos puntos, punto final) llevan más cuerpo para que se lean.
                    x0, x1, y0, y1 = _caja([q]); punto = max(x1 - x0, y1 - y0) < alto * .13
                    for x, v in ([((x0 + x1) / 2, (y0 + y1) / 2)] if punto else (q[0], q[-1])):
                        R = r * (1.6 if punto else 1); a, b = (x + dx) * e * s4, v * e * s4; d.ellipse((a - R, b - R, a + R, b + R), fill=255)
                banda = banda.resize((tam[0], banda.height // s4), Image.Resampling.LANCZOS); im.paste(K.CAP_GRAY, (0, round((yy - alto * .45) * e)), banda)
            else: letras.pegar_texto(im, l, tam[0] / 2, (yy + alto) * e, alto * 1.25 * e, K.CAP_GRAY, ancho_max=tam[0] * .92)
    return im
