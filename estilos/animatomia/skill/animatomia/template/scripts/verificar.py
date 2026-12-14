"""Animatomía · verificación final de la entrega en una sola orden y con salida corta (de la skill 100vs100).

  npm run verificar

Descomprime out/Entrega_Final.zip en un temporal y comprueba:
  - integridad del ZIP y número de archivos;
  - que cada pista de idioma dura lo mismo que su vídeo (tolerancia 1 fotograma);
  - volumen integrado de cada pista igual al de su vídeo (± 1 LUFS);
  - que en out/ solo quede Entrega_Final.zip;
  - con umbra_opciones.json: que esté todo lo elegido (formatos, y por idioma audio, subtítulos y metadatos).
Imprime solo los fallos y una línea de resumen. Código de salida 1 si algo falla.
"""
import json, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import localizar as L  # noqa: E402  (idiomas, formatos y qué lleva cada uno)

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
    # lo que debe haber según lo elegido (sin umbra_opciones.json: todo, como siempre)
    need = ["RESUMEN.txt"]
    if L.H:
        need += ["01_MASTER_VIDEO/video_master.mp4", "01_MASTER_VIDEO/subtitulos_master.srt"]
    if L.V:
        need += ["03_SHORTS/short_01.mp4", f"03_SHORTS/subtitulos_short_{L.MAIN}.srt", "03_SHORTS/metadatos_shorts.txt"]
    for code in L.ORDER:
        folder = json.loads((L.LOC / f"{code}.json").read_text(encoding="utf-8"))["folder"]
        nd = L.needs(code)
        if L.H and nd["main_audio"]:
            need.append(f"02_IDIOMAS/{folder}/audio_{code}.wav")
        if L.V and nd["short_audio"]:
            need.append(f"03_SHORTS/audios_shorts/{folder}/audio_short_{code}.wav")
        if nd["subs"] and L.H:
            need.append(f"02_IDIOMAS/{folder}/subtitulos_{code}.srt")
        if nd["subs"] and L.V and code != L.MAIN:
            need.append(f"02_IDIOMAS/{folder}/subtitulos_short_{code}.srt")
        if nd["meta"] and L.H:
            need.append(f"02_IDIOMAS/{folder}/metadatos_{code}.txt")
    for x in need:
        if not (tmp / x).exists():
            fails.append(f"falta {x}")
    sobran = [p.relative_to(tmp).as_posix() for p in tmp.rglob("*.wav") if p.relative_to(tmp).as_posix() not in need]
    if sobran:
        fails.append("pistas que no se pidieron: " + ", ".join(sobran))
    dm = dur(master) if master else None
    ds = dur(short) if short else None
    louds = {}
    if master:
        louds["máster"] = lufs(master)
    if short:
        louds["short"] = lufs(short)
    pistas = ([(p, dm) for p in tmp.glob("02_IDIOMAS/*/audio_*.wav")] if dm else []) + \
             ([(p, ds) for p in tmp.glob("03_SHORTS/audios_shorts/*/*.wav")] if ds else [])
    for p, ref in pistas:
        d = dur(p)
        if abs(d - ref) > TOL:
            fails.append(f"duración {p.parent.name}/{p.name}: {d:.3f}s ≠ {ref:.3f}s")
        louds[f"{p.parent.name}/{p.name}"] = lufs(p)
    for k, v in louds.items():
        ref = louds.get("short") if "short" in k.lower() else louds.get("máster", louds.get("short"))
        if v is None or ref is None or abs(v - ref) > 1:
            fails.append(f"volumen {k}: {v} LUFS (su vídeo: {ref})")
    vals = [v for v in louds.values() if v is not None] or [0.0]
    resumen = (f"{n} archivos · " + (f"máster {dm:.3f}s · " if dm else "sin vídeo largo · ") + (f"short {ds:.3f}s · " if ds else "sin Short · ")
               + f"{len(pistas)} pistas · idiomas {', '.join(L.ORDER)} · LUFS {min(vals):.1f} a {max(vals):.1f}")
finally:
    shutil.rmtree(tmp, ignore_errors=True)

sobra = [p.name for p in ZIP.parent.iterdir() if p.name != "Entrega_Final.zip" and not re.match(r"escena(_short)?\.json$", p.name)]
if sobra:
    fails.append("en out/ sobra: " + ", ".join(sobra))

for f in fails:
    print("FALLO:", f)
print(("OK · " if not fails else "REVISAR · ") + (resumen if "resumen" in dir() else f"{n} archivos"))
sys.exit(1 if fails else 0)
