"""Motor de voces clonadas (VoxCPM2 + Whisper): PyTorch con NVIDIA y MLX en Mac. Lo arranca apps/server/src/voces/motor.ts con el Python de datos/voces/entorno.

Lee una petición JSON por línea y contesta con otra, precedida de «@@»:
  {"op": "referencia", "entrada": archivo, "carpeta": destino}                prepara ref.wav y mide su calidad
  {"op": "decir", "ref": wav, "ref_texto": t, "texto": t, "idioma": "es", "salida": wav}   devuelve los tiempos de cada palabra
Los modelos se cargan la primera vez que hacen falta; al cerrar el proceso se libera la memoria.
"""
import difflib, json, os, re, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np

MODELO = Path(os.environ['UMBRA_VOXCPM']); HZ = 24000; SIN_ESPACIOS = ('ja',); MAC = sys.platform == 'darwin'
_vox = _whisper = None; _ritmos = {}


class Aviso(Exception): """Mensaje para el usuario."""


def ff(*a):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'error', '-y', *map(str, a)], capture_output=True, text=True, encoding='utf8', errors='replace', timeout=120)
    if r.returncode: raise Aviso('No puedo leer ese audio. Prueba con MP3, WAV o M4A.')
def leer(f, hz=HZ):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(hz), '-f', 'f32le', '-'], capture_output=True, timeout=120)
    return np.frombuffer(r.stdout, np.float32)


def oir(f, idioma=None):
    """Whisper en el procesador: la tarjeta queda para la voz."""
    global _whisper
    if _whisper is None:
        from faster_whisper import WhisperModel
        _whisper = WhisperModel('small', device='cpu', compute_type='int8')
    s, info = _whisper.transcribe(leer(f, 16000), language=idioma, word_timestamps=True)
    return [w for x in s for w in x.words], info.language


def calidad(a):
    n = len(a) // 1200; db = 20 * np.log10(np.sqrt((a[:n * 1200].reshape(n, 1200) ** 2).mean(1)) + 1e-7)
    voz, ruido = float(np.percentile(db, 85)), float(np.percentile(db, 5)); limpieza = min(60, voz - ruido); av = []
    if len(a) / HZ < 8: av.append('Es muy corta: intenta llegar a 15 segundos o más.')
    if voz < -38: av.append('Se oye muy bajo: acércate al micrófono o sube su volumen.')
    if (abs(a) > .985).mean() > .0005: av.append('El sonido se satura: aléjate un poco o baja el volumen del micrófono.')
    if limpieza < 22: av.append('Hay ruido de fondo o eco: prueba en un sitio más silencioso.')
    return {'duracion': round(len(a) / HZ, 1), 'limpieza': round(limpieza), 'avisos': av}


def referencia(p):
    d = Path(p['carpeta']); entera = d / 'entera.wav'
    try:
        ff('-i', p['entrada'], '-t', 90, '-vn', '-ac', 1, '-ar', HZ, entera)
        a = leer(entera)
        if len(a) < HZ: raise Aviso('La grabación está vacía o es demasiado corta.')
        pal, idioma = oir(entera)
        if len(pal) < 8: raise Aviso('No oigo suficiente voz en la grabación. Revisa el micrófono y repítela.')
        # Hasta 20 s, cortando al final de una frase: el texto y el audio tienen que coincidir.
        t0 = pal[0].start; caben = [i for i, w in enumerate(pal) if w.end - t0 <= 20] or [0]
        frases = [i for i in caben if re.search(r'[.!?…。！？।؟]$', pal[i].word.strip()) and pal[i].end - t0 >= 6]
        k = (frases or caben)[-1]; ini = max(0, t0 - .15); fin = pal[k].end + .35
        if k + 1 < len(pal): fin = min(fin, (pal[k].end + pal[k + 1].start) / 2)
        ff('-ss', f'{ini:.3f}', '-to', f'{fin:.3f}', '-i', entera, '-af', 'highpass=f=60,loudnorm=I=-20:TP=-2', '-ar', HZ, d / 'ref.wav')
        return {'texto': ''.join(w.word for w in pal[:k + 1]).strip(), 'idioma': idioma, 'usado': round(fin - ini, 1), **calidad(a)}
    finally: entera.unlink(missing_ok=True)


def limpia(s): return ''.join(c for c in unicodedata.normalize('NFC', s).casefold() if c.isalnum())


def alinear(texto, oidas, a, b, idioma):
    """[inicio, fin, palabra] de cada palabra del texto: lo que Whisper reconoce ancla el tiempo y el resto se reparte."""
    if idioma in SIN_ESPACIOS: return [[round(w.start, 3), round(w.end, 3), w.word.strip()] for w in oidas] or [[a, b, texto]]
    ps = [p for p in texto.split() if limpia(p)]
    if not ps: return []
    t = [None] * len(ps)
    for m in difflib.SequenceMatcher(None, [limpia(p) for p in ps], [limpia(w.word) for w in oidas], autojunk=False).get_matching_blocks():
        for i in range(m.size): t[m.a + i] = [min(b, max(a, float(oidas[m.b + i].start))), min(b, max(a, float(oidas[m.b + i].end)))]
    i = 0
    while i < len(ps):
        if t[i]: i += 1; continue
        j = i
        while j < len(ps) and not t[j]: j += 1
        x = t[i - 1][1] if i else a; y = max(x, t[j][0] if j < len(ps) else b); n = sum(len(p) + 1 for p in ps[i:j]); hueco = y - x
        for k in range(i, j): t[k] = [x, x + hueco * (len(ps[k]) + 1) / n]; x = t[k][1]
        i = j
    t[0][0] = a; t[-1][1] = b       # los extremos, por el sonido real: así no se come el final
    return [[round(x, 3), round(max(x, y), 3), p.strip('.,;:!?¡¿…«»"“”()—-')] for (x, y), p in zip(t, ps)]


def bordes(x, sr):
    v = 480; n = len(x) // v; e = np.sqrt((x[:n * v].reshape(n, v) ** 2).mean(1)); s = np.flatnonzero(e > max(e.max() * .02, 1e-4))
    return (s[0] * v / sr, min(len(x), (s[-1] + 1) * v) / sr) if len(s) else (0, len(x) / sr)


def ritmo(x, sr, texto):
    """Letras por segundo sin contar las pausas: así se comparan una grabación larga y una frase corta."""
    v = sr // 50; n = len(x) // v; e = np.sqrt((x[:n * v].reshape(n, v) ** 2).mean(1)); s = (e > e.max() * .05).sum() / 50
    return len(limpia(texto)) / max(s, .2)


def frenar(x, sr, p):
    """El modelo suele hablar más deprisa que el dueño de la voz: se devuelve a su ritmo (nunca se acelera)."""
    if p['ref'] not in _ritmos: _ritmos[p['ref']] = ritmo(leer(p['ref']), HZ, p['ref_texto'])
    k = max(.7, _ritmos[p['ref']] / ritmo(x, sr, p['texto']))
    if k > .95: return x
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'atempo={k:.3f}', '-f', 'f32le', '-'], input=x.tobytes(), capture_output=True, timeout=120)
    return np.frombuffer(r.stdout, np.float32) if r.returncode == 0 else x


def cargar():
    """Deja listo el modelo de este ordenador y devuelve cómo pedirle una frase: (petición, semilla) → (sonido, Hz)."""
    if MAC:
        import mlx.core as mx
        from mlx_audio.tts.utils import load_model
        mx.set_cache_limit(512 << 20); m = load_model(MODELO)
        def hablar(p, semilla):
            mx.random.seed(semilla)
            # Seis trozos por segundo: de sobra para el texto, y si no sabe parar no se queda minutos hablando.
            r = list(m.generate(text=p['texto'], ref_audio=p['ref'], prompt_audio=p['ref'], prompt_text=p['ref_texto'], cfg_value=2.0, inference_timesteps=10, max_tokens=60 + 3 * len(p['texto'])))
            return np.array(r[0].audio, np.float32).reshape(-1), r[0].sample_rate
        return hablar
    import torch
    if not torch.cuda.is_available(): raise Aviso('La voz clonada necesita una tarjeta NVIDIA y no la encuentro.')
    from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained(str(MODELO), load_denoiser=False, optimize=False)
    def hablar(p, semilla):
        torch.manual_seed(semilla)
        return np.asarray(m.generate(text=p['texto'], reference_wav_path=p['ref'], prompt_wav_path=p['ref'], prompt_text=p['ref_texto'], cfg_value=2.0, inference_timesteps=10), np.float32).reshape(-1), m.tts_model.sample_rate
    return hablar


def decir(p):
    global _vox
    import soundfile as sf
    if _vox is None: _vox = cargar()
    salida = Path(p['salida']); tmp = salida.with_suffix('.tmp.wav'); mejor = None
    try:
        for semilla in (7, 21, 42):         # si no se entiende lo que dice, otro intento; se queda el más fiel
            x, sr = _vox(p, semilla); x = frenar(x, sr, p)
            a, b = bordes(x, sr); voz = x[int(a * sr):int(b * sr)]
            x = x * min(.89 / (abs(x).max() + 1e-9), .1 / (float(np.sqrt((voz ** 2).mean())) + 1e-9))   # mismo volumen en todas las frases
            sf.write(tmp, x, sr, subtype='PCM_16'); oidas, _ = oir(tmp, p['idioma'])
            fiel = difflib.SequenceMatcher(None, limpia(p['texto']), limpia(''.join(w.word for w in oidas)), autojunk=False).ratio()
            if mejor is None or fiel > mejor['fiel']:
                mejor = {'fiel': round(fiel, 3), 'duracion': round(len(x) / sr, 3), 'palabras': alinear(p['texto'], oidas, round(a, 3), round(b, 3), p['idioma'])}; os.replace(tmp, salida)
            if fiel >= .8: break
        return mejor
    finally: tmp.unlink(missing_ok=True)


def main():
    salida = sys.stdout; sys.stdout = sys.stderr        # lo que impriman las librerías no se mezcla con las respuestas
    for linea in sys.stdin:
        if not linea.strip(): continue
        p = json.loads(linea)
        try: r = {'ok': True, **{'referencia': referencia, 'decir': decir}[p['op']](p)}
        except Aviso as e: r = {'ok': False, 'error': str(e)}
        except Exception as e:
            memoria = re.search('out of memory|insufficient memory', str(e), re.I)
            r = {'ok': False, 'error': ('El Mac' if MAC else 'La tarjeta gráfica') + ' no tiene memoria libre: cierra juegos u otros programas y repite.' if memoria else f'{type(e).__name__}: {e}'[:300]}
        salida.write('@@' + json.dumps({'id': p.get('id'), **r}, ensure_ascii=False) + '\n'); salida.flush()


if __name__ == '__main__': main()
