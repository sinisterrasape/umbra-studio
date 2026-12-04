"""Verificación final de la entrega en una sola orden y con salida corta (v2.9).

  npm run verificar

Descomprime out/Entrega_Final.zip en un temporal y comprueba:
  - integridad del ZIP y número de archivos;
  - que cada pista de idioma dura lo mismo que su vídeo (tolerancia 1 fotograma);
  - volumen integrado de cada pista y del máster (−16 LUFS ± 1);
  - que en out/ solo quede Entrega_Final.zip.
Imprime solo los fallos y una línea de resumen. Código de salida 1 si algo falla.
"""
import re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZIP = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "out" / "Entrega_Final.zip"
TOL = 1 / 30 + 0.002
fails = []


def dur(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def lufs(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-vn", "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1]) if m else None


if not ZIP.exists():
    print("FALLO: no existe out/Entrega_Final.zip")
    sys.exit(1)

z = zipfile.ZipFile(ZIP)
bad = z.testzip()
n = len(z.infolist())
if bad:
    fails.append(f"ZIP corrupto: {bad}")

tmp = Path(tempfile.mkdtemp(prefix="verif_"))
try:
    z.extractall(tmp)
    z.close()
    master = next(tmp.glob("01_MASTER_VIDEO/video_master.mp4"), None)
    short = next(tmp.glob("03_SHORTS/short_01.mp4"), None)
    if not master or not short:
        fails.append("faltan video_master.mp4 o short_01.mp4")
    else:
        dm, ds = dur(master), dur(short)
        louds = {"máster": lufs(master), "short": lufs(short)}
        pistas = [(p, dm) for p in tmp.glob("02_IDIOMAS/*/audio_*.wav")] + \
                 [(p, ds) for p in tmp.glob("03_SHORTS/audios_shorts/*/*.wav")]
        for p, ref in pistas:
            d = dur(p)
            if abs(d - ref) > TOL:
                fails.append(f"duración {p.parent.name}/{p.name}: {d:.3f}s ≠ {ref:.3f}s")
            louds[f"{p.parent.name}/{p.name}"] = lufs(p)
        for k, v in louds.items():
            if v is None or abs(v + 16) > 1:
                fails.append(f"volumen {k}: {v} LUFS")
        for need in ["01_MASTER_VIDEO/subtitulos_master.srt", "RESUMEN.txt"]:
            if not (tmp / need).exists():
                fails.append(f"falta {need}")
        vals = [v for v in louds.values() if v is not None]
        resumen = (f"{n} archivos · máster {dm:.3f}s · short {ds:.3f}s · {len(pistas)} pistas · "
                   f"LUFS {min(vals):.1f} a {max(vals):.1f}")
finally:
    shutil.rmtree(tmp, ignore_errors=True)

sobra = [p.name for p in ZIP.parent.iterdir() if p.name != "Entrega_Final.zip"]
if sobra:
    fails.append("en out/ sobra: " + ", ".join(sobra))

for f in fails:
    print("FALLO:", f)
print(("OK · " if not fails else "REVISAR · ") + (resumen if "resumen" in dir() else f"{n} archivos"))
sys.exit(1 if fails else 0)
