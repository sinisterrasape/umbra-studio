"""B3 · Televisión antigua. Lienzo de 1280×720 (horizontal) o 720×1280 (vertical); el motor dibuja al doble y aplica el tubo CRT.

Con «from kit import *» tienes d = pincel(im) y las piezas de b3_crt_engine, todas en unidades del lienzo: draw_b3_human,
draw_round_limb, draw_rrect, draw_circle, draw_line, draw_night_window, draw_wall_clock, draw_cam_hud, seg, lerp, ease_in_out.
Para escribir usa texto() y no draw_text: texto() tiene todos los idiomas. Los subtítulos van en y≈646 (horizontal) o y≈1080 (vertical).
"""
import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import letras
import b3_crt_engine as E
from b3_crt_engine import (BG, WHITE, MID, SLATE, DARK_SLATE, DIM, RED, RED_DIM, clamp, lerp, ease_out_cubic, ease_in_out, seg, draw_line, draw_round_limb,
                           draw_rrect, draw_circle, draw_b3_human, draw_night_window, draw_wall_clock, draw_cam_hud)

SS = E.SS
MAX_SUB = {'horizontal': 44, 'vertical': 40}
LIENZO = {'horizontal': (1280, 720), 'vertical': (720, 1280)}
PESOS = {'extrabold': 'Poppins-ExtraBold.ttf', 'bold': 'Poppins-Bold.ttf', 'semibold': 'Poppins-SemiBold.ttf'}


def lienzo(f, tam): w, h = LIENZO[f]; return Image.new('RGB', (w * SS, h * SS), BG)
def pincel(im): return ImageDraw.Draw(im)
def texto(im, s, x, y, alto=27, color=WHITE, peso='extrabold', ancho=None):
    """Texto centrado en (x, y); encoge si pasa de «ancho»."""
    letras.pegar_texto(im, s, x * SS, (y + alto * .36) * SS, alto * SS, color, PESOS[peso], (ancho or im.width / SS * .94) * SS)
def mezcla(a, b, u): u = clamp(u); return tuple(round(lerp(x, y, u)) for x, y in zip(a, b))


_CRT = {}
def _tubo(tam):
    if tam not in _CRT:
        w, h = tam; k = min(w, h) / 720; m = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(m).rounded_rectangle((10 * k, 10 * k, 2 * w - 10 * k, 2 * h - 10 * k), radius=48 * k, fill=255)
        y, x = np.mgrid[0:h, 0:w]; paso = max(2, round(2 * k)); lin = np.where(y % paso < paso / 2, 1., .905); rx, ry = (x - w / 2) / (w / 2), (y - h / 2) / (h / 2)
        _CRT[tam] = (np.asarray(m.resize(tam, Image.Resampling.BILINEAR), dtype=np.float32) / 255 * lin * np.clip(1 - .18 * (rx * rx * .75 + ry * ry * .95), .72, 1))[:, :, None].astype(np.float32), k
    return _CRT[tam]


def _corre(c, px):
    """Desplaza un canal px píxeles (con decimales) en horizontal."""
    a = math.floor(px); u = px - a; r = np.roll(c, a, axis=1); return r if u < .01 else r * (1 - u) + np.roll(c, a + 1, axis=1) * u


def acabar(im, t, f, tam, sub):
    if sub:
        V = f == 'vertical'; alto = 27 if not V else 34; w, h = LIENZO[f]; m = w * (.86 if not V else .88); s = sub['texto'].upper()
        ls = letras.partir(s, lambda x: letras.mascara(x, alto, PESOS['extrabold'])[0].width <= m); y = (646 if not V else 1080) - (len(ls) - 1) * alto * .6
        for i, l in enumerate(ls): texto(im, l, w / 2, y + i * alto * 1.25, alto, ancho=m)
    im = im.resize(tam, Image.Resampling.BOX if tam[0] * 2 == im.width else Image.Resampling.LANCZOS); mask, k = _tubo(tam); a = np.asarray(im, dtype=np.float32)
    # Halo del fósforo a media resolución: mismo aspecto y mucho más rápido.
    peq = im.resize((tam[0] // 2, tam[1] // 2), Image.Resampling.BILINEAR)
    halo = lambda r: np.asarray(peq.filter(ImageFilter.GaussianBlur(r * k / 2)).resize(tam, Image.Resampling.BILINEAR), dtype=np.float32)
    out = np.stack([_corre(a[:, :, 0], 1.65 * k), _corre(a[:, :, 1], .2 * k), _corre(a[:, :, 2], -1.68 * k)], axis=2) + halo(3.6) * .24 + halo(12) * .085
    return Image.fromarray(np.clip(out * mask, 0, 255).astype(np.uint8))
