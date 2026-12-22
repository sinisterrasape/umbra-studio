"""B7 · Teatro de píxeles. Lienzo lógico de 320×180 (horizontal) o 180×320 (vertical), que se amplía sin suavizar.

Todo lo de b7_pixel_primitives y b7_pure_pixel_kit está disponible con «from kit import *» (px_line, px_circle, draw_hero,
draw_brick_wall, draw_pixel_bed, draw_bevel_button, zoom_crop_stage…). Para escribir usa texto() y no draw_label: texto() tiene
tildes, ñ, ¿¡ y todos los idiomas. Deja libre la banda de subtítulos: y ≥ 160 (horizontal) o y ≥ 256 (vertical).
"""
import math, unicodedata
from functools import lru_cache
from PIL import Image, ImageDraw
import letras
from b7_pixel_primitives import *
from b7_pure_pixel_kit import *
from b7_reflective_ending import EndingPlan

MAX_SUB = {'horizontal': 46, 'vertical': 19}
LIENZO = {'horizontal': (320, 180), 'vertical': (180, 320)}
BANDA = {'horizontal': 160, 'vertical': 256}


def lienzo(f, tam): return Image.new('RGB', LIENZO[f], INK)


MARCAS = {'\u0301': ['0010', '0100'], '\u0300': ['0100', '0010'], '\u0302': ['0100', '1010'], '\u0303': ['0101', '1010'], '\u0308': ['1010', '0000'], '\u030a': ['0110', '0110'], '\u0304': ['1110', '0000']}
EXTRA = {'%': ['11001', '11001', '00010', '00100', '01000', '10011', '10011'], '€': ['00111', '01000', '11110', '01000', '11110', '01000', '00111'], '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
         '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'], '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'], '*': ['000', '101', '010', '101', '000', '000', '000'], '·': ['0', '0', '0', '1', '0', '0', '0'],
         'Æ': ['0111111', '1001000', '1001000', '1111110', '1001000', '1001000', '1001111'], 'Œ': ['0111111', '1001000', '1001000', '1001110', '1001000', '1001000', '0111111'], 'Ø': ['01111', '10001', '10011', '10101', '11001', '10001', '11110'], 'º': ['010', '101', '010', '000', '111', '000', '000']}
CAMBIOS = str.maketrans({'“': '"', '”': '"', '«': '"', '»': '"', '‘': "'", '’': "'", '–': '-', '—': '-', '\u00a0': ' '})


@lru_cache(maxsize=512)
def _glifo(ch):
    """12 filas: 3 de tilde, 7 de letra y 2 de cola."""
    base = {**EXTENDED_GLYPHS, **EXTRA}; nada = lambda n, w: ['0' * w] * n
    if ch in base: g = base[ch]; return tuple(nada(3, len(g[0])) + list(g) + nada(2, len(g[0])))
    if ch in '¿¡': g = [r[::-1] for r in base['?' if ch == '¿' else '!'][::-1]]; return tuple(nada(4, len(g[0])) + g + nada(1, len(g[0])))
    d = unicodedata.normalize('NFD', ch)
    if len(d) != 2 or d[0] not in base: return None
    g = base[d[0]]; w = len(g[0])
    if d[1] == '\u0327': return tuple(nada(3, w) + list(g) + ['0' * (w // 2) + '1' + '0' * (w - w // 2 - 1), '0' * (w // 2 - 1) + '1' + '0' * (w - w // 2)])
    if d[1] not in MARCAS: return None
    return tuple([m.ljust(w, '0')[:w] if w >= 4 else m[1:1 + w] if w == 3 else m[1:3][:w] for m in MARCAS[d[1]]] + nada(1, w) + list(g) + nada(2, w))


@lru_cache(maxsize=512)
def _mapa(s):
    """Texto → máscara de 1 bit en píxeles lógicos y altura de la letra desde arriba."""
    s = unicodedata.normalize('NFC', s.replace('…', '...').replace('ß', 'SS')).translate(CAMBIOS).upper(); gs = [_glifo(c) for c in s]
    if s and all(gs):
        m = Image.new('L', (max(1, sum(len(g[0]) + 1 for g in gs) - 1), 12)); p = m.load(); x = 0
        for g in gs:
            for j, r in enumerate(g):
                for i, b in enumerate(r):
                    if b == '1': p[x + i, j] = 255
            x += len(g[0]) + 1
        return m, 3
    m, b = letras.mascara(s, 13, 'NotoSans.ttf'); m = m.point(lambda v: 255 if v >= 96 else 0); c = m.getbbox(); return m.crop((c[0], 0, c[2], m.height)), b - 9


def ancho(s, escala=1): return _mapa(s)[0].width * escala
def texto(im, xy, s, color=CREAM, escala=1, sombra=True, centro=False):
    """Escribe con (x, y) arriba a la izquierda de la letra (o centrado en x). Letra de 7 píxeles × escala."""
    m, arriba = _mapa(s)
    if escala > 1: m = m.resize((m.width * escala, m.height * escala), Image.Resampling.NEAREST)
    x, y = round(xy[0] - (m.width / 2 if centro else 0)), round(xy[1]) - arriba * escala
    if sombra: im.paste(INK, (x + escala, y + escala), m)
    im.paste(color, (x, y), m)


def suelo_y_pared(im, y, pared='#3b3550', luz='#494263', sombra='#322c45', suelo='#252338', raya='#383552'):
    """Decorado base: pared moteada y suelo de baldosas hasta la banda de subtítulos."""
    draw_speckled_wall(im, 0, 0, im.width, y, pared, luz, sombra); draw_stone_tiles(im, y, im.height, suelo, raya); ImageDraw.Draw(im).line((0, y, im.width, y), fill=INK)


def globo(im, x, y, s, color=CREAM):
    """Bocadillo centrado en x cuya punta queda en y."""
    w = ancho(s) + 8; d = ImageDraw.Draw(im); x0 = max(2, min(im.width - w - 3, round(x - w / 2))); d.rectangle((x0, y - 19, x0 + w, y - 5), fill=INK, outline=TEAL); d.polygon([(x - 2, y - 5), (x + 3, y - 5), (x, y)], fill=INK); texto(im, (x0 + 4, y - 14), s, color, sombra=False)


def acabar(im, t, f, tam, sub):
    if sub:
        d = ImageDraw.Draw(im); y = BANDA[f]; w = im.width - (24 if f == 'horizontal' else 58); ls = letras.partir(sub['texto'], lambda s: ancho(s) <= (im.width - 16 if len(s.split()) == 1 else w)); alto = 20 if f == 'horizontal' else 34
        d.rectangle((0, y, im.width, y + alto if f == 'vertical' else im.height), fill='#101827'); y0 = y + (7 if len(ls) == 1 else 2) + (4 if f == 'vertical' else 0)
        for i, l in enumerate(ls): texto(im, (im.width / 2, y0 + i * (9 if f == 'horizontal' else 12)), l, centro=True)
    if tam[0] % im.width: raise ValueError('B7 solo se amplía por un número entero')
    return upscale(im, tam[0] // im.width)
