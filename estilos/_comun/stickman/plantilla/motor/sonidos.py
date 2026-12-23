"""Efectos hechos por el motor (sin licencias): python sonidos.py CARPETA. Se usan por su nombre en EFECTOS, como los de la biblioteca."""
import sys, wave
from pathlib import Path
import numpy as np

SR = 48000; R = np.random.default_rng(2)
QUE = {'latigo': 'barrido de aire (cambio de plano, gesto rápido)', 'golpe': 'golpe grave de cine', 'temblor': 'golpe muy grave y largo (derrumbe, dios que llega)', 'subida': 'tensión que crece 1,2 s y corta: ponlo 1,2 s antes del golpe',
       'subida_larga': 'tensión que crece 3 s: ponlo 3 s antes del clímax', 'brillo': 'destellos mágicos', 'latido': 'un latido (repite cada 0,6 s)', 'rebobinado': 'cinta hacia atrás (Rebobina ya lo pone)', 'pluma': 'pop corto y suave'}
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
def hacer(d):
    d.mkdir(parents=True, exist_ok=True); u = np.linspace(0, 1, int(.42 * SR)); v = np.linspace(0, 1, int(.6 * SR)); p = T(.12)
    for n, x in {'latigo': banda(.42, 320, 3200) * np.sin(np.pi * u ** 1.6) ** 2, 'golpe': golpe(1.6, 52), 'temblor': golpe(2.8, 38), 'subida': subida(1.2), 'subida_larga': subida(3), 'brillo': brillo(), 'latido': latido(),
                 'rebobinado': banda(.6, 5000, 500) * np.abs(np.sin(v ** 1.5 * 60)), 'pluma': np.sin(2 * np.pi * (500 * p + 2200 * p ** 2)) * np.exp(-p * 38)}.items():
        with wave.open(str(d / f'{n}.wav'), 'wb') as h: h.setnchannels(1); h.setsampwidth(2); h.setframerate(SR); h.writeframes((norm(x) * 30000).astype(np.int16).tobytes())
if __name__ == '__main__': hacer(Path(sys.argv[1]))
