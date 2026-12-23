"""Efectos de sonido y música de fondo sintetizados (sin bibliotecas de audio de terceros).

Escribe en public/audio/sfx/: pop.wav (aparece una etiqueta), ding.wav (tarjeta / rótulo), golpe.wav (sello), whoosh.wav (viaje de cámara), rayos.wav (corte a
rayos X) y musica.wav (pad en tono menor a 126 BPM con pulso suave, 60 s). Las referencias usan música de librería
de 122–134 BPM en menor y a bajo volumen, y muchos «pop»/«ding» cortos.
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
DIR = Path(__file__).resolve().parent.parent / "public" / "audio" / "sfx"


def guardar(nombre: str, x: np.ndarray, pico: float = 0.9) -> None:
    x = x / (np.max(np.abs(x)) + 1e-9) * pico
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    datos = (x * 32767).astype("<i2")
    with wave.open(str(DIR / nombre), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(datos.tobytes())


def t(seg: float) -> np.ndarray:
    return np.arange(int(SR * seg)) / SR


def pop() -> np.ndarray:
    tt = t(0.12)
    f = 900 * np.exp(-tt * 28) + 380  # caída rápida de tono
    fase = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(tt / 0.003, 1) * np.exp(-tt * 38)
    return np.sin(fase) * env


def ding() -> np.ndarray:
    tt = t(1.2)
    parciales = [(1568, 1.0, 5.5), (3136, 0.35, 8), (4704, 0.18, 11), (2352, 0.12, 7)]
    x = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) for f, a, d in parciales)
    return x * np.minimum(tt / 0.002, 1)


def rayos() -> np.ndarray:
    rng = np.random.default_rng(7)
    tt = t(0.6)
    ruido = rng.standard_normal(len(tt))
    # barrido de filtro paso banda casero (media móvil variable) + tono eléctrico
    suave = np.convolve(ruido, np.ones(24) / 24, mode="same")
    zumbido = np.sin(2 * np.pi * 110 * tt) * 0.4 + np.sin(2 * np.pi * 220 * tt + np.sin(2 * np.pi * 7 * tt)) * 0.25
    env = np.minimum(tt / 0.01, 1) * np.exp(-tt * 6)
    return (ruido - suave) * 0.5 * env + zumbido * env


def golpe() -> np.ndarray:
    """Golpe seco de sello: bombo corto + chasquido."""
    rng = np.random.default_rng(3)
    tt = t(0.35)
    f = 160 * np.exp(-tt * 18) + 48
    cuerpo = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 11)
    chasquido = rng.standard_normal(len(tt)) * np.exp(-tt * 70) * 0.5
    return (cuerpo + chasquido) * np.minimum(tt / 0.002, 1)


def whoosh() -> np.ndarray:
    """Barrido de aire para los viajes de cámara entre tomas."""
    rng = np.random.default_rng(11)
    tt = t(0.5)
    ruido = rng.standard_normal(len(tt))
    ancho = (6 + 40 * np.sin(np.pi * tt / 0.5)).astype(int)
    suave = np.array([ruido[max(0, i - w):i + 1].mean() for i, w in enumerate(ancho)])
    return suave * np.sin(np.pi * tt / 0.5) ** 2 * 3


def musica(seg: float = 60.0, bpm: float = 126.0) -> np.ndarray:
    tt = t(seg)
    beat = 60.0 / bpm
    # La menor: Am – F – C – G (un acorde cada 2 compases)
    acordes = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 196.0, 261.63), (196.0, 246.94, 293.66)]
    compas = beat * 4
    pad = np.zeros_like(tt)
    for i, inicio in enumerate(np.arange(0, seg, compas * 2)):
        notas = acordes[i % len(acordes)]
        m = (tt >= inicio) & (tt < inicio + compas * 2 + 0.5)
        lt = tt[m] - inicio
        env = np.minimum(lt / 0.6, 1) * np.minimum(np.maximum(compas * 2 + 0.5 - lt, 0) / 0.6, 1)
        for f in notas:
            pad[m] += env * (np.sin(2 * np.pi * f * lt) + 0.3 * np.sin(2 * np.pi * f * 2.003 * lt)) / 3
    # pulso: pluck en corcheas sobre la tónica de cada acorde
    pulso = np.zeros_like(tt)
    for k, inicio in enumerate(np.arange(0, seg, beat / 2)):
        notas = acordes[int(inicio // (compas * 2)) % len(acordes)]
        f = notas[0] * (2 if k % 4 == 2 else 1)
        n = int(SR * 0.25)
        a = int(inicio * SR)
        if a + n > len(tt):
            break
        lt = np.arange(n) / SR
        pulso[a:a + n] += np.sin(2 * np.pi * f * 2 * lt) * np.exp(-lt * 18) * (1.0 if k % 2 == 0 else 0.6)
    # bombo suave en cada pulso
    bombo = np.zeros_like(tt)
    for inicio in np.arange(0, seg, beat):
        n = int(SR * 0.2)
        a = int(inicio * SR)
        if a + n > len(tt):
            break
        lt = np.arange(n) / SR
        bombo[a:a + n] += np.sin(2 * np.pi * (50 + 60 * np.exp(-lt * 30)) * lt) * np.exp(-lt * 14)
    x = pad * 0.55 + pulso * 0.22 + bombo * 0.3
    final = np.minimum(np.maximum(seg - tt, 0) / 2.0, 1)
    return x * np.minimum(tt / 1.5, 1) * final


def main() -> None:
    DIR.mkdir(parents=True, exist_ok=True)
    guardar("pop.wav", pop(), 0.8)
    guardar("ding.wav", ding(), 0.6)
    guardar("rayos.wav", rayos(), 0.7)
    guardar("golpe.wav", golpe(), 0.85)
    guardar("whoosh.wav", whoosh(), 0.5)
    guardar("musica.wav", musica(), 0.5)
    print("sfx: pop, ding, rayos, musica")


if __name__ == "__main__":
    main()
