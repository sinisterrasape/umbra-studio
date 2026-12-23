"""Ejemplo del API (copia la forma, no la historia). Empieza por lo más tenso, rebobina, cuenta y remata."""
from kit import *

HEROE = Figura('Heroe', pelo='#6b3a1f', tunica='#fff0d8', banda='#2f6fb0', capa='#2f5f9e', corona='laurel', peinado='corto')
ZEUS = Figura('Zeus', pelo='#e9e4ee', tunica='#ffe9c4', banda='#4a6796', barba=.26, capa='#33507f', corona='diadema', escala=1.22)
RAYO, CIELO_RAYO, COPA = objeto('rayo'), objeto('rayo_cielo'), objeto('copa')
GANCHO = min(1.6, T[0].fin * .6); CAE = T[2].inicio + .35
# Un plano nunca se queda fijo: cada línea larga se parte en trozos de 1,5–2,5 s.
MEDIO = (T[1].inicio + T[2].inicio) / 2


def susto(s, u):          # gancho: en mitad del peligro, sin explicar nada
    HEROE.pose(gesto('horror', s), giro=-90); toma('rostro', HEROE, u, s); return dict(lineas=.5, golpe=math.exp(-8 * s))
def corre(s, u):
    HEROE.pose(HEROE.camina(s, (-3, 0), (3, .5), 2.4, corre=True), boca=.9, susto=.6); toma('seguir', HEROE, u, s, lado=-1, tiembla=.03); return dict(lineas=.3)
def dios(s, u):           # el que manda, desde abajo
    ZEUS.pose(gesto('alza', s), giro=-90, habla=True); RAYO.en(ZEUS, 'D'); motas('sube', (0, 0, 0), s, 30, '#fff3b0'); toma('contra', ZEUS, u, s)
def ofrece(s, u):         # causa: la mano toca la copa de verdad
    ZEUS.pose(gesto('ofrece', s), x=.75, giro=180); COPA.pon(-.02, 0, 1.15); HEROE.pose(gesto('quieto'), x=-.62, giro=0, toca={'D': v3((-.4, -.3, .8), (-.06, -.03, 1.13), sal(s / .7))}, mira=ZEUS.cara(), boca=.5); toma('dos', HEROE, u, s, mira=ZEUS, lado=-1)
def castigo(s, u):        # consecuencia: destello, piedra que sube desde los pies y grúa que se aleja
    k = max(0, s - .35); HEROE.pose(entre(gesto('horror', s), gesto('arrodilla', s), suave(.3, .9, s)), giro=-60, fijo=k > 1.2); HEROE.onda.pon(k * 1.6, (0, 0, 0), 'piedra')
    if 0 < k < .22: CIELO_RAYO.pon(.5, .6, 0, giro=90)
    if k > 0: motas('salta', (0, 0, .5), k, 50, '#fff3b0')
    toma('grua', HEROE, u, s, tiembla=.10 * math.exp(-6 * k) if k > 0 else 0); return dict(cielo=('ocaso', 'tormenta', suave(0, .8, s)), destello=.8 * math.exp(-9 * k) if k > 0 else 0, golpe=math.exp(-7 * k) if k > 0 else 0)


PLANOS = [Plano(0, susto, 'terraza'), Rebobina(GANCHO, GANCHO, 0), Plano(GANCHO + .5, corre, 'terraza', entra='latigo'), Plano(T[1].inicio - .05, dios, 'olimpo', 'dia', entra='destello'),
          Plano(MEDIO, ofrece, 'olimpo', 'dia', entra='latigo'), Plano(T[2].inicio - .05, castigo, 'terraza')]
ROTULOS = [(GANCHO + .5, GANCHO + 1.1, 'Un día antes')]
FOTO = GANCHO + 1.2       # si hay sitio, se presenta al protagonista: imagen congelada y ficha
if T[1].inicio - FOTO > 1.3: PLANOS += [Congela(FOTO), Plano(FOTO + .9, corre, 'terraza')]; ROTULOS += [(FOTO + .05, FOTO + .85, 'Leandro|Copero de Zeus', 'ficha')]
EFECTOS = [(0, 'golpe', .5), (max(0, CAE - 1.2), 'subida', .3), (CAE, 'temblor', .6), (CAE + .1, 'brillo', .2), (CAE + .1, 'rubberduck-general-100-2-sfx100v2-stones-02', .5), (T[1].inicio, 'coro', .25)]
MUSICA = []               # vacío: suena la música de guion.json
