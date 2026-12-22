"""Ejemplo del API (copia la forma, no el dibujo). Se construye una pizarra por formato, atada a la voz."""
from functools import lru_cache
from kit import *
from tiempos import cargar

EFECTOS = {'horizontal': [], 'vertical': []}   # (segundo, id de recursos.md, volumen 0–1)


@lru_cache(maxsize=2)
def pizarra(f):
    T = cargar(f); P = Pizarra(f); cx = P.w / 2; V = f == 'vertical'
    P.escena(0)
    a = T[0]; x, y = (P.w * .3, 330 if V else 190); m = a.inicio + (a.fin - a.inicio) * .6
    P.trazo('ella', persona(x, y, 'feliz', mano_d=(x + 85, y + 110), pelo='coleta'), a.inicio, m)
    P.trazo('ficha', circulo(x + 125, y + 105, 34), m + .05, a.fin - .3); P.texto('ficha', '10 €', x + 125, y + 95, 20, a.fin - .28, a.fin)
    b = T[1]; bx, by = (P.w * .72, 900 if V else 430)
    P.trazo('bote', caja(bx - 80, by - 70, 160, 150, 'contour'), b.inicio, b.inicio + .9)
    P.arrastrar('ficha', (bx - x - 125, by - y - 95), b.inicio + 1, max(b.fin, b.inicio + 2.4))
    if len(T) > 2:
        c = T[2]; P.escena(c.inicio - .1); P.texto('fin', '¡Así de fácil!', cx, P.h * .35, 54, c.inicio, c.inicio + 1, ROJO)
        P.trazo('raya', linea((cx - 190, P.h * .35 + 84), (cx + 190, P.h * .35 + 80)), c.inicio + 1.05, c.inicio + 1.4, ROJO)
    return P


def dibujar(im, t, formato): pizarra(formato).pintar(im, t)
