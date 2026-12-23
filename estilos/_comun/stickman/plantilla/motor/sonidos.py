"""Efectos hechos por el motor (sin licencias): python sonidos.py CARPETA. Se usan por su nombre en EFECTOS, como los de la biblioteca."""
import sys, wave
from pathlib import Path
import numpy as np

SR = 48000; R = np.random.default_rng(2)
QUE = {'latigo': 'barrido de aire (cambio de plano, gesto rápido)', 'golpe': 'golpe grave de cine', 'temblor': 'golpe muy grave y largo (derrumbe, dios que llega)', 'subida': 'tensión que crece 1,2 s y corta: ponlo 1,2 s antes del golpe',
       'subida_larga': 'tensión que crece 3 s: ponlo 3 s antes del clímax', 'brillo': 'destellos mágicos', 'latido': 'un latido (repite cada 0,6 s)', 'rebobinado': 'cinta hacia atrás (Rebobina ya lo pone)', 'pluma': 'pop corto y suave',
       'golpe_suave': 'golpe pequeño (rótulo, detalle)', 'riser_grave': 'tensión grave que crece 2 s: ponlo 2 s antes de un giro', 'caida': 'silbido que baja 1,4 s (algo cae)', 'coro': 'acorde de voces, 3 s (algo divino o enorme)', 'campana': 'campana grave (destino, muerte)', 'cuerda': 'nota tensa y sostenida, 4 s (peligro que se acerca)',
       'aleteo': 'un golpe de ala', 'chispas': 'chispas cortas', 'cambio_oro': 'se vuelve oro', 'cambio_piedra': 'se vuelve piedra', 'cambio_hielo': 'se congela', 'cambio_sombra': 'se vuelve sombra', 'cambio_fuego': 'arde',
       'lapiz': 'trazo de lápiz, 0,7 s', 'lapiz_largo': 'trazo largo, 1,6 s', 'clic': 'clic de una pieza que encaja', 'engrane': 'tic metálico de un engranaje', 'papel': 'hoja que se mueve', 'sello': 'sello de goma sobre papel', 'motor': 'motor pequeño que se mueve, 1 s'}
# Ambientes: los pone el motor según el lugar y el cielo.
AMBIENTES = ('amb_mar', 'amb_viento', 'amb_cueva', 'amb_tormenta')
def T(d): return np.arange(int(d * SR)) / SR
def norm(x): return x / (np.abs(x).max() + 1e-9)
def banda(d, f0, f1, q=.5):
    """Ruido con un filtro que barre de f0 a f1."""
    x = R.standard_normal(int(d * SR)); n = 2048; out = np.zeros(len(x) + n); v = np.hanning(n); fr = np.fft.rfftfreq(n, 1 / SR) + 1
    for i in range(0, len(x) - n, n // 4): c = f0 * (f1 / f0) ** (i / len(x)); out[i:i + n] += np.fft.irfft(np.fft.rfft(x[i:i + n] * v) * np.exp(-(np.log(fr / c) / q) ** 2)) * v
    return norm(out[:len(x)])
def golpe(d, f): t = T(d); return norm(np.sin(2 * np.pi * (f * t + 38 * (1 - np.exp(-t * 14)) / 14)) * np.exp(-t * 5.6 / d) + .25 * R.standard_normal(len(t)) * np.exp(-t * 45))
def subida(d): t = T(d); k = t / d; return norm(np.sin(2 * np.pi * np.cumsum(120 * 6 ** k) / SR) * .4 * k ** 2 + banda(d, 400, 6000) * k ** 2.5)
def brillo(d=1.5, n=22):
    x = np.zeros(int(d * SR))
    for i in range(n): a = int(i * d * .6 / n * SR); t = np.arange(len(x) - a) / SR; x[a:] += np.sin(2 * np.pi * 1200 * 2 ** (R.choice([0, 2, 4, 7, 9, 12, 14, 16]) / 12) * t) * np.exp(-t * 7)
    return norm(x)
def latido(): t = T(.5); g = lambda a: np.where(t >= a, np.sin(2 * np.pi * 52 * (t - a)) * np.exp(-np.maximum(t - a, 0) * 22), 0); return norm(g(0) + .7 * g(.19))
def env(n, a, b): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, n / SR - t) / b)
def coro(d=3.2, notas=(110, 164.8, 220, 277.2, 329.6), a=.35):
    t = T(d); x = np.zeros(len(t))
    for f in notas:
        for k in range(5):
            y = 2 * np.pi * f * (1 + (k - 2) * .003) * t + 1.5 * np.sin(2 * np.pi * (4.6 + k * .3) * t + k)
            for h, g in ((1, 1), (2, .5), (3, .32), (4, .2), (5, .1)): x += g * np.sin(h * y + k * h) / (f / 110) ** .6
    return norm(x * env(len(t), a, 1.6))
def campana(): t = T(3.5); return norm(sum(g * np.sin(2 * np.pi * 98 * r * t) * np.exp(-t * c) for r, g, c in ((1, .8, .9), (2, 1, 1.2), (2.4, .7, 1.8), (3, .5, 2.2), (4.2, .4, 3.4), (5.4, .25, 5))))
def cuerda(): t = T(4); k = t / 4; return norm(sum(np.sin(h * 2 * np.pi * 146.8 * r * t + h) / h for r in (1, 1.0595, 2.003) for h in range(1, 9)) * (.35 + .65 * k) * (.7 + .3 * np.sin(2 * np.pi * (7 + 5 * k) * t)) * env(len(t), .5, .15))
def crujido(d, f0, f1, n):
    x = np.zeros(int(d * SR)); r = np.random.default_rng(n)
    for a in np.sort(r.uniform(0, d * .8, n)): i = int(a * SR); m = min(len(x) - i, int(.05 * SR)); q = np.arange(m) / SR; x[i:i + m] += r.uniform(.3, 1) * np.sin(2 * np.pi * r.uniform(f0, f1) * q) * np.exp(-q * 90) + .5 * r.standard_normal(m) * np.exp(-q * 160)
    return norm(x)
def lapiz(d): n = int(d * SR); t = np.arange(n) / SR; return norm(banda(d + .1, 3000, 4200, .5)[:n] * (.55 + .45 * np.sin(2 * np.pi * 7 * t + 2 * np.sin(5 * t))) * env(n, .03, .08))
def tono(fs, d, c): t = T(d); return norm(sum(np.sin(2 * np.pi * f * t) for f in fs) * np.exp(-t * c))
def suma(*xs): n = max(map(len, xs)); return norm(sum(np.pad(x, (0, n - len(x))) for x in xs))
def ambiente(d, f, q, olas, prof):
    """Ruido suave que sube y baja en «olas» ciclos completos; empieza y acaba igual para poder repetirse."""
    x = banda(d + 1, f, f, q); n = int(d * SR); u = np.linspace(0, 1, SR); x[:SR] = x[:SR] * np.sqrt(u) + x[n:n + SR] * np.sqrt(1 - u); t = np.arange(n) / n
    return norm(x[:n] * (1 - prof * (.5 + .5 * np.cos(2 * np.pi * olas * t + .8 * np.sin(4 * np.pi * t)))))
def nivel(n, x):
    """Los sonidos sostenidos se oyen mucho más fuertes que un golpe con el mismo pico: se bajan a un volumen parecido."""
    return min(1, .13 / np.sqrt(np.mean(x ** 2))) if n in ('caida', 'coro', 'cuerda', 'riser_grave', 'campana') else 1
def hacer(d):
    d.mkdir(parents=True, exist_ok=True); u = np.linspace(0, 1, int(.42 * SR)); v = np.linspace(0, 1, int(.6 * SR)); p = T(.12)
    oro = brillo(1.1, 16); extra = {'golpe_suave': golpe(.5, 75), 'riser_grave': norm(subida(2) * .4 + np.sin(2 * np.pi * np.cumsum(38 * 2.6 ** (T(2) / 2)) / SR) * (T(2) / 2) ** 2), 'caida': norm(np.sin(2 * np.pi * np.cumsum(1500 * .16 ** (T(1.4) / 1.4) * (1 + .02 * np.sin(2 * np.pi * 7 * T(1.4)))) / SR) * env(len(T(1.4)), .05, .3)),
        'coro': coro(), 'campana': campana(), 'cuerda': cuerda(), 'aleteo': banda(.26, 750, 170, .7) * np.sin(np.pi * np.linspace(0, 1, int(.26 * SR)) ** .7) ** 2, 'chispas': brillo(.7, 9) * .8,
        'cambio_oro': suma(oro, .5 * golpe(.6, 110)), 'cambio_piedra': suma(crujido(1.2, 90, 420, 46), .6 * golpe(1, 60)), 'cambio_hielo': suma(crujido(1.1, 1800, 5200, 40), .5 * brillo(1.1, 12)), 'cambio_sombra': suma(banda(1.4, 160, 900)[::-1], .5 * golpe(1.2, 44)), 'cambio_fuego': suma(banda(1.3, 260, 1500) * env(int(1.3 * SR), .12, .8), .5 * crujido(1.2, 300, 1500, 34)),
        'lapiz': lapiz(.7), 'lapiz_largo': lapiz(1.6), 'clic': suma(tono((2300, 3900), .05, 110), .35 * golpe(.09, 210)), 'engrane': tono((3100, 4700, 6200), .12, 60), 'papel': banda(.5, 1500, 4200, .8) * np.sin(np.pi * np.linspace(0, 1, int(.5 * SR)) ** .5) ** 2, 'sello': suma(golpe(.35, 90), .3 * banda(.12, 1800, 700)), 'motor': norm(sum(np.sin(2 * np.pi * h * np.cumsum(210 + 120 * np.sin(np.pi * T(1))) / SR) / h for h in (1, 2, 3, 5)) * env(SR, .06, .12)),
        'amb_mar': norm(ambiente(16, 520, 1.0, 3, .85) + .5 * ambiente(16, 1900, .7, 3, 1)), 'amb_viento': norm(ambiente(16, 330, .55, 2, .8) + .3 * ambiente(16, 900, .3, 3, 1)), 'amb_cueva': norm(ambiente(16, 95, .6, 2, .5) + .18 * ambiente(16, 420, .25, 3, 1)), 'amb_tormenta': norm(ambiente(16, 420, .8, 4, .7) + .5 * ambiente(16, 2600, .9, 1, .2))}
    for n, x in {**extra, 'latigo': banda(.42, 320, 3200) * np.sin(np.pi * u ** 1.6) ** 2, 'golpe': golpe(1.6, 52), 'temblor': golpe(2.8, 38), 'subida': subida(1.2), 'subida_larga': subida(3), 'brillo': brillo(), 'latido': latido(),
                 'rebobinado': banda(.6, 5000, 500) * np.abs(np.sin(v ** 1.5 * 60)), 'pluma': np.sin(2 * np.pi * (500 * p + 2200 * p ** 2)) * np.exp(-p * 38)}.items():
        with wave.open(str(d / f'{n}.wav'), 'wb') as h: h.setnchannels(1); h.setsampwidth(2); h.setframerate(SR); h.writeframes((norm(x) * 30000 * nivel(n, norm(x))).astype(np.int16).tobytes())
if __name__ == '__main__': hacer(Path(sys.argv[1]))
