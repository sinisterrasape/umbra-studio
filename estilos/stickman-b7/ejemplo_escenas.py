"""Ejemplo del API (copia la forma, no la historia). «lt» es el tiempo dentro de cada escena."""
from kit import *
from tiempos import cargar

EFECTOS = {'horizontal': [], 'vertical': []}   # (segundo, id de recursos.md, volumen 0–1)


def cuarto(im, t, T, V):
    suelo = 218 if V else 136; suelo_y_pared(im, suelo)
    draw_pixel_corkboard(im, 18, 60 if V else 26); draw_pixel_plant(im, 14 if V else im.width - 22, suelo)
    cama = 84 if V else 196; draw_pixel_bed(im, cama, suelo)
    ini, fin = T[0].inicio, T[0].fin; u = max(0, min(1, (t - ini) / max(.1, fin - ini))); x0, x1 = 24, cama - 14; x = x0 + (x1 - x0) * u
    draw_hero(im, x, suelo + 8, walk_t=t if 0 < u < 1 else None, look=1, expr='neutral' if u < 1 else 'sad', blink=t % 3 < .12)
    if u >= 1: globo(im, x, suelo - 38, 'Mañana')


def boton(im, t, T, V):
    draw_brick_wall(im, 0, 0, im.width, im.height); cx, cy = im.width // 2, 120 if V else 84; ini = T[1].inicio; pulsa = t > ini + 1
    draw_bevel_button(im, cx - 46, cy - 17, cx + 46, cy + 17, mode='coral' if pulsa else 'teal', pressed=pulsa); texto(im, (cx, cy - 3 + pulsa), '5 minutos', centro=True)
    u = max(0, min(1, (t - ini) / .9)); u = u * u * (3 - 2 * u); draw_pixel_cursor_sprite(im, cx + 80 - 62 * u, cy + 50 - 44 * u, clicking=ini + 1 < t < ini + 1.25)


def dibujar(im, t, formato):
    T = cargar(formato); (boton if len(T) > 1 and t >= T[1].inicio - .15 else cuarto)(im, t, T, formato == 'vertical')
