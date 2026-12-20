"""Sintetiza la música y los efectos de todo el vídeo en una sola pista (public/audio/bed.wav).

Uso (después de gen_voice.py y build-timeline.ts):
  python scripts/gen_audio.py        (necesita numpy)

Lee public/audio/timeline.json: el ánimo de cada escena elige la música
(normal, tensa, tranquila, triunfal), la voz baja la música automáticamente,
y los efectos (pop, sello, truenos, whoosh, ding, panel) caen en sus fotogramas.
Todo el sonido es original, generado por código: no hay licencias que gestionar.
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import opciones  # noqa: E402

SR = 44100
ROOT = Path(__file__).resolve().parent.parent / "public" / "audio"
rng = np.random.default_rng(4417)

# Mix levels (linear)
MUSIC = 0.6
MUSIC_UNDER_VOICE = 0.33
SFX = 0.7
RAIN = 0.35
FIRE = 0.3
# foley beds (quiet: they sit under the voice)
SEA = 0.16
WORK = 0.22
CROWD = 0.14
NIGHT = 0.07
BIRDS = 0.1
STEPS = 0.06


def t_axis(sec: float) -> np.ndarray:
    return np.arange(int(sec * SR)) / SR


def band(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X = np.fft.rfft(x)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, n=len(x))


def noise(sec: float) -> np.ndarray:
    return rng.standard_normal(int(sec * SR))


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def smooth(x: np.ndarray, k: int) -> np.ndarray:
    """Moving average of width k (fast, via cumulative sum)."""
    c = np.cumsum(np.concatenate([np.zeros(1), np.pad(x, (k // 2, k - k // 2 - 1), mode="edge")]))
    return (c[k:] - c[:-k]) / k


def norm(x: np.ndarray) -> np.ndarray:
    m = np.max(np.abs(x)) or 1.0
    return x / m


# ---------------- instruments ----------------
def pluck(freq, dur, bright=1.0):
    t = t_axis(dur)
    env = np.exp(-t * 7) * np.minimum(1, t * 400)
    s = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * freq * t)) + 0.25 * bright * np.sin(4 * np.pi * freq * t)
    return s * env


def pad(freqs, dur):
    t = t_axis(dur)
    env = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4)
    s = sum(np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 1.003 * t) for f in freqs)
    return s * env / len(freqs)


def bass(freq, dur):
    t = t_axis(dur)
    env = np.exp(-t * 3) * np.minimum(1, t * 200)
    return (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)) * env


def kick():
    t = t_axis(0.25)
    f = 50 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)


def hat():
    t = t_axis(0.06)
    return band(noise(0.06), 7000, 16000) * np.exp(-t * 70)


def clap():
    t = t_axis(0.18)
    return band(noise(0.18), 900, 5000) * np.exp(-t * 25)


# progressions (MIDI chord tones, bass root)
PROG = {
    "normal": ([[65, 69, 72], [60, 64, 67], [62, 65, 69], [58, 62, 65]], [41, 36, 38, 34]),  # F C Dm Bb
    "triumph": ([[65, 69, 72], [58, 62, 65], [60, 64, 67], [65, 69, 72]], [41, 34, 36, 41]),  # F Bb C F
    "tense": ([[62, 65, 69], [58, 62, 65], [57, 61, 64], [62, 65, 69]], [38, 34, 33, 38]),  # Dm Bb A Dm
    "calm": ([[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]], [41, 38, 34, 36]),  # F Dm Bb C
}


def lead(freq, dur):
    t = t_axis(dur)
    env = np.minimum(1, t * 60) * np.exp(-t * 4)
    s = np.sign(np.sin(2 * np.pi * freq * t)) * 0.35 + np.sin(2 * np.pi * freq * t)
    return s * env * (1 + 0.05 * np.sin(2 * np.pi * 5.5 * t))


def shaker():
    t = t_axis(0.04)
    return band(noise(0.04), 5000, 14000) * np.exp(-t * 110)


HOOK = [0, 2, 4, 2, 5, 4, 2, 0]  # chord-tone steps of the little lead motif


def music(total: float, mood_at) -> np.ndarray:
    beat = 60 / 158
    bar = 4 * beat
    n = int(total * SR)
    out = np.zeros(n)

    def place(sig, at, gain=1.0):
        i = int(at * SR)
        if i >= n:
            return
        j = min(n, i + len(sig))
        out[i:j] += sig[: j - i] * gain

    arp = [0, 1, 2, 1, 0, 2, 1, 2]
    k = 0
    tb = 0.0
    while tb < total:
        mood = mood_at(tb + bar / 2)
        chords, roots = PROG[mood]
        ch, root = chords[k % 4], roots[k % 4]
        if mood == "calm":
            place(pad([midi(n_) for n_ in ch], bar), tb, 0.35)
            for e in (0, 2, 4, 6):
                place(pluck(midi(ch[arp[e]] + 12), beat * 1.6, 0.4), tb + e * beat / 2, 0.16)
            place(bass(midi(root), bar), tb, 0.3)
            place(kick(), tb, 0.3)
            for b in range(4):
                place(shaker(), tb + b * beat + beat / 2, 0.08)
        elif mood == "tense":
            # pulsing low 8ths, kick on 1, 3 and the "and" of 4, dark pad
            for e, idx in enumerate(arp):
                place(pluck(midi(ch[idx] + 12), beat * 0.7), tb + e * beat / 2, 0.13)
                place(bass(midi(root), beat * 0.45), tb + e * beat / 2, 0.32)
            place(pad([midi(n_ - 12) for n_ in ch], bar), tb, 0.25)
            for at, g in ((0, 0.6), (2 * beat, 0.5), (3.5 * beat, 0.35)):
                place(kick(), tb + at, g)
            for s16 in range(8):
                place(hat(), tb + s16 * beat / 2, 0.1)
        else:
            # driving: four-on-the-floor, offbeat bass, 16th hats, claps, lead hook
            gain = 0.2
            for e, idx in enumerate(arp):
                note = ch[idx] + (24 if mood == "triumph" and e % 2 else 12)
                place(pluck(midi(note), beat * 0.9), tb + e * beat / 2, gain)
            for b in range(4):
                place(kick(), tb + b * beat, 0.6 if b % 2 == 0 else 0.5)
                place(bass(midi(root), beat * 0.45), tb + b * beat + beat / 2, 0.45)
                place(bass(midi(root + 12), beat * 0.3), tb + b * beat + 3 * beat / 4, 0.18)
                for q in range(4):
                    place(hat() if q == 2 else shaker(), tb + b * beat + q * beat / 4, 0.16 if q == 2 else 0.07)
                if b in (1, 3):
                    place(clap(), tb + b * beat, 0.26 if mood == "triumph" else 0.22)
            if k % 2 == 0:
                tones = ch + [n_ + 12 for n_ in ch]
                for i, step in enumerate(HOOK):
                    place(lead(midi(tones[step] + 12), beat * 0.45), tb + i * beat / 2, 0.07 if mood == "normal" else 0.1)
        tb += bar
        k += 1
    return out


# ---------------- effects ----------------
def pop():
    t = t_axis(0.12)
    f = 300 + 700 * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)


def ding():
    t = t_axis(0.9)
    s = np.sin(2 * np.pi * 1318.5 * t) + 0.6 * np.sin(2 * np.pi * 1975.5 * t) + 0.2 * np.sin(2 * np.pi * 2637 * t)
    return s * np.exp(-t * 6) * np.minimum(1, t * 800)


def whoosh(dur=0.5):
    t = t_axis(dur)
    return band(noise(dur), 400, 6000) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2


def panel():
    s = whoosh(0.35)
    t = t_axis(0.35)
    click = np.sin(2 * np.pi * 1800 * t) * np.exp(-np.maximum(0, t - 0.28) * 200) * (t > 0.28)
    return s + 0.3 * click


def thunder():
    dur = 3.2
    t = t_axis(dur)
    crack = band(noise(dur), 1500, 9000) * np.exp(-t * 18)
    rumble = band(noise(dur), 30, 220) * (np.exp(-t * 1.1) * np.minimum(1, t * 6))
    return 0.5 * crack + 1.6 * rumble


def stamp():
    t = t_axis(0.5)
    thump = np.sin(2 * np.pi * (55 + 60 * np.exp(-t * 25)) * t) * np.exp(-t * 9)
    return thump + 0.6 * band(noise(0.5), 200, 3000) * np.exp(-t * 35)


def rain_loop(sec):
    x = band(noise(sec), 1200, 11000) * 0.6 + band(noise(sec), 200, 1200) * 0.4
    return norm(x)


def fire_loop(sec):
    base = band(noise(sec), 80, 900) * 0.5
    crackle = np.zeros(int(sec * SR))
    for _ in range(int(sec * 14)):
        i = rng.integers(0, len(crackle) - 600)
        crackle[i:i + 600] += rng.standard_normal(600) * np.exp(-np.arange(600) / 60)
    return norm(base + band(crackle, 1500, 8000))


def tick():
    t = t_axis(0.08)
    return (np.sin(2 * np.pi * 2400 * t) + 0.5 * np.sin(2 * np.pi * 3600 * t)) * np.exp(-t * 60)


# ---------------- foley loops ----------------
def sea_loop(sec):
    t = t_axis(sec)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * t) * np.sin(2 * np.pi * 0.047 * t + 1)
    return norm(band(noise(sec), 80, 900) * swell + 0.25 * band(noise(sec), 2000, 7000) * swell ** 3)


def knock(f=520):
    t = t_axis(0.18)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 35) + 0.6 * band(noise(0.18), 1500, 6000) * np.exp(-t * 90))


def work_loop(sec):
    n = int(sec * SR)
    t = t_axis(sec)
    saw = band(noise(sec), 1500, 5000) * np.abs(np.sin(np.pi * 2.2 * t)) ** 2 * (np.sin(2 * np.pi * 0.08 * t) > -0.2)
    out = 0.6 * saw
    at = 0.3
    while at < sec - 0.3:
        s = knock(440 + rng.random() * 240)
        i = int(at * SR)
        out[i:i + len(s)] += s[: n - i] * (0.6 + 0.4 * rng.random())
        at += 0.5 + rng.random() * 0.7
    return norm(out)


def crowd_loop(sec):
    t = t_axis(sec)
    out = np.zeros(len(t))
    for _ in range(6):
        am = smooth(rng.standard_normal(len(t)), int(0.25 * SR))
        am = np.clip(am / (np.std(am) + 1e-9), 0, None)
        lo = 250 + rng.random() * 400
        out += band(noise(sec), lo, lo * 3) * am
    return norm(out)


def night_loop(sec):
    n = int(sec * SR)
    out = np.zeros(n)
    at = 0.2
    while at < sec - 0.5:
        f = 4300 + rng.random() * 600
        for k in range(3):
            t = t_axis(0.03)
            s = np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / 0.03)
            i = int((at + k * 0.05) * SR)
            out[i:i + len(s)] += s
        at += 0.7 + rng.random() * 0.6
    return norm(out)


def gull():
    dur = 0.32
    t = t_axis(dur)
    f = 1750 - 650 * (t / dur) + 40 * np.sin(2 * np.pi * 28 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * np.sin(np.pi * t / dur) ** 1.5


def birds_loop(sec):
    n = int(sec * SR)
    out = np.zeros(n)
    at = 1.0
    while at < sec - 1.5:
        for k in range(int(1 + rng.random() * 3)):
            s = gull()
            i = int((at + k * 0.38) * SR)
            out[i:i + len(s)] += s * (0.7 + 0.3 * rng.random())
        at += 3 + rng.random() * 4
    return norm(out)


def steps_loop(sec):
    n = int(sec * SR)
    out = np.zeros(n)
    at = 0.5
    while at < sec - 2:
        for k in range(4):
            t = t_axis(0.1)
            s = band(noise(0.1), 100, 1500) * np.exp(-t * 45)
            i = int((at + k * 0.42) * SR)
            out[i:i + len(s)] += s
        at += 2.5 + rng.random() * 2
    return norm(out)


SFX_FN = {"pop": (pop, 0.5), "ding": (ding, 0.45), "whoosh": (whoosh, 0.4), "panel": (panel, 0.4), "thunder": (thunder, 0.5), "stamp": (stamp, 0.6), "tick": (tick, 0.25)}


def main():
    # "python scripts/gen_audio.py short" builds the bed of the vertical Short
    suffix = "_short" if len(sys.argv) > 1 and sys.argv[1] == "short" else ""
    if not opciones.formato("vertical" if suffix else "horizontal"):
        print(f"bed{suffix}: formato no elegido en umbra_opciones.json, se omite")
        return
    tl = json.loads((ROOT / f"timeline{suffix}.json").read_text(encoding="utf-8"))
    fps = tl["fps"]
    total = tl["total"] / fps + 0.5
    n = int(total * SR)
    beats = tl["beats"]
    starts = np.array([b["start"] / fps for b in beats])

    def mood_at(sec):
        i = max(0, int(np.searchsorted(starts, sec, side="right")) - 1)
        return beats[i]["mood"]

    # music with ducking under the voice
    m = norm(music(total, mood_at))
    duck = np.full(n, MUSIC)
    for b in beats:
        a = int((b["voiceStart"] / fps - 0.1) * SR)
        z = int(((b["voiceStart"] + b["voiceFrames"]) / fps + 0.15) * SR)
        duck[max(0, a):min(n, z)] = MUSIC_UNDER_VOICE
    k = int(0.12 * SR)  # smooth the ducking envelope
    duck = smooth(duck, k)
    fade = np.minimum(1, np.arange(n) / (0.5 * SR)) * np.minimum(1, (n - np.arange(n)) / (2.0 * SR))
    mix = m * duck * fade

    # ambience: rain on storm beats, crackle on campfire beats
    layers = (
        ("storm", rain_loop(12), RAIN),
        ("fire", fire_loop(12), FIRE),
        ("sea", sea_loop(20), SEA),
        ("work", work_loop(14), WORK),
        ("crowd", crowd_loop(12), CROWD),
        ("night", night_loop(10), NIGHT),
        ("birds", birds_loop(24), BIRDS),
        ("steps", steps_loop(14), STEPS),
    )
    for key, loop, lvl in layers:
        env = np.zeros(n)
        for b in beats:
            if b.get(key):
                env[int(b["start"] / fps * SR):int(b["end"] / fps * SR)] = lvl
        kk = int(0.6 * SR)
        env = smooth(env, kk)
        reps = int(np.ceil(n / len(loop)))
        mix += np.tile(loop, reps)[:n] * env

    # one-shot effects
    for c in tl["cues"]:
        fn, g = SFX_FN[c["type"]] if c["type"] in SFX_FN else (pop, 0.3)
        s = fn()
        i = int(c["frame"] / fps * SR)
        j = min(n, i + len(s))
        if i < n:
            mix[i:j] += s[: j - i] * g * SFX

    peak = np.max(np.abs(mix))
    mix = mix / peak * 0.45  # leave headroom for the voice on top
    data = (np.clip(np.stack([mix, mix], 1), -1, 1) * 32767).astype("<i2")
    with wave.open(str(ROOT / f"bed{suffix}.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f"bed{suffix}.wav {total / 60:.2f} min, {len(tl['cues'])} efectos")


if __name__ == "__main__":
    main()
