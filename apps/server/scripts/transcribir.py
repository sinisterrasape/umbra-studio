"""Transcribe un audio con faster-whisper (GPU si hay CUDA, si no CPU). Uso: python transcribir.py audio.wav salida.txt [modelo]"""
import sys

from faster_whisper import WhisperModel


def cargar(nombre):
    try:
        return WhisperModel(nombre, device="cuda", compute_type="float16")
    except Exception as e:  # sin CUDA o sin librerías cuDNN/cuBLAS
        print(f"GPU no disponible para Whisper ({e}); uso CPU", flush=True)
        return WhisperModel(nombre, device="cpu", compute_type="int8")


def ts(s):
    m, s = divmod(int(s), 60)
    return f"{m:02d}:{s:02d}"


def main():
    audio, salida = sys.argv[1], sys.argv[2]
    modelo = cargar(sys.argv[3] if len(sys.argv) > 3 else "small")
    segmentos, info = modelo.transcribe(audio, vad_filter=True)
    with open(salida, "w", encoding="utf-8") as f:
        f.write(f"# Transcripción (Whisper, idioma detectado: {info.language})\n\n")
        for s in segmentos:
            f.write(f"[{ts(s.start)}] {s.text.strip()}\n")
            print(f"[{ts(s.start)}] {s.text.strip()}", flush=True)


if __name__ == "__main__":
    main()
