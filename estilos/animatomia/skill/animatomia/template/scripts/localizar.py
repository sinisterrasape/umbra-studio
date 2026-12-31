"""Animatomía · doblaje multilingüe sincronizado al milisegundo + subtítulos + metadatos + Entrega_Final.zip.
(Adaptado de scripts/localize.py de la skill 100vs100: mismo método y misma estructura del ZIP.)

Uso (`npm run entrega`, después de renderizar out/video_master.mp4 y/o out/short_01.mp4):
  npm run tiempos-audio   → public/audio/timeline.json y timeline_short.json (inicio de cada frase)
  npm run bed / bed-short → out/bed.wav y out/bed_short.wav (música y efectos sin voz: la base del doblaje)
  python scripts/localizar.py           (necesita: edge-tts, numpy, ffmpeg/ffprobe en el PATH)
  python scripts/localizar.py --check   (valida localization/*.json)

Cada idioma: localization/<código>.json (formato en references/guia-localizacion.md). El idioma principal sale
del propio máster. Los textos en pantalla (etiquetas, tarjetas) quedan en el idioma principal.

Qué hace, por idioma (localization/<code>.json):
  1. Genera cada frase con edge-tts (voz neural elegida por parecido al narrador original).
  2. Recorta silencios igual que la voz original.
  3. Coloca cada frase en el MISMO instante que la frase española (timeline.json). Si no cabe en su
     hueco, primero vuelve a generarla con más --rate y, si aún sobra, aplica atempo (sin cambiar el tono).
  4. Mezcla la voz con la música/efectos del máster (bed.wav), normaliza el volumen al del máster y
     fija la longitud a la cantidad EXACTA de muestras del vídeo máster (duración medida con ffprobe).
  5. Escribe subtítulos .srt con los tiempos reales de cada frase y los metadatos .txt.
Luego crea la estructura de entrega y Entrega_Final.zip.

Umbra Studio: si existe umbra_opciones.json (scripts/opciones.py), solo se fabrica lo elegido: los formatos
(vídeo largo y/o Short), los idiomas marcados y, en cada uno, su audio doblado, subtítulos y metadatos.
"""
import asyncio
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import edge_tts
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import opciones as O  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "public" / "audio"
LOC = ROOT / "localization"
CACHE = LOC / "cache"
OUT = ROOT / "out"
DELIVERY = OUT / "Entrega_Final"
SR = 48000
FPS = 30
GAP = 0.12  # seconds of air kept before the next line starts
TRIM = (
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
    "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,"
    "silenceremove=stop_periods=-1:stop_duration=0.22:stop_threshold=-42dB:stop_silence=0.16,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2"
)
_TODOS = ["en", "es", "hi", "pt", "ar", "id", "ru", "fr", "ja", "de", "it"]
# Sin Umbra: idioma principal español (como la skill) y los idiomas que tengan su localization/<código>.json.
MAIN = "es"
ORDER = [c for c in _TODOS if (LOC / f"{c}.json").exists()] or [MAIN]
# Umbra: idioma principal e idiomas adicionales elegidos por el usuario (en el orden de la entrega)
if O.OPC is not None:
    MAIN = O.OPC["idioma"]
    _sel = list(O.OPC["idiomas"].keys())
    ORDER = [c for c in _TODOS if c in _sel] + [c for c in _sel if c not in _TODOS]
H, V = O.formato("horizontal"), O.formato("vertical")


def needs(code: str) -> dict:
    """Qué lleva cada idioma: audio del vídeo largo / del Short, subtítulos y metadatos."""
    if code == MAIN:
        return {"main_audio": H, "short_audio": V, "subs": True, "meta": True}
    return {"main_audio": O.lleva(code, "horizontal"), "short_audio": O.lleva(code, "vertical"),
            "subs": O.lleva(code, "subtitulos"), "meta": O.lleva(code, "metadatos")}


def needs_lines(code: str):
    """(necesita lines, necesita short): traducciones de cada frase para doblar o subtitular."""
    n = needs(code)
    if code == MAIN:
        return False, False
    return n["main_audio"] or (n["subs"] and H), n["short_audio"] or (n["subs"] and V)
# capítulo = primer plano de cada bloque (≥ 10 s entre capítulos para YouTube), en localization/chapters.json (opcional)
CHAPTER_BEATS = json.loads((LOC / "chapters.json").read_text(encoding="utf-8"))["beats"] if (LOC / "chapters.json").exists() else []
MAX_RATE = 60  # never push edge-tts beyond +60 %


def run(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, **kw)


def probe_ms(path: Path) -> int:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], text=True)
    return int(round(float(r.stdout.strip()) * 1000))


def decode(path: Path, channels=1, af=None) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error", "-i", str(path)]
    if af:
        cmd += ["-af", af]
    cmd += ["-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-"]
    x = np.frombuffer(run(cmd).stdout, dtype="<f4")
    return x.reshape(-1, channels) if channels > 1 else x


def write_wav(path: Path, x: np.ndarray):
    x = np.clip(x, -1, 1)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def wav_samples(path: Path) -> int:
    with wave.open(str(path), "rb") as w:
        return w.getnframes()


def loudness(path: Path) -> float:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1])


def atempo_chain(t: float) -> str:
    parts = []
    while t > 2.0:
        parts.append("atempo=2.0")
        t /= 2.0
    parts.append(f"atempo={t:.5f}")
    return ",".join(parts)


def fmt_ts(s: float, sep=",") -> str:
    ms = int(round(s * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    sec, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{sec:02d}{sep}{ms:03d}"


def mmss(s: float) -> str:
    s = int(s)
    return f"{s // 60:02d}:{s % 60:02d}"


# ---------------------------------------------------------------- subtitles
NO_SPACE = {"ja"}


def chunks(text: str, code: str) -> list[str]:
    text = text.replace("*", "").strip()
    limit = 22 if code in NO_SPACE else 42
    if code in NO_SPACE:
        # split on Japanese punctuation, then hard-wrap
        parts = [p for p in re.split(r"(?<=[。？！、…])", text) if p]
        out, cur = [], ""
        for p in parts:
            if len(cur) + len(p) > limit and cur:
                out.append(cur)
                cur = ""
            cur += p
            while len(cur) > limit:
                out.append(cur[:limit])
                cur = cur[limit:]
        if cur:
            out.append(cur)
        return out
    out, cur = [], ""
    for w in text.split():
        if cur and len(cur) + 1 + len(w) > limit:
            out.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
        if re.search(r"[.?!…:]$", w) and len(cur) > 24:
            out.append(cur)
            cur = ""
    if cur:
        out.append(cur)
    # never leave a tiny orphan ("fish.") on its own: glue it to the previous chunk
    merged: list[str] = []
    for c in out:
        if merged and len(c) <= 12 and len(merged[-1]) + 1 + len(c) <= limit + 14:
            merged[-1] = f"{merged[-1]} {c}"
        else:
            merged.append(c)
    return merged


def write_srt(path: Path, items: list[tuple[float, float, str]], code: str):
    n = 0
    lines = []
    for start, end, text in items:
        cs = chunks(text, code)
        total = sum(len(c) for c in cs) or 1
        t = start
        for c in cs:
            d = (end - start) * len(c) / total
            n += 1
            lines += [str(n), f"{fmt_ts(t)} --> {fmt_ts(t + d)}", c, ""]
            t += d
    path.write_text("\n".join(lines), encoding="utf-8")


# ---------------------------------------------------------------- TTS
SEM = asyncio.Semaphore(6)


PIPER_DIR = Path(os.environ.get("PIPER_VOICES", str(Path.home() / "tools" / "piper-voices")))
_piper_cache = {}


def piper_synth(text: str, model: str, rate: int, dst: Path):
    """Local/offline fallback: rate (%) maps to Piper's length_scale = 1 / (1 + rate/100)."""
    from piper import PiperVoice, SynthesisConfig

    if model not in _piper_cache:
        _piper_cache[model] = PiperVoice.load(str(PIPER_DIR / f"{model}.onnx"))
    with wave.open(str(dst), "wb") as w:
        _piper_cache[model].synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1 / (1 + rate / 100)))


async def tts(text: str, voice: str, rate: int, dst: Path):
    if dst.exists() and dst.stat().st_size > 0:
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    if voice.startswith("piper:"):
        piper_synth(text, voice.split(":", 1)[1], rate, dst)
        return
    async with SEM:
        # the service sometimes answers "no audio" at random (seen with ru-RU): retry patiently
        for attempt in range(10):
            try:
                await edge_tts.Communicate(text, voice, rate=f"{rate:+d}%").save(str(dst))
                return
            except Exception as e:
                if dst.exists():
                    dst.unlink()
                if attempt == 9:
                    raise SystemExit(f"ERROR: VOZ_NO_RESPONDE {voice}: 10 intentos con una frase del doblaje. Último aviso del servicio: {e}")
                await asyncio.sleep(1.5 + attempt)


def cache_path(code, kind, i, text, voice, rate) -> Path:
    h = hashlib.sha1(f"{voice}|{rate}|{text}".encode()).hexdigest()[:10]
    ext = "wav" if voice.startswith("piper:") else "mp3"
    return CACHE / code / kind / f"{i:03d}_{rate:+d}_{h}.{ext}"


async def dub(code: str, voice: str, base_rate: int, texts: list[str], timeline: dict, bed: Path, n_samples: int, target_lufs: float, out_wav: Path, kind: str):
    """Returns (subtitle items, report dict)."""
    beats = timeline["beats"]
    starts = [b["voiceStart"] / FPS for b in beats]
    total_s = n_samples / SR
    slots = [(starts[i], (starts[i + 1] if i + 1 < len(starts) else total_s) - GAP) for i in range(len(starts))]

    # pass 1: base rate
    paths = [cache_path(code, kind, i, t, voice, base_rate) for i, t in enumerate(texts)]
    await asyncio.gather(*[tts(t, voice, base_rate, p) for t, p in zip(texts, paths)])
    clips = [decode(p, af=TRIM) for p in paths]

    # pass 2: lines that overflow their slot are re-voiced faster
    redo = {}
    for i, c in enumerate(clips):
        avail = slots[i][1] - slots[i][0]
        need = len(c) / SR / avail
        if need > 1.0:
            redo[i] = min(MAX_RATE, base_rate + math.ceil((need - 1) * 100 * 1.1))
    if redo:
        p2 = {i: cache_path(code, kind, i, texts[i], voice, r) for i, r in redo.items()}
        await asyncio.gather(*[tts(texts[i], voice, redo[i], p2[i]) for i in redo])
        for i in redo:
            clips[i] = decode(p2[i], af=TRIM)

    voice_track = np.zeros(n_samples, dtype=np.float32)
    items, max_tempo, stretched = [], 1.0, 0
    for i, c in enumerate(clips):
        s0, s1 = slots[i]
        avail = s1 - s0
        dur = len(c) / SR
        if dur > avail:
            tempo = dur / avail
            p = paths[i] if i not in redo else cache_path(code, kind, i, texts[i], voice, redo[i])
            c = decode(p, af=TRIM + "," + atempo_chain(tempo))
            max_tempo = max(max_tempo, tempo)
            stretched += 1
        a = int(round(s0 * SR))
        b = min(n_samples, a + len(c))
        voice_track[a:b] += c[: b - a]
        items.append((s0, s0 + (b - a) / SR, texts[i]))

    bed_x = decode(bed, channels=2)
    if len(bed_x) < n_samples:
        bed_x = np.vstack([bed_x, np.zeros((n_samples - len(bed_x), 2), np.float32)])
    mix = bed_x[:n_samples] + voice_track[:, None]
    tmp = out_wav.with_suffix(".premix.wav")
    write_wav(tmp, mix / max(1.0, float(np.max(np.abs(mix)))))
    # match the master's loudness, keep true peak under -1.5 dBTP, force the exact sample count
    run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af",
         f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=11,aresample={SR},apad,atrim=end_sample={n_samples}",
         "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)])
    tmp.unlink()
    got = wav_samples(out_wav)
    assert got == n_samples, (out_wav, got, n_samples)
    return items, {"lines": len(texts), "re_voiced": len(redo), "atempo_lines": stretched, "max_atempo": round(max_tempo, 3),
                   "max_rate": max([base_rate] + list(redo.values())), "samples": got, "ms": round(got * 1000 / SR, 3)}


# ---------------------------------------------------------------- metadata
def chapters_block(d: dict, timeline: dict) -> list[str]:
    if not CHAPTER_BEATS:
        return []
    beats = timeline["beats"]
    times = [beats[i]["start"] / FPS for i in CHAPTER_BEATS]
    assert times[0] == 0
    for a, b in zip(times, times[1:]):
        assert b - a >= 10, f"capítulo demasiado corto: {a}->{b}"
    return [f"{mmss(t)} {name}" for t, name in zip(times, d["chapters"])]


def metadata_txt(d: dict, timeline: dict, voice_info: str) -> str:
    desc = []
    desc += d["hook"] + [""] + [d["summary"], ""] + d["cta"] + [""]
    if CHAPTER_BEATS:
        desc += [d["chapters_label"] + ":"] + chapters_block(d, timeline) + [""]
    # fuentes de las cifras y créditos (CC-BY) de modelos, texturas, HDRI y clips
    desc += [d.get("fuentes_label", "FUENTES Y CRÉDITOS") + ":"] + [f"• {p}" for p in d.get("fuentes", [])] + [""]
    if d.get("disclaimer"):
        desc += [d["disclaimer"], ""]
    desc += [" ".join(d["hashtags"])]
    out = [
        "=== TITLE / TÍTULO ===", d["title"], "",
        "=== ALTERNATIVE TITLES (A/B TEST) ===", *d["alt_titles"], "",
        "=== DESCRIPTION / DESCRIPCIÓN ===", *desc, "",
        "=== TAGS (25, por relevancia) ===", ", ".join(d["tags"]), "",
        "=== AUDIO ===", voice_info, "",
    ]
    return "\n".join(out)


def shorts_txt(locs: list[dict]) -> str:
    out = ["METADATOS DE SHORTS", "Short 01: short_01.mp4 (vertical 1080x1920)", ""]
    for d in locs:
        m = d["short_meta"]
        out += [f"===== {d['code'].upper()} · {d['folder']} =====", "Título: " + m["title"], "Descripción:", m["description"], "", " ".join(m["hashtags"]), "Comentario fijado: " + m["pinned"], ""]
    return "\n".join(out)


def summary_txt(locs: dict, report: dict, master_ms, short_ms) -> str:
    """Short, useful summary for the zip: what was made and anything worth knowing. Not an inventory."""
    title = locs[MAIN]["title"]
    partes = ([f"Vídeo {master_ms / 1000:.0f} s (1920x1080)"] if H else []) + ([f"Short {short_ms / 1000:.0f} s (1080x1920)"] if V else [])
    dubs = [c for c in ORDER if c != MAIN and (needs(c)["main_audio"] or needs(c)["short_audio"])]
    solo = [c for c in ORDER if c != MAIN and c not in dubs]
    lines = [
        f"ENTREGA · {title}",
        f"{' · '.join(partes)} · idioma principal: {MAIN}",
        (f"Doblajes: {', '.join(dubs)}. Cada pista dura exactamente lo mismo que su vídeo." if dubs else "Sin doblajes."),
    ]
    if solo:
        lines.append(f"Solo subtítulos y/o metadatos: {', '.join(solo)}.")
    notes = []
    for c, r in report.items():
        if c == MAIN or "voice" not in r:
            continue
        if r["voice"].startswith("piper:"):
            notes.append(f"{c}: voz local Piper ({r['voice'][6:]}) porque edge-tts no respondió en este idioma.")
        worst = max([x["max_atempo"] for x in (r.get("main"), r.get("short")) if x] or [1.0])
        if worst > 1.06:
            notes.append(f"{c}: algunas frases aceleradas hasta x{worst:.2f} para caber en su tiempo.")
    notes.append("Los textos dentro del vídeo están en el idioma principal; los demás idiomas van en audio y subtítulos.")
    return "\n".join(lines + ["", "Notas:"] + [f"- {n}" for n in notes]) + "\n"


# ---------------------------------------------------------------- main
def check() -> bool:
    """Validate every localization file before spending time on voices and renders."""
    tl_main = json.loads((AUDIO / "timeline.json").read_text(encoding="utf-8"))
    n_main = len(json.loads((AUDIO / "guion.json").read_text(encoding="utf-8")))
    n_short = len(json.loads((AUDIO / "guion_short.json").read_text(encoding="utf-8")))
    ok = True
    for code in ORDER:
        p = LOC / f"{code}.json"
        if not p.exists():
            print(f"[{code}] FALTA {p.name}")
            ok = False
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        errs = []
        need_main, need_short = needs_lines(code)
        if need_main and len(d.get("lines") or []) != n_main:
            errs.append(f"lines {len(d.get('lines') or [])} != {n_main}")
        if need_short and len(d.get("short") or []) != n_short:
            errs.append(f"short {len(d.get('short') or [])} != {n_short}")
        if code != MAIN and (needs(code)["main_audio"] or needs(code)["short_audio"]):
            if not d.get("voice") or not d.get("rate"):
                errs.append("falta voice o rate")
        if not d.get("folder"):
            errs.append("falta folder")
        if needs(code)["meta"]:
            if len(d["title"]) > 60:
                errs.append(f"título de {len(d['title'])} caracteres (máx. 60)")
            if len(d["tags"]) != 25 or len({t.lower() for t in d["tags"]}) != 25:
                errs.append(f"tags: {len(d['tags'])} (deben ser 25 distintos)")
            if not 3 <= len(d["hashtags"]) <= 5:
                errs.append(f"hashtags: {len(d['hashtags'])} (3 a 5)")
            if V and not d.get("short_meta"):
                errs.append("falta short_meta")
            if H:
                if len(d.get("chapters") or []) != len(CHAPTER_BEATS):
                    errs.append(f"capítulos {len(d.get('chapters') or [])} != {len(CHAPTER_BEATS)} (chapters.json)")
                try:
                    chapters_block(d, tl_main)
                except (AssertionError, IndexError) as e:
                    errs.append(f"capítulos: {e}")
        print(f"[{code}] " + ("OK" if not errs else "; ".join(errs)))
        ok = ok and not errs
    return ok


def ffmpeg_wav(src: Path, dst: Path, n: int):
    run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vn", "-af", f"aresample={SR},apad,atrim=end_sample={n}", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(dst)])
    assert wav_samples(dst) == n


def timed(tl: dict, texts: list[str]) -> list[tuple[float, float, str]]:
    """Tiempos de cada frase según la voz del idioma principal (subtítulos sin doblaje)."""
    return [(b["voiceStart"] / FPS, (b["voiceStart"] + b["voiceFrames"]) / FPS, t) for b, t in zip(tl["beats"], texts)]


async def main():
    if "--check" in sys.argv:
        sys.exit(0 if check() else 1)
    assert check(), "corrige los archivos de localization/ antes de continuar"
    master = OUT / "video_master.mp4"
    short = OUT / "short_01.mp4"
    for p, ok in ((master, H), (short, V)):
        assert not ok or p.exists(), f"falta {p}"
    tl_main = json.loads((AUDIO / "timeline.json").read_text(encoding="utf-8"))
    tl_short = json.loads((AUDIO / "timeline_short.json").read_text(encoding="utf-8"))
    guion = [l["texto"] for l in json.loads((AUDIO / "guion.json").read_text(encoding="utf-8"))]
    guion_s = [l["texto"] for l in json.loads((AUDIO / "guion_short.json").read_text(encoding="utf-8"))]
    locs = {c: json.loads((LOC / f"{c}.json").read_text(encoding="utf-8")) for c in ORDER}
    for c, d in locs.items():
        d.setdefault("code", c)

    master_ms = probe_ms(master) if H else None
    short_ms = probe_ms(short) if V else None
    n_main = round(master_ms * SR / 1000) if H else 0
    n_short = round(short_ms * SR / 1000) if V else 0
    print(f"formatos: {'vídeo largo ' + str(master_ms) + ' ms' if H else 'sin vídeo largo'} · {'Short ' + str(short_ms) + ' ms' if V else 'sin Short'} · idiomas: {', '.join(ORDER)}")

    if DELIVERY.exists():
        shutil.rmtree(DELIVERY)
    d1, d2, d3 = DELIVERY / "01_MASTER_VIDEO", DELIVERY / "02_IDIOMAS", DELIVERY / "03_SHORTS"
    DELIVERY.mkdir(parents=True)
    main_items = timed(tl_main, guion)
    short_items = timed(tl_short, guion_s)

    # 01 máster (solo si se eligió el vídeo largo)
    if H:
        d1.mkdir()
        shutil.copy2(master, d1 / "video_master.mp4")
        write_srt(d1 / "subtitulos_master.srt", main_items, MAIN)
    guion_txt = []
    if H:
        guion_txt += ["GUION FINAL (vídeo completo)", ""] + [f"[{fmt_ts(s, '.')}] {t}" for s, _, t in main_items] + [""]
    if V:
        guion_txt += ["GUION · SHORT 01", ""] + [f"[{fmt_ts(s, '.')}] {t}" for s, _, t in short_items]
    (d1 if H else DELIVERY).joinpath("guion_final.txt").write_text("\n".join(guion_txt), encoding="utf-8")
    if V:
        (d3 / "audios_shorts").mkdir(parents=True)
        shutil.copy2(short, d3 / "short_01.mp4")
        write_srt(d3 / f"subtitulos_short_{MAIN}.srt", short_items, MAIN)

    lufs_main = loudness(master) if H else None
    lufs_short = loudness(short) if V else None
    report = {}
    for code in ORDER:
        d, nd = locs[code], needs(code)
        folder = d2 / d["folder"]
        sfold = d3 / "audios_shorts" / d["folder"]
        rep = rep_s = None
        items = items_s = None
        if code == MAIN:
            folder.mkdir(parents=True)
            if H:
                ffmpeg_wav(master, folder / f"audio_{code}.wav", n_main)
                shutil.copy2(d1 / "subtitulos_master.srt", folder / f"subtitulos_{code}.srt")
            if V:
                sfold.mkdir(parents=True)
                ffmpeg_wav(short, sfold / f"audio_short_{code}.wav", n_short)
            info = f"Voz: {d.get('voice', '')} (original del máster) · duración {master_ms} ms"
            report[code] = {"ms": master_ms, "samples": n_main, "source": "master"}
        else:
            folder.mkdir(parents=True)
            rate = int(str(d.get("rate", "+0%")).rstrip("%"))
            if nd["main_audio"]:
                print(f"[{code}] doblando vídeo completo…", flush=True)
                items, rep = await dub(code, d["voice"], rate, d["lines"], tl_main, OUT / "bed.wav", n_main, lufs_main, folder / f"audio_{code}.wav", "main")
            if nd["short_audio"]:
                print(f"[{code}] doblando Short…", flush=True)
                sfold.mkdir(parents=True)
                items_s, rep_s = await dub(code, d["voice"], rate, d["short"], tl_short, OUT / "bed_short.wav", n_short, lufs_short, sfold / f"audio_short_{code}.wav", "short")
            if nd["subs"]:
                # con doblaje: tiempos reales de cada frase doblada; sin doblaje: los de la voz principal
                if H:
                    write_srt(folder / f"subtitulos_{code}.srt", items or timed(tl_main, d["lines"]), code)
                if V:
                    write_srt(folder / f"subtitulos_short_{code}.srt", items_s or timed(tl_short, d["short"]), code)
            if rep or rep_s:
                engine = "Piper, local/offline" if d["voice"].startswith("piper:") else "edge-tts"
                r0 = rep or rep_s
                info = (f"Voz: {d['voice'].replace('piper:', '')} ({engine}, base {d['rate']}) · duración {r0['ms']} ms = vídeo · "
                        f"{r0['re_voiced']} frases regeneradas con más --rate (máx. {r0['max_rate']:+d}%) · "
                        f"{r0['atempo_lines']} con atempo (máx. ×{r0['max_atempo']}), tono intacto")
                if d.get("voice_note"):
                    info += " · Nota: " + d["voice_note"]
                report[code] = {"voice": d["voice"], "main": rep, "short": rep_s}
            else:
                info = "Sin doblaje (solo subtítulos y/o metadatos)."
        if nd["meta"] and H:
            (folder / f"metadatos_{code}.txt").write_text(metadata_txt(d, tl_main, info), encoding="utf-8")
        if not any(folder.iterdir()):
            folder.rmdir()
        print(f"[{code}] ok", flush=True)

    if V:
        con_meta = [locs[c] for c in ORDER if needs(c)["meta"] and locs[c].get("short_meta")]
        (d3 / "metadatos_shorts.txt").write_text(shorts_txt(con_meta), encoding="utf-8")
    if d2.exists() and not any(d2.iterdir()):
        d2.rmdir()
    (DELIVERY / "RESUMEN.txt").write_text(summary_txt(locs, report, master_ms, short_ms), encoding="utf-8")

    zip_base = OUT / "Entrega_Final"
    if (OUT / "Entrega_Final.zip").exists():
        (OUT / "Entrega_Final.zip").unlink()
    shutil.make_archive(str(zip_base), "zip", root_dir=DELIVERY)
    # keep only the zip: the folder is a duplicate of its contents
    shutil.rmtree(DELIVERY)
    print("ZIP:", OUT / "Entrega_Final.zip")


if __name__ == "__main__":
    asyncio.run(main())
