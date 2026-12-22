"""Ejemplo del API (copia la forma, no la historia)."""
from kit import *
from tiempos import cargar

EFECTOS = {'horizontal': [], 'vertical': []}   # (segundo, id de recursos.md, volumen 0–1)


def cuarto(p, w, h):
    piso = h * .8; p.rect((0, 0, w, h), '#e3c990')
    for x in range(0, int(w) + 24, 24): p.rect((x, 0, x + 11, piso), '#dcc085', a=.6)
    p.rect((0, piso - 62, w, piso), '#b98b52'); p.line([(0, piso - 62), (w, piso - 62)], '#8d6638', 3); p.rect((0, piso, w, h), '#96663a')
    for y in range(int(piso) + 16, int(h), 22): p.line([(0, y), (w, y)], '#7e5330', 1.2)
    x = w * .78; y = piso - 250; p.rect((x - 62, y, x + 62, y + 130), '#17243a', '#8a5a3a', 8); p.ellipse((x + 16, y + 18, x + 34, y + 36), '#e9e6cf'); p.line([(x, y), (x, y + 130)], '#8a5a3a', 4); p.line([(x - 62, y + 65), (x + 62, y + 65)], '#8a5a3a', 4)


def dibujar(im, t, formato):
    T = cargar(formato); w, h = LIENZO[formato]; piso = h * .88; e = .95 if formato == 'horizontal' else 1.1; im = fondo('cuarto', im, cuarto); p = pincel(im); a = T[0]
    mx = w * .62; my = piso - 118 * e; x1 = mx - 62 * e   # la mesa y dónde se detiene
    p.ellipse((mx - 50, piso - 6, mx + 62, piso + 8), '#5c3b1f', a=.35); p.rect((mx - 40, my, mx + 52, my + 9), '#a8713f', '#5c3b1f', 1.5, 3)
    for q in (mx - 32, mx + 42): p.line([(q, my + 9), (q, piso)], '#7a4e2a', 6)
    toma = seg(t, a.fin + .1, a.fin + .6); sube = seg(t, a.fin + .75, a.fin + 1.4); taza = (mix(mx - 16, x1 + 44 * e, sube), mix(my - 13, my - 80 * e, sube)); s = andar(t, a.inicio, a.fin, w * .2, x1, piso, e)
    if toma: s = andar(t, a.inicio, a.fin, w * .2, x1, piso, e, mano=(mix(s['mano'][0], taza[0] - 9, toma), mix(s['mano'][1], taza[1], toma)), cabeza=8 * toma * (1 - sube))
    p.ellipse((s['cadera'][0] - 40 * e, piso - 5, s['cadera'][0] + 46 * e, piso + 7), '#5c3b1f', a=.3); actor(im, s, 'calido'); p = pincel(im)
    p.rect((taza[0] - 10, taza[1] - 12, taza[0] + 10, taza[1] + 13), '#c9584a', '#7e2f27', 1.2, 3)
    return camara(im, 1 + .22 * seg(t, a.fin, a.fin + 1.2), mx - 20, my - 60)


def seg(t, a, b): return ease((t - a) / (b - a))
