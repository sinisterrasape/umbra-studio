"""Texto en cualquier idioma de Umbra: elige una fuente que tenga todas las letras y une bien árabe e hindi."""
import json, math, sys
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SKILL = Path(json.loads((Path(__file__).resolve().parent / 'config.json').read_text(encoding='utf8'))['skill'])
sys.path.insert(0, str(SKILL / 'scripts'))
FUENTES = SKILL / 'assets/fonts'
RESPALDO = [(FUENTES / 'NotoSans.ttf', 0)] + [(Path(p), i) for p, i in (
    ('C:/Windows/Fonts/segoeuib.ttf', 0), ('C:/Windows/Fonts/Nirmala.ttc', 1), ('C:/Windows/Fonts/YuGothB.ttc', 0), ('C:/Windows/Fonts/msyhbd.ttc', 0),
    ('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 0), ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 0),
    ('/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf', 0), ('/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf', 0))]


def rtl(s): return any('\u0590' <= c <= '\u08ff' for c in s)
def compuesto(s): return any('\u0590' <= c <= '\u0dff' for c in s)


@lru_cache(maxsize=1024)
def fuente(letras, preferida=None):
    from b8_captions import font_missing_glyphs
    falta = ''
    for f, i in ([(FUENTES / preferida, 0)] if preferida else []) + RESPALDO:
        if not f.exists(): continue
        falta = font_missing_glyphs(str(f), letras, font_index=i)
        if not falta: return str(f), i
    raise ValueError(f'Ninguna fuente instalada tiene estas letras: {letras}')


def _contornos(texto, ruta, indice, px):
    """Texto unido con HarfBuzz → contornos en píxeles (y hacia abajo) y ancho."""
    import uharfbuzz as hb
    fn = hb.Font(_cara(ruta, indice)); esc = px / fn.face.upem
    # Tramos de números o latín dentro de un texto de derecha a izquierda conservan su orden.
    tramos = []
    for w in texto.split(' '):
        d = rtl(w)
        if tramos and tramos[-1][1] == d: tramos[-1][0] += ' ' + w
        else: tramos.append([w, d])
    x = 0; out = []; esp = fn.get_glyph_h_advance(fn.get_nominal_glyph(32) or 0)
    for w, _ in (tramos[::-1] if rtl(texto) else tramos):
        b = hb.Buffer(); b.add_str(w); b.guess_segment_properties(); hb.shape(fn, b)
        for g, p in zip(b.glyph_infos, b.glyph_positions):
            ox, oy = x + p.x_offset, p.y_offset; cur = []
            for op, a in _trazos(fn, g.codepoint):
                if op == 'M': cur = [a[0]]; out.append(cur)
                elif op == 'L': cur.append(a[0])
                elif op in 'QC':
                    k = [cur[-1], *a]; n = len(k) - 1
                    cur += [tuple(sum(math.comb(n, j) * (1 - u) ** (n - j) * u ** j * k[j][c] for j in range(n + 1)) for c in (0, 1)) for u in [i / 8 for i in range(1, 9)]]
            for i in range(len(out)):
                if not isinstance(out[i], _Hecho): out[i] = _Hecho(((vx + ox) * esc, -(vy + oy) * esc) for vx, vy in out[i])
            x += p.x_advance
        x += esp
    return out, (x - esp) * esc


class _Hecho(list): pass


@lru_cache(maxsize=16)
def _cara(ruta, i):
    import uharfbuzz as hb
    return hb.Face(hb.Blob.from_file_path(ruta), i)


def _trazos(fn, g):
    import uharfbuzz as hb
    r = []; d = hb.DrawFuncs()
    d.set_move_to_func(lambda x, y, u: r.append(('M', [(x, y)]))); d.set_line_to_func(lambda x, y, u: r.append(('L', [(x, y)])))
    d.set_quadratic_to_func(lambda a, b, x, y, u: r.append(('Q', [(a, b), (x, y)])))
    d.set_cubic_to_func(lambda a, b, c, e, x, y, u: r.append(('C', [(a, b), (c, e), (x, y)]))); d.set_close_path_func(lambda u: None)
    fn.draw_glyph(g, d, None); return r


@lru_cache(maxsize=256)
def mascara(texto, px, preferida=None):
    """(imagen L del texto, y de la línea base). Margen de px/4 alrededor."""
    ruta, i = fuente(''.join(sorted(set(texto))), preferida); m = max(2, round(px * .25))
    if not compuesto(texto):
        f = ImageFont.truetype(ruta, px, index=i); a, b = f.getmetrics()
        im = Image.new('L', (math.ceil(f.getlength(texto)) + 2 * m, a + b + 2 * m)); ImageDraw.Draw(im).text((m, m + a), texto, font=f, anchor='ls', fill=255)
        return im, m + a
    import numpy as np
    cs, ancho = _contornos(texto, ruta, i, px); s = 3; base = round(px * 1.15) + m; tam = (math.ceil(ancho) + 2 * m, base + round(px * .55) + m)
    suma = np.zeros((tam[1] * s, tam[0] * s), dtype=np.int16)
    for c in cs:
        if len(c) < 3: continue
        q = [((x + m) * s, (y + base) * s) for x, y in c]; area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))
        k = Image.new('L', (tam[0] * s, tam[1] * s)); ImageDraw.Draw(k).polygon(q, fill=1); suma += np.asarray(k, dtype=np.int16) * (1 if area > 0 else -1)
    return Image.fromarray(((suma != 0) * 255).astype(np.uint8)).resize(tam, Image.Resampling.BOX), base


def partir(texto, cabe):
    """Una línea si cabe(texto); si no, las dos más equilibradas."""
    if cabe(texto): return [texto]
    ps = texto.split(' ')
    if len(ps) == 1: ps = list(texto); un = ''
    else: un = ' '
    op = [(un.join(ps[:i]), un.join(ps[i:])) for i in range(1, len(ps))]
    return list(min(op, key=lambda x: abs(len(x[0]) - len(x[1])))) if op else [texto]


def pegar_texto(im, texto, cx, y_base, px, color, preferida=None, ancho_max=None):
    """Texto centrado en cx con la línea base en y_base (píxeles reales); encoge si no cabe en ancho_max."""
    m, b = mascara(texto, round(px), preferida)
    if ancho_max and m.width > ancho_max: m, b = mascara(texto, max(6, int(px * ancho_max / m.width)), preferida)
    im.paste(color, (round(cx - m.width / 2), round(y_base - b)), m)
