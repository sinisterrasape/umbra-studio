"""Voz del narrador: edge-tts (por defecto es-MX-JorgeNeural a +20 %, la de 100vs100; gratis) o Piper (ANIMA_MOTOR=piper). Una pista por beat.

Lee public/audio/guion.json (vídeo largo) y guion_short.json (Short). Umbra Studio: la voz y la velocidad que eligió
el usuario (umbra_opciones.json) mandan sobre las de por defecto.

Uso (desde la carpeta del vídeo):
  npm run voz            (exporta public/audio/guion.json y ejecuta este script)
  python scripts/gen_voz.py --sin-voz   (sin Piper: escribe solo duraciones estimadas, 2,6 palabras/s)

Voz: es_ES-davefx-medium (masculina). Se busca en PIPER_VOICES o en ~/tools/piper-voices; si no está, se descarga
con `python -m piper.download_voices`. Escribe public/audio/voz/<id>.wav (recortada y comprimida) y
public/audio/voz.json ({id: {archivo, duracion}}). Solo regenera lo que cambió (clave = texto + voz + velocidad).
"""
import hashlib
import json
import os
import subprocess
import sys
import wave
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
AUDIO = RAIZ / "public" / "audio"
VOZ_DIR = AUDIO / "voz"
MOTOR = os.environ.get("ANIMA_MOTOR", "edge")
_UMBRA = RAIZ / "umbra_opciones.json"
_OPC = json.loads(_UMBRA.read_text(encoding="utf-8")) if _UMBRA.exists() else {}
VOZ = os.environ.get("ANIMA_VOZ", _OPC.get("voz") or ("es-MX-JorgeNeural" if MOTOR == "edge" else "es_ES-davefx-medium"))
# edge-tts: velocidad relativa (Álvaro a -4% iba a 2,9 palabras/s; -14% ≈ 2,5, como el canal)
RATE = os.environ.get("ANIMA_RATE", _OPC.get("velocidad") or "+20%")  # Jorge a +20 %, como 100vs100
# si existe public/audio/tramos_fijos.json, cada frase se ajusta (rate entre +5 % y +45 %) para llenar su plano
RATE_MIN, RATE_MAX = 5, 45
HOLGURA = (0.6, 0.1)  # la voz dura entre fotogramas/30 − 0,6 s y fotogramas/30 − 0,1 s
# las referencias van a ≈2,6 palabras/s; con davefx, 1,3 da ≈2,7 de media (0,92 daba 3,6: demasiado rápido)
VELOCIDAD = float(os.environ.get("ANIMA_LENGTH_SCALE", "1.3"))
PALABRAS_SEG = 2.5
FFMPEG = os.environ.get("REA_FFMPEG", "ffmpeg")
FFPROBE = os.environ.get("REA_FFPROBE", "ffprobe")
RECORTE = (
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
    # narración continua: las pausas internas de más de 0,15 s se acortan a 0,15 s
    "silenceremove=stop_periods=-1:stop_duration=0.15:stop_threshold=-42dB:stop_silence=0.15,"
    "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,"
    "equalizer=f=120:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1.2:g=2"
)


def duracion(ruta: Path) -> float:
    r = subprocess.run(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(ruta)],
        capture_output=True, text=True, check=True,
    )
    return float(r.stdout.strip())


def buscar_modelo() -> Path:
    candidatas = [os.environ.get("PIPER_VOICES"), str(Path.home() / "tools" / "piper-voices"), str(RAIZ / ".voces")]
    for c in candidatas:
        if c and (Path(c) / f"{VOZ}.onnx").exists():
            return Path(c) / f"{VOZ}.onnx"
    destino = Path(candidatas[0] or candidatas[1])
    destino.mkdir(parents=True, exist_ok=True)
    print(f"Descargando la voz {VOZ} en {destino}…")
    subprocess.run([sys.executable, "-m", "piper.download_voices", VOZ, "--data-dir", str(destino)], check=True)
    return destino / f"{VOZ}.onnx"


def sintetizar_edge(l: dict, rate: str) -> Path:
    crudo = VOZ_DIR / f"{l['id']}.raw.mp3"
    if VOZ.startswith("clon-"):  # voz clonada del usuario: la fabrica Umbra
        sys.path.insert(0, os.environ["UMBRA_SCRIPTS"])
        import umbra_clon
        umbra_clon.decir(l["texto"], VOZ, rate, crudo)
        return crudo
    for intento in range(4):  # edge-tts a veces responde «No audio received»
        r = subprocess.run(
            [sys.executable, "-m", "edge_tts", "--voice", VOZ, f"--rate={rate}", "--text", l["texto"], "--write-media", str(crudo)],
            capture_output=True, text=True,
        )
        if r.returncode == 0 and crudo.exists() and crudo.stat().st_size > 1000:
            return crudo
        print(f"  reintento {intento + 1} de {l['id']}: {r.stderr.strip()[-200:]}")
    raise SystemExit(f"edge-tts falló en {l['id']}")


def recortar(crudo: Path, destino: Path) -> float:
    subprocess.run(
        [FFMPEG, "-v", "error", "-y", "-i", str(crudo), "-af", RECORTE, "-ar", "48000", "-ac", "1", str(destino)],
        check=True,
    )
    crudo.unlink()
    return duracion(destino)


def ajustar(l: dict, destino: Path, plano: float) -> str:
    """Busca el rate que hace que la frase llene su plano (entre plano − 0,6 s y plano − 0,1 s)."""
    lo, hi = plano - HOLGURA[0], plano - HOLGURA[1]
    objetivo = (lo + hi) / 2
    pct = int(RATE.rstrip("%"))
    for _ in range(4):
        d = recortar(sintetizar_edge(l, f"{pct:+d}%"), destino)
        if lo <= d <= hi:
            break
        # la duración es ≈ inversamente proporcional a (1 + rate)
        nuevo = round((1 + pct / 100) * d / objetivo * 100 - 100)
        nuevo = max(RATE_MIN, min(RATE_MAX, nuevo))
        if nuevo == pct:
            break
        pct = nuevo
    if d > hi:
        print(f"  AVISO {l['id']}: con {pct:+d}% dura {d:.2f} s y el plano {plano:.2f} s")
    elif d < lo:
        print(f"  aviso {l['id']}: con {pct:+d}% dura {d:.2f} s, sobra aire ({plano - d:.2f} s)")
    return f"{pct:+d}%"


def main() -> None:
    lineas = json.loads((AUDIO / "guion.json").read_text(encoding="utf-8"))
    if (AUDIO / "guion_short.json").exists():
        lineas += json.loads((AUDIO / "guion_short.json").read_text(encoding="utf-8"))
    indice_ruta = AUDIO / "voz.json"
    indice = json.loads(indice_ruta.read_text(encoding="utf-8")) if indice_ruta.exists() else {}
    VOZ_DIR.mkdir(parents=True, exist_ok=True)
    fijos_ruta = AUDIO / "tramos_fijos.json"
    fijos = json.loads(fijos_ruta.read_text(encoding="utf-8")) if fijos_ruta.exists() else {}

    if "--sin-voz" in sys.argv:
        nuevo = {}
        for l in lineas:
            n = len(l["texto"].split())
            nuevo[l["id"]] = {"archivo": None, "duracion": round(n / PALABRAS_SEG, 3), "clave": "estimada"}
        indice_ruta.write_text(json.dumps(nuevo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"voz.json con duraciones estimadas ({len(nuevo)} líneas)")
        return

    voz = None
    if MOTOR != "edge":
        from piper import PiperVoice  # piper-tts ≥ 1.3
        try:
            from piper import SynthesisConfig
        except ImportError:  # versiones donde está en piper.config
            from piper.config import SynthesisConfig

    nuevo = {}
    for l in lineas:
        clave = hashlib.sha1(f"{l['texto']}|{VOZ}|{VELOCIDAD if MOTOR != 'edge' else RATE}|{fijos.get(l['id'])}|{RECORTE}".encode("utf-8")).hexdigest()[:12]
        destino = VOZ_DIR / f"{l['id']}.wav"
        previo = indice.get(l["id"])
        if previo and previo.get("clave") == clave and destino.exists():
            nuevo[l["id"]] = previo
            continue
        rate = RATE
        if MOTOR == "edge" and l["id"] in fijos:
            rate = ajustar(l, destino, fijos[l["id"]] / 30)
            d = duracion(destino)
            n = len(l["texto"].split())
            print(f"{l['id']}: {d:.2f} s de {fijos[l['id']] / 30:.2f} · rate {rate} · {n / d:.2f} palabras/s")
            nuevo[l["id"]] = {"archivo": f"audio/voz/{l['id']}.wav", "duracion": round(d, 3), "clave": clave, "rate": rate}
            continue
        if MOTOR == "edge":
            crudo = sintetizar_edge(l, rate)
        else:
            if voz is None:
                voz = PiperVoice.load(str(buscar_modelo()))
            crudo = VOZ_DIR / f"{l['id']}.raw.wav"
            with wave.open(str(crudo), "wb") as wf:
                voz.synthesize_wav(l["texto"], wf, syn_config=SynthesisConfig(length_scale=VELOCIDAD))
        subprocess.run(
            [FFMPEG, "-v", "error", "-y", "-i", str(crudo), "-af", RECORTE, "-ar", "48000", "-ac", "1", str(destino)],
            check=True,
        )
        crudo.unlink()
        d = duracion(destino)
        n = len(l["texto"].split())
        print(f"{l['id']}: {d:.2f} s · {n / d:.2f} palabras/s")
        nuevo[l["id"]] = {"archivo": f"audio/voz/{l['id']}.wav", "duracion": round(d, 3), "clave": clave, "rate": rate}

    indice_ruta.write_text(json.dumps(nuevo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(v["duracion"] for v in nuevo.values())
    print(f"voz.json: {len(nuevo)} líneas, {total:.1f} s de voz")


if __name__ == "__main__":
    main()
