"""Ejemplo del API (copia la forma, no la historia)."""
from kit import *
from tiempos import cargar

EFECTOS = {'horizontal': [], 'vertical': []}   # (segundo, id de recursos.md, volumen 0–1)


def sala(im, t, T, V):
    d = pincel(im); w, h = LIENZO['vertical' if V else 'horizontal']; piso = 900 if V else 560; x0 = 60 if V else 170
    draw_cam_hud(d, x0, piso - 420, w - 2 * x0, 480, 'CAM 01', f'03:00:{int(t) % 60:02d}'); draw_line(d, x0 + 30, piso, w - x0 - 30, piso, SLATE, 2)
    draw_night_window(d, x0 + 70, piso - 330); draw_wall_clock(d, w / 2, piso - 300)
    a = T[0]; u = seg(t, a.inicio, a.fin, 'inout'); x = lerp(x0 + 90, w / 2 - 20, u); anda = 1 if 0 < u < 1 else 0
    draw_b3_human(d, x, piso, 1.05, 1, walk_phase=u * 26, walk_amp=anda * min(1, 6 * u, 6 * (1 - u)), arm_raise=seg(t, a.fin, a.fin + .5))
    px = w - x0 - 170; draw_rrect(d, px, piso - 210, 96, 210, 4, fill=DARK_SLATE, outline=WHITE, width=3); draw_circle(d, px + 16, piso - 100, 5, fill=WHITE)


def dato(im, t, T, V):
    d = pincel(im); w, h = LIENZO['vertical' if V else 'horizontal']; b = T[1]; u = seg(t, b.inicio, b.inicio + .5); cy = h * .4
    texto(im, '7 DE CADA 10', w / 2, cy - 130, 58 if not V else 62, mezcla(BG, WHITE, u))
    for i in range(10):
        k = seg(t, b.inicio + .3 + i * .1, b.inicio + .6 + i * .1); x = w / 2 + (i - 4.5) * (62 if V else 84)
        if k: draw_b3_human(d, x, cy + 130, .62, view='front'); 
        if i >= 7 and k: draw_line(d, x - 26, cy + 140, x + 26, cy + 140, RED, 5 * k)


def dibujar(im, t, formato):
    T = cargar(formato); (dato if len(T) > 1 and t >= T[1].inicio - .15 else sala)(im, t, T, formato == 'vertical')
