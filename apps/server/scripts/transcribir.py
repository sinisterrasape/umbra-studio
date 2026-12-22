"""Transcribe un WAV mono de 16 kHz con faster-whisper (GPU si funciona, si no CPU). Uso: python transcribir.py audio.wav salida.txt [modelo]"""
import sys
import wave

import numpy as np
from faster_whisper import WhisperModel


def leer(ruta):
    """Se lee aquí y no con PyAV: sus versiones nuevas rompen faster-whisper («metadata_errors»)."""
    with wave.open(ruta, "rb") as w:
        if (w.getnchannels(), w.getsampwidth(), w.getframerate()) != (1, 2, 16000):
            sys.exit("ERROR: se esperaba un WAV mono de 16 bits y 16 kHz")
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def ts(s):
    m, s = divmod(int(s), 60)
    return f"{m:02d}:{s:02d}"


def transcribir(nombre, audio, salida, **donde):
    segmentos, info = WhisperModel(nombre, **donde).transcribe(audio, vad_filter=True)
    with open(salida, "w", encoding="utf-8") as f:
        f.write(f"# Transcripción (Whisper, idioma detectado: {info.language})\n\n")
        for s in segmentos:
            f.write(f"[{ts(s.start)}] {s.text.strip()}\n")
            print(f"[{ts(s.start)}] {s.text.strip()}", flush=True)


def main():
    audio, salida = leer(sys.argv[1]), sys.argv[2]
    nombre = sys.argv[3] if len(sys.argv) > 3 else "small"
    try:  # si faltan las librerías de CUDA, el fallo puede llegar al cargar el modelo o al empezar a transcribir
        transcribir(nombre, audio, salida, device="cuda", compute_type="float16")
    except Exception as e:
        print(f"GPU no disponible para Whisper ({e}); uso CPU", flush=True)
        transcribir(nombre, audio, salida, device="cpu", compute_type="int8")


if __name__ == "__main__":
    main()
