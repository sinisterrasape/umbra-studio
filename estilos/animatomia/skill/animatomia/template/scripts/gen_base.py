"""Base sin voz de los doblajes (música + efectos), idéntica a la del máster: out/bed.wav y out/bed_short.wav.

  python scripts/gen_base.py          (vídeo largo; lee public/audio/timeline.json)
  python scripts/gen_base.py short    (Short; lee public/audio/timeline_short.json)

Mezcla como Remotion (src/Prueba.tsx + src/sonidos.ts): cada efecto en su fotograma con su volumen, cortado al
acabar su plano, y la música desde el principio con su entrada y salida. Sin volver a renderizar el vídeo.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
SR = 48000
FFMPEG = "ffmpeg"


def leer(ruta: Path) -> np.ndarray:
    r = subprocess.run([FFMPEG, "-v", "error", "-i", str(ruta), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype="<f4").reshape(-1, 2)


def main() -> None:
    sufijo = "_short" if len(sys.argv) > 1 and sys.argv[1] == "short" else ""
    tl = json.loads((RAIZ / "public" / "audio" / f"timeline{sufijo}.json").read_text(encoding="utf-8"))
    fps, total = tl["fps"], tl["total"]
    n = round(total / fps * SR)
    mezcla = np.zeros((n, 2), np.float32)
    cache: dict[str, np.ndarray] = {}
    for s in tl["sonidos"]:
        x = cache.setdefault(s["archivo"], leer(RAIZ / "public" / s["archivo"]))
        a = round(s["en"] / fps * SR)
        b = min(n, round(s["hasta"] / fps * SR), a + len(x))
        if b > a:
            mezcla[a:b] += x[: b - a] * s["volumen"]
    m = tl["musica"]
    musica = leer(RAIZ / "public" / m["archivo"])[:n]
    f = np.arange(len(musica)) / SR * fps  # fotograma de cada muestra
    env = m["volumen"] * np.minimum(f / m["entrada"], 1) * np.clip((total - f) / m["salida"], None, 1)
    mezcla[: len(musica)] += musica * env[:, None].astype(np.float32)
    destino = RAIZ / "out" / f"bed{sufijo}.wav"
    destino.parent.mkdir(exist_ok=True)
    with wave.open(str(destino), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(mezcla, -1, 1) * 32767).astype("<i2").tobytes())
    print(f"{destino.name}: {n / SR:.2f} s · {len(tl['sonidos'])} efectos + música")


if __name__ == "__main__":
    main()
