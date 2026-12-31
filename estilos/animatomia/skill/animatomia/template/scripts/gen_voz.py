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
import time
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
# Animatomía copia el ritmo de la referencia: ≈2,7 palabras/s con pausas naturales (se mide en el audio ya recortado).
# Si ANIMA_RATE está fijado a mano, manda ese rate y no se busca el ritmo.
RITMO = None if "ANIMA_RATE" in os.environ else (2.55, 2.85)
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
    # narración continua pero con aire, como la referencia: las pausas internas de más de 0,35 s se dejan en 0,3 s
    "silenceremove=stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB:stop_silence=0.3,"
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
    for intento in range(8):  # edge-tts a veces responde «No audio received»
        r = subprocess.run(
            [sys.executable, "-m", "edge_tts", "--voice", VOZ, f"--rate={rate}", "--text", l["texto"], "--write-media", str(crudo)],
            capture_output=True, text=True,
        )
        if r.returncode == 0 and crudo.exists() and crudo.stat().st_size > 1000:
            return crudo
        print(f"  reintento {intento + 1} de {l['id']}: {r.stderr.strip()[-200:]}")
        time.sleep(2 + intento * 2)
    raise SystemExit(f"ERROR: VOZ_NO_RESPONDE {VOZ}: 8 intentos con la frase {l['id']}. Último aviso del servicio: {r.stderr.strip()[-200:]}")


def recortar(crudo: Path, destino: Path) -> float:
    subprocess.run(
        [FFMPEG, "-v", "error", "-y", "-i", str(crudo), "-af", RECORTE, "-ar", "48000", "-ac", "1", str(destino)],
        check=True,
    )
    crudo.unlink()
    return duracion(destino)


def palabras_de(texto: str, wav: Path) -> list:
    """Segundo en que empieza cada palabra (para anclar actores, rótulos y tomas con `palabra:`).

    Se reparte el tiempo con voz (sin las pausas que detecta ffmpeg) entre las palabras según sus letras;
    las pausas caen en los signos de puntuación. Precisión ≈ ±0,2 s, suficiente para que lo nombrado aparezca a tiempo.
    """
    import re
    r = subprocess.run([FFMPEG, "-v", "info", "-i", str(wav), "-af", "silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"],
                       capture_output=True, text=True)
    total = duracion(wav)
    ini = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    fin = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    silencios = list(zip(ini, fin + [total] * (len(ini) - len(fin))))
    tramos, t = [], 0.0  # tramos con voz
    for a, b in silencios:
        if a > t:
            tramos.append((t, a))
        t = max(t, b)
    if t < total:
        tramos.append((t, total))
    palabras = texto.split()
    pesos = [max(len(re.sub(r"\W", "", w)), 1) + 1 for w in palabras]
    if not tramos:
        tramos = [(0.0, total)]
    voz_total = sum(b - a for a, b in tramos)

    def a_real(x: float) -> float:  # tiempo con voz acumulado → segundo real
        for a, b in tramos:
            if x < b - a - 1e-6:  # un inicio de frase justo en el borde va al tramo siguiente
                return a + x
            x -= b - a
        return tramos[-1][1]

    # las pausas caen donde hay puntuación: cada frase empieza en el inicio de tramo con voz más cercano
    inicios_tramo, acum_t = [], 0.0
    for a, b in tramos:
        inicios_tramo.append(acum_t)
        acum_t += b - a
    frases, actual = [], []
    for i, w in enumerate(palabras):
        actual.append(i)
        if re.search(r"[.,;:?!…]$", w):
            frases.append(actual)
            actual = []
    if actual:
        frases.append(actual)
    suma = sum(pesos)
    cortes, acum = [], 0.0  # inicio (en tiempo con voz) de cada frase
    for f in frases:
        x = acum / suma * voz_total
        if cortes:
            cerca = min(inicios_tramo, key=lambda y: abs(y - x))
            if abs(cerca - x) < 0.6 and cerca > cortes[-1]:
                x = cerca
        cortes.append(x)
        acum += sum(pesos[i] for i in f)
    cortes.append(voz_total)
    salida = []
    for k, f in enumerate(frases):
        x0, x1 = cortes[k], cortes[k + 1]
        pf = sum(pesos[i] for i in f)
        dentro = 0.0
        for i in f:
            salida.append([re.sub(r"[^\wáéíóúüñ]", "", palabras[i].lower()), round(a_real(x0 + dentro / pf * (x1 - x0)), 2)])
            dentro += pesos[i]
    return salida


def con_ritmo(l: dict, destino: Path, rate: str) -> str:
    """Busca el rate de edge-tts que deja la frase a ≈2,7 palabras/s (medido ya recortada)."""
    n = len(l["texto"].split())
    pct = int(rate.rstrip("%"))
    for _ in range(3):
        d = recortar(sintetizar_edge(l, f"{pct:+d}%"), destino)
        v = n / d
        if RITMO[0] <= v <= RITMO[1] or n < 6:
            break
        nuevo = max(-25, min(40, round((1 + pct / 100) * (sum(RITMO) / 2) / v * 100 - 100)))
        if nuevo == pct:
            break
        pct = nuevo
    return f"{pct:+d}%"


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
            pal = [[w.lower().strip(".,;:¿?¡!…«»\"()"), round(i / PALABRAS_SEG, 2)] for i, w in enumerate(l["texto"].split())]
            nuevo[l["id"]] = {"archivo": None, "duracion": round(n / PALABRAS_SEG, 3), "clave": "estimada", "palabras": pal}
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
    ultimo_rate = "+0%"  # punto de partida de la búsqueda de ritmo (la siguiente frase parte del rate de la anterior)
    for l in lineas:
        # lo que ya está dicho se apunta frase a frase: si una falla, al reintentar no se repiten las demás
        indice_ruta.write_text(json.dumps({**indice, **nuevo}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        clave = hashlib.sha1(f"{l['texto']}|{VOZ}|{VELOCIDAD if MOTOR != 'edge' else RATE}|{RITMO}|{fijos.get(l['id'])}|{RECORTE}".encode("utf-8")).hexdigest()[:12]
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
            nuevo[l["id"]] = {"archivo": f"audio/voz/{l['id']}.wav", "duracion": round(d, 3), "clave": clave, "rate": rate,
                              "palabras": palabras_de(l["texto"], destino)}
            continue
        if MOTOR == "edge" and RITMO and not VOZ.startswith("clon-"):
            rate = con_ritmo(l, destino, ultimo_rate)
            ultimo_rate = rate
            d = duracion(destino)
            n = len(l["texto"].split())
            print(f"{l['id']}: {d:.2f} s · rate {rate} · {n / d:.2f} palabras/s")
            nuevo[l["id"]] = {"archivo": f"audio/voz/{l['id']}.wav", "duracion": round(d, 3), "clave": clave, "rate": rate,
                              "palabras": palabras_de(l["texto"], destino)}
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
        nuevo[l["id"]] = {"archivo": f"audio/voz/{l['id']}.wav", "duracion": round(d, 3), "clave": clave, "rate": rate,
                          "palabras": palabras_de(l["texto"], destino)}

    indice_ruta.write_text(json.dumps(nuevo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(v["duracion"] for v in nuevo.values())
    print(f"voz.json: {len(nuevo)} líneas, {total:.1f} s de voz")


if __name__ == "__main__":
    main()
