"""Ejemplo del API (copia la forma, no la historia). Usa «templo» / «templo-v» (fondos) y «zeus» (3 poses)."""
from kit import *
from tiempos import cargar

EFECTOS = {'horizontal': [], 'vertical': []}   # (segundo, id de recursos.md, volumen 0–1)


def dibujar(im, t, formato):
    T = cargar(formato); w, h = LIENZO[formato]; ancho = formato == 'horizontal'; sitio = 'templo' if ancho else 'templo-v'; piso = h * (.86 if ancho else .72)
    n, a, b = plano(t, [0, T[1].inicio - .1, T[2].inicio - .1], T.duracion)
    if n == 0:     # el lugar, y él al fondo: la cámara lo descubre
        cam = camara(t, [(a, w * .5, h * .4, 1.5), (b - .3, w * .5, h * .5, 1)]); fondo(im, sitio, cam); figura(im, 'zeus', w * .5, piso, h * .4, cam, pose=1, estira=respira(t)); particulas(im, t, 'polvo', 30)
    elif n == 1:   # decide: cambia de pose justo en la palabra
        k = T[1].inicio + .5; num, e = pose(t, [(0, 2), (k, 3)]); cam = temblor(camara(t, [(a, w * .5, h * .55, 1.15), (k, w * .5, h * .5, 1.3)]), t, k, .4, 8)
        fondo(im, sitio, cam); c = figura(im, 'zeus', w * .5, piso, h * .56, cam, pose=num, estira=e)
        if t >= k: rayo(im, (w * .72, -20), c.en(.12, .2), t, cam); tono(im, '#fff6d0', .55 * (1 - seg(t, k, k + .3)))
    else:          # consecuencia: se va convirtiendo en oro y la imagen se detiene
        cam = camara(t, [(a, w * .5, h * .5, 1.3), (a + 1, w * .5, h * .5, 1.05)]); fondo(im, sitio, cam, luz='#ffe2b8'); figura(im, 'zeus', w * .5, piso, h * .56, cam, pose=1, material='oro', cambio=seg(t, a + .2, a + 1.2)); luz(im, w * .5, h * .5, h * .5, '#ffcf70', .35, cam)
    return vineta(im, .45)
