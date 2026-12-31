"""Genera la voz del narrador: una pista por línea del guion.

Uso:
  npx tsx scripts/export-guion.ts      (escribe public/audio/guion.json)
  python scripts/gen_voice.py          (necesita: pip install edge-tts; ffmpeg y ffprobe en el PATH)

Escribe public/audio/voz/voz_XXX.mp3 y public/audio/voz.json (duración de cada línea).
Cada línea se recorta: fuera el silencio del principio y del final, y las pausas
internas largas se acortan, para que la locución suene ágil.
Solo regenera las líneas cuyo texto, voz, velocidad o recorte cambiaron.
"""
import asyncio
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path

import edge_tts

import opciones  # noqa: E402  (scripts/opciones.py: lo que eligió el usuario en Umbra)

_MAIN = Path(__file__).resolve().parent.parent / "public" / "audio" / "main_language.json"
_cfg = json.loads(_MAIN.read_text(encoding="utf-8")) if _MAIN.exists() else {}
# reference voice: es-MX-JorgeNeural; for another main language use a similar male, warm, energetic voice
VOICE = _cfg.get("voice", "es-MX-JorgeNeural")
RATE = _cfg.get("rate", "+20%")
PITCH = "+2Hz"
# trim leading/trailing silence, shorten inner pauses longer than 0.22 s to 0.16 s, slight lift
TRIM = (
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
    "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,"
    "silenceremove=stop_periods=-1:stop_duration=0.22:stop_threshold=-42dB:stop_silence=0.16,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2"
)

import sys

ROOT = Path(__file__).resolve().parent.parent / "public" / "audio"
# "python scripts/gen_voice.py short" generates the voice of the vertical Short
SUFFIX = "_short" if len(sys.argv) > 1 and sys.argv[1] == "short" else ""
VOZ_DIR = ROOT / f"voz{SUFFIX}"
RAW_DIR = VOZ_DIR / "raw"


def duration(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(r.stdout.strip())


def trim(src: Path, dst: Path) -> None:
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", TRIM, "-ar", "44100", "-b:a", "160k", str(dst)],
        check=True,
    )


async def synth(text: str, dst: Path) -> None:
    if VOICE.startswith("clon-"):  # voz clonada del usuario: la fabrica Umbra
        sys.path.insert(0, os.environ["UMBRA_SCRIPTS"])
        import umbra_clon
        umbra_clon.decir(text, VOICE, RATE, dst)
        return
    await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(str(dst))


async def main() -> None:
    # Umbra: si el usuario no eligió este formato, no se genera su voz (timeline con duraciones 0)
    if not opciones.formato("vertical" if SUFFIX else "horizontal"):
        (ROOT / f"voz{SUFFIX}.json").write_text("[]", encoding="utf-8")
        print(f"voz{SUFFIX}: formato no elegido en umbra_opciones.json, se omite")
        return
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    lines = json.loads((ROOT / f"guion{SUFFIX}.json").read_text(encoding="utf-8"))
    old = {}
    if (ROOT / f"voz{SUFFIX}.json").exists():
        old = {v["file"]: v for v in json.loads((ROOT / f"voz{SUFFIX}.json").read_text(encoding="utf-8"))}
    meta = []
    made = 0
    for line in lines:
        name = f"voz_{line['id']:03d}.mp3"
        path = VOZ_DIR / name
        raw = RAW_DIR / name
        key = hashlib.sha1(f"{VOICE}|{RATE}|{PITCH}|{TRIM}|{line['text']}".encode()).hexdigest()[:12]
        prev = old.get(name)
        cached = RAW_DIR / f"tts_{key}.mp3"  # content-addressed cache: inserting a beat no longer re-voices the rest
        if not (prev and prev.get("key") == key and path.exists()) and cached.exists():
            trim(cached, path)
        elif not (prev and prev.get("key") == key and path.exists()):
            # edge-tts sometimes closes the connection mid-line (IncompleteAudio, 1006): retry with a pause
            for attempt in range(8):
                try:
                    await synth(line["text"], raw)
                    break
                except Exception as e:  # noqa: BLE001
                    if VOICE.startswith("clon-"):
                        raise
                    if attempt == 7:
                        raise SystemExit(f"ERROR: VOZ_NO_RESPONDE {VOICE}: 8 intentos con la frase {line['id']}. Último aviso del servicio: {e}")
                    print(f"  reintento {attempt + 1} ({name}): {type(e).__name__}")
                    await asyncio.sleep(2 + attempt * 2)
            trim(raw, path)
            shutil.copyfile(raw, cached)
            made += 1
        meta.append({"file": name, "duration": round(duration(path), 3), "key": key})
    (ROOT / f"voz{SUFFIX}.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
    total = sum(m["duration"] for m in meta)
    print(f"{len(meta)} líneas ({made} nuevas), voz total {total / 60:.1f} min")


if __name__ == "__main__":
    asyncio.run(main())
