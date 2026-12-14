"""Crea la carpeta de un vídeo nuevo de Animatomía a partir de la plantilla de la skill y revisa las herramientas.

Uso:
  python nuevo_video.py <carpeta_destino> [--sin-npm]

- Copia template/ a <carpeta_destino> (sin node_modules, out, renders ni recursos descargados).
- Ejecuta `npm ci` salvo con --sin-npm.
- Comprueba: node, npm, ffmpeg/ffprobe, python edge_tts + numpy y Blender (variable BLENDER, PATH o instalación
  por defecto). Blender es obligatorio para renderizar el 3D; sin él solo se puede preparar guion y voz.
"""
import importlib.util
import os
import shutil
import subprocess
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL / "template"
SIEMPRE = shutil.ignore_patterns("node_modules", "out", "renders", "temp", "recursos", "__pycache__", "*.glb", "*.gltf",
                                 "*.mp4", "*.wav", "guion_para_aprobar.md")


def ignorar(d: str, nombres: list[str]) -> list[str]:
    fuera = set(SIEMPRE(d, nombres))
    if Path(d) == TEMPLATE / "public":  # renders de Blender y clips reales de otro vídeo
        fuera |= {n for n in nombres if n in ("blender", "real")}
    if Path(d) == TEMPLATE / "public" / "audio":
        fuera |= {n for n in nombres if n == "voz"}
    return list(fuera)


def have(cmd: str) -> bool:
    return shutil.which(cmd) is not None


def blender() -> str | None:
    if os.environ.get("BLENDER") and Path(os.environ["BLENDER"]).exists():
        return os.environ["BLENDER"]
    if have("blender"):
        return shutil.which("blender")
    base = Path("C:/Program Files/Blender Foundation") if os.name == "nt" else Path("/Applications")
    if base.exists():
        for d in sorted(base.iterdir(), reverse=True):
            exe = d / ("blender.exe" if os.name == "nt" else "Contents/MacOS/Blender")
            if "blender" in d.name.lower() and exe.exists():
                return str(exe)
    return None


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    dst = Path(sys.argv[1]).resolve()
    if dst.exists() and any(dst.iterdir()):
        sys.exit(f"La carpeta {dst} ya existe y no está vacía: elige otra.")
    shutil.copytree(TEMPLATE, dst, dirs_exist_ok=True, ignore=ignorar)
    for sub in ("public/audio/voz", "public/blender", "public/modelos/temp", "public/real", "blender/temp", "out"):
        (dst / sub).mkdir(parents=True, exist_ok=True)
    print(f"Plantilla copiada en {dst}")

    problemas = []
    for c in ("node", "npm", "ffmpeg", "ffprobe"):
        if not have(c):
            problemas.append(f"falta '{c}' en el PATH")
    for mod, pkg in (("edge_tts", "edge-tts"), ("numpy", "numpy")):
        if importlib.util.find_spec(mod) is None:
            problemas.append(f"falta el paquete de Python '{pkg}' (pip install {pkg})")
    b = blender()
    if not b:
        problemas.append("no encuentro Blender (gratis en blender.org; o pon su ruta en la variable BLENDER)")
    else:
        print(f"Blender: {b}")

    if "--sin-npm" not in sys.argv:
        npm = shutil.which("npm") or "npm"
        r = subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=dst, shell=os.name == "nt")
        if r.returncode != 0 or not (dst / "node_modules" / "three").is_dir():
            # Sin dependencias el proyecto no puede generar voz, escena ni render: se detiene aquí
            # (antes solo avisaba y el fallo salía mucho después, en «Cannot find module 'three'»).
            print("ERROR: «npm ci» no instaló las dependencias del proyecto (código "
                  f"{r.returncode}). Revisa el mensaje de npm de arriba y repite la creación.", file=sys.stderr)
            sys.exit(1)

    if problemas:
        print("Avisos:\n- " + "\n- ".join(problemas))
    else:
        print("Herramientas OK")


if __name__ == "__main__":
    main()
