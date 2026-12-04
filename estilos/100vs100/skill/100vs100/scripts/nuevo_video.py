"""Crea un proyecto nuevo "100 X vs 100 Y" a partir de la plantilla de la skill y revisa las herramientas.

Uso:
  python nuevo_video.py <carpeta_destino> [--sin-npm]

- Copia template/ a <carpeta_destino> (la carpeta no debe existir o debe estar vacía).
- Ejecuta `npm ci` (Remotion, three.js, tsx…) salvo con --sin-npm.
- Comprueba: node, npm, python edge_tts + numpy, ffmpeg/ffprobe en el PATH y, opcional, piper-tts.
"""
import importlib.util
import shutil
import subprocess
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL / "template"
FFMPEG_HINT = Path.home() / "tools" / "ffmpeg-x" / "ffmpeg-9.1-essentials_build" / "bin"


def have(cmd: str) -> bool:
    return shutil.which(cmd) is not None


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    dst = Path(sys.argv[1]).resolve()
    if dst.exists() and any(dst.iterdir()):
        sys.exit(f"La carpeta {dst} ya existe y no está vacía: elige otra.")
    shutil.copytree(TEMPLATE, dst, dirs_exist_ok=True)
    print(f"Plantilla copiada en {dst}")

    problems = []
    for c in ("node", "npm", "ffmpeg", "ffprobe"):
        if not have(c):
            problems.append(f"falta '{c}' en el PATH" + (f" (¿añadir {FFMPEG_HINT}?)" if c.startswith("ff") and FFMPEG_HINT.exists() else ""))
    for mod, pkg in (("edge_tts", "edge-tts"), ("numpy", "numpy")):
        if importlib.util.find_spec(mod) is None:
            problems.append(f"falta el paquete de Python '{pkg}' (pip install {pkg})")
    if importlib.util.find_spec("piper") is None:
        print("Aviso: piper-tts no está instalado (solo hace falta como respaldo si edge-tts falla en algún idioma).")

    if "--sin-npm" not in sys.argv and have("npm"):
        print("Instalando dependencias (npm ci)…")
        r = subprocess.run("npm ci --no-audit --no-fund", cwd=dst, shell=True)
        if r.returncode != 0:
            problems.append("npm ci falló")

    if problems:
        print("\nPENDIENTE:\n- " + "\n- ".join(problems))
        sys.exit(1)
    print("\nListo. Siguiente paso: hacer la encuesta inicial y editar src/story/config.ts, cast.ts, sim.ts, guion.ts y short.ts.")


if __name__ == "__main__":
    main()
