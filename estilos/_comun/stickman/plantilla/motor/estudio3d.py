"""Estilos con personajes 3D: lanza Blender, añade el acabado de cine a cada fotograma y escribe los subtítulos palabra por palabra."""
import hashlib, json, math, os, re, shutil, subprocess, sys, time
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageEnhance, ImageFilter
import letras

MOTOR = Path(__file__).resolve().parent; TRABAJO = MOTOR.parent
MAX_SUB = {'horizontal': 20, 'vertical': 15}
LETRA = next((p for p in ('C:/Windows/Fonts/ariblk.ttf', '/System/Library/Fonts/Supplemental/Arial Black.ttf') if os.path.exists(p)), 'C:/Windows/Fonts/ariblk.ttf')
ORO, BLANCO = (255, 200, 52), (255, 255, 255)
def lienzo(f, tam): return Image.new('RGB', tam)
def _carpeta(f, tam): return TRABAJO / f'out/cuadros/{f}_{max(tam)}'
def _fps(): return json.loads((MOTOR / 'config.json').read_text(encoding='utf8'))['fps']


# ---------- Blender ----------
def blender():
    if os.environ.get('BLENDER') and Path(os.environ['BLENDER']).exists(): return os.environ['BLENDER']
    if shutil.which('blender'): return shutil.which('blender')
    v = lambda p: [int(x) for x in re.findall(r'\d+', str(p.parent.name))]
    hay = sorted([*Path('C:/Program Files/Blender Foundation').glob('Blender */blender.exe')], key=v) + [p for p in [Path('/Applications/Blender.app/Contents/MacOS/Blender')] if p.exists()]
    return str(hay[-1]) if hay else None


def comprobar():
    b = blender()
    if not b: sys.exit('ERROR: falta Blender (gratis en blender.org, versión 4.2 o posterior). Instálalo y pulsa Reintentar.')


def _firma(f, tam):
    h = hashlib.sha1(str(tam).encode())
    for p in (TRABAJO / 'escenas.py', MOTOR / 'kit.py', MOTOR / 'mundo.py', MOTOR / 'pintar.py', TRABAJO / f'voz/tiempos_{f}.json'): h.update(p.read_bytes())
    return h.hexdigest()


def rodar(f, tam, ns, revisar=False, muestras=12):
    """Dibuja los fotogramas ns que falten. Si se corta a medias, la siguiente vez sigue donde iba."""
    d = _carpeta(f, tam); firma = _firma(f, tam); marca = d / 'firma.txt'
    if not marca.exists() or marca.read_text() != firma: shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True); marca.write_text(firma)
    _post.cache_clear(); hechos = _post(d); faltan = [n for n in ns if not (d / f'{n:06d}.jpg').exists() or n not in hechos]
    if not faltan and (d / 'datos.json').exists() and not revisar: return
    (d / 'datos.json').unlink(missing_ok=True); hilos = min(max(1, len(faltan) // 24), 2 if max(tam) > 1000 else 3); paso = math.ceil(len(faltan) / hilos) or 1; ps = []; t0 = time.time()
    for i in range(hilos):
        l = d / f'lista_{i}.json'; l.write_text(json.dumps(faltan[i * paso:(i + 1) * paso])); log = open(d / f'blender_{i}.log', 'w', encoding='utf8', errors='replace')
        ps.append((subprocess.Popen([blender(), '-b', '--factory-startup', '--python-exit-code', '1', '-P', str(MOTOR / 'pintar.py'), '--', f, str(tam[0]), str(tam[1]), str(muestras), str(d), str(l), str(i), str(int(revisar))], stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL), log))
    try:
        visto = -1
        while any(p.poll() is None for p, _ in ps):
            time.sleep(.5); k = len(faltan) - sum(1 for n in faltan if not (d / f'{n:06d}.jpg').exists())
            if any(p.poll() not in (None, 0) for p, _ in ps): break
            if len(faltan) > 60 and k // 24 != visto: visto = k // 24; print(f'{f}: Blender {k}/{len(faltan)} fotogramas · {time.time() - t0:.0f} s', flush=True)
    finally:
        for p, log in ps:
            if p.poll() is None and any(q.poll() not in (None, 0) for q, _ in ps): p.kill()
            p.wait(); log.close()
    for i, (p, _) in enumerate(ps):
        t = (d / f'blender_{i}.log').read_text(encoding='utf8', errors='replace')
        if '###ERROR' in t: sys.exit(f"ERROR: escenas.py falla en Blender ({f}). {t.split('###ERROR ')[1].split('Blender quit')[0].strip()[-2500:]}")
    if any(p.returncode for p, _ in ps): sys.exit(f'ERROR: Blender se cerró de golpe ({f}): ' + (d / 'blender_0.log').read_text(encoding='utf8', errors='replace')[-800:])
    _post.cache_clear(); _datos.cache_clear()
    guarda = TRABAJO / f'revision/montaje_{f}.json'; guarda.parent.mkdir(exist_ok=True); shutil.copy2(d / 'datos.json', guarda)


def recoger(f=None, tam=None): shutil.rmtree(_carpeta(f, tam) if f else TRABAJO / 'out/cuadros', ignore_errors=True)
@lru_cache(maxsize=4)
def _post(d):
    r = {}
    for h in d.glob('post_*.jsonl'):
        for l in h.read_text(encoding='utf8').splitlines():
            try: n, p = json.loads(l); r[n] = p
            except ValueError: pass          # línea a medias de un render cortado
    return r
@lru_cache(maxsize=4)
def _datos(f):
    p = TRABAJO / f'revision/montaje_{f}.json'
    if not p.exists(): sys.exit(f'ERROR: falta dibujar el formato {f}')
    return json.loads(p.read_text(encoding='utf8'))
def avisos(f): return _datos(f)['avisos']


class Escenas:
    """Lo que el motor común espera de un estilo, leído de lo que Blender dejó escrito."""
    class _Por:
        def __init__(s, fn): s.fn = fn
        def get(s, f, x=None): return s.fn(f)
    SOLO = {'latigo': ('latigo', .42), 'zoom': ('latigo', .42), 'destello': ('golpe', .38)}
    def _efectos(s, f):
        d = _datos(f); r = [tuple(x) for x in d['efectos']]; ya = {}; n = {}
        for t, i, vol, lugar in sorted(d.get('foley', [])):          # pasos, alas, transformaciones: a su tiempo, sin amontonarse
            if t - ya.get(i, -9) < .09: continue
            ya[i] = t; k = n[i] = n.get(i, -1) + 1
            if i == 'paso': i = f"kenney-impact-footstep-{ {'costa': 'snow', 'bosque': 'grass'}.get(lugar, 'concrete')}-00{(k * 3) % 5}"
            r.append((t, i, vol))
        for a, b, x, *q in d['rotulos']:
            if q: r.append((a, 'golpe' if q[0] == 'enorme' else 'golpe_suave', .4))
        for t, e, dur in d['cortes']:
            if e == 'congela': r += [(t, 'owlish-home-202-camera-camera-01', .7), (t, 'golpe_suave', .5)]
            if e == 'rebobina': r.append((t, 'rebobinado', .55))
            elif e in s.SOLO: r.append((max(0, t - (.12 if e != 'destello' else 0)), *s.SOLO[e]))
        return r
    @property
    def EFECTOS(s): return s._Por(s._efectos)
    @property
    def MUSICA(s): return s._Por(lambda f: _datos(f)['musica'])
    @property
    def AMBIENTE(s): return s._Por(lambda f: _datos(f).get('ambiente', []))
    planos = 0
    def dibujar(s, im, t, f):
        d = _carpeta(f, im.size); n = round(t * _fps()); p = d / f'{n:06d}.jpg'
        if not p.exists(): raise ValueError(f'falta el fotograma {n}')
        q = _post(d).get(n, {}); im = Image.open(p).convert('RGB')
        s.planos = s.planos + 1 if not q and np.asarray(im.convert('L').resize((48, 27))).std() < 6 else 0
        if s.planos > 5: raise ValueError('la imagen se queda vacía (un solo color): la cámara está dentro o pegada a un objeto')
        im = _acabado(im, q, n)
        for a, b, texto, *tipo in _datos(f)['rotulos']:
            if a <= t < b: {'ficha': _ficha, 'enorme': _enorme}.get(tipo[0] if tipo else '', _rotulo)(im, texto, t - a, b - t)
        return im


# ---------- acabado de cine ----------
@lru_cache(maxsize=4)
def _vin(tam): y, x = np.mgrid[-1:1:tam[1] * 1j, -1:1:tam[0] * 1j]; return Image.fromarray((np.clip((np.hypot(x * .85, y * .85) - .6) / .75, 0, 1) ** 1.5 * 110).astype(np.uint8))
def _acabado(im, q, n):
    w, h = im.size
    if q.get('congela'): k = q['congela'] - 1; im = _amplia(im, 1.03 + .05 * min(1, k / 1.2)); im = ImageEnhance.Color(im).enhance(1.25)
    if q.get('golpe'):
        g = q['golpe']; R = np.random.default_rng(n); im = _amplia(im, 1 + .07 * g); r_, v_, a_ = im.split(); k = max(1, round(w * .012 * g)); im = Image.merge('RGB', (ImageChops.offset(r_, k, 0), v_, ImageChops.offset(a_, -k, 0))); im = ImageChops.offset(im, *(int(x) for x in R.integers(-k, k + 1, 2))); im = ImageEnhance.Contrast(im).enhance(1 + .5 * g)
    if q.get('gris'): im = ImageEnhance.Color(im).enhance(1 - min(1, q['gris']))
    if q.get('latigo'): k = max(2, round(w * .09 * q['latigo'])); im = im.resize((max(2, w // k * 2), h), Image.Resampling.BOX).resize((w, h), Image.Resampling.BICUBIC)
    if q.get('zoom'):
        z = im
        for i in range(1, 5): e = 1 + .05 * i * q['zoom']; m = im.resize((round(w * e), round(h * e)), Image.Resampling.BILINEAR); a, b = (m.width - w) // 2, (m.height - h) // 2; z = Image.blend(z, m.crop((a, b, a + w, b + h)), 1 / (i + 1))
        im = z
    c = im.resize((w // 4, h // 4), Image.Resampling.BOX).point(lambda v: max(0, v - 178) * 3).filter(ImageFilter.GaussianBlur(h / 4 * .022)).resize((w, h), Image.Resampling.BILINEAR); im = ImageChops.screen(im, c.point(lambda v: round(v * .32)))
    if q.get('cinta'):
        r, g, b = im.split(); k = max(1, w // 240); im = ImageEnhance.Color(Image.merge('RGB', (ImageChops.offset(r, k, 0), g, ImageChops.offset(b, -k, 0)))).enhance(.45); a = np.asarray(im).astype(np.int16); R = np.random.default_rng(n)
        a = a + R.integers(-26, 27, (h // 2 + 1, w // 2 + 1, 1)).repeat(2, 0).repeat(2, 1)[:h, :w]; a[::4] -= 22; y = (n * 47) % h; a[y:y + h // 14] += 46; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); _flechas(im)
    im.paste((8, 6, 16), (0, 0), _vin(im.size))
    if q.get('lineas'): im.paste((255, 255, 255), (0, 0), _lineas(im.size, n // 2 % 4, round(min(1, q['lineas']) * 10)))
    if q.get('congela'):
        from PIL import ImageDraw
        ImageDraw.Draw(im).rectangle((0, 0, w - 1, h - 1), outline='white', width=max(3, round(min(w, h) * .022))); k = 1 - (q['congela'] - 1) / .16
        if k > 0: im = Image.blend(im, Image.new('RGB', im.size, 'white'), .9 * k)
    if q.get('destello'): im = Image.blend(im, Image.new('RGB', im.size, (255, 250, 236)), min(1, q['destello']))
    if q.get('negro'): im = Image.blend(im, Image.new('RGB', im.size, (6, 5, 10)), min(1, q['negro']))
    return im
def _amplia(im, e): w, h = im.size; a, b = w * (1 - 1 / e) / 2, h * (1 - 1 / e) / 2; return im.resize((w, h), Image.Resampling.BICUBIC, box=(a, b, w - a, h - b))
@lru_cache(maxsize=48)
def _lineas(tam, v, k):
    """Líneas de velocidad que apuntan al centro (cómic)."""
    from PIL import ImageDraw
    w, h = tam; m = Image.new('L', tam); d = ImageDraw.Draw(m); R = np.random.default_rng(40 + v); L_ = math.hypot(w, h)
    for _ in range(70): a = R.uniform(0, 6.28); g = R.uniform(.002, .011); r = R.uniform(.33, .47) * (1.35 - .35 * k / 10); d.polygon([(w / 2 + math.cos(a) * r * w, h / 2 + math.sin(a) * r * h), *[(w / 2 + math.cos(a + s * g) * L_, h / 2 + math.sin(a + s * g) * L_) for s in (-1, 1)]], fill=round(23 * k))
    return m.filter(ImageFilter.GaussianBlur(max(.6, h / 900)))
def _flechas(im):
    from PIL import ImageDraw
    d = ImageDraw.Draw(im); u = min(im.size) * .075; cx, cy = im.width / 2, im.height / 2
    for x in (-u * 1.05, u * .15): d.polygon([(cx + x, cy), (cx + x + u, cy - u * .7), (cx + x + u, cy + u * .7)], fill='white', outline=(20, 14, 26), width=max(2, round(u * .08)))


# ---------- texto ----------
@lru_cache(maxsize=256)
def _palabra(texto, px, color):
    """Una palabra con borde grueso, lista para pegar: (imagen RGBA, línea base, ancho útil)."""
    m, b = letras.mascara(texto, px, LETRA); e = max(2, round(px * .10)); s = Image.new('L', (m.width + 2 * e, m.height + 2 * e)); s.paste(m, (e, e)); g = s
    for _ in range(max(1, e // 3)): g = g.filter(ImageFilter.MaxFilter(7 if e >= 3 else 5))
    r = Image.new('RGBA', s.size, (22, 14, 26, 0)); r.putalpha(g); r.paste((*color, 255), (0, 0), s); return r, b + e, m.width - 2 * max(2, round(px * .25))
def _fila(im, partes, cx, y, px, alfa=1.):
    """partes: [(texto, color, escala, alfa)]; el hueco de cada palabra es fijo: al crecer no empuja a las demás."""
    an = [_palabra(t, px, c)[2] for t, c, _, _ in partes]; esp = round(px * .42); x = cx - (sum(an) + esp * (len(an) - 1)) / 2
    for (t, c, e, a), w in zip(partes, an):
        q, b, w2 = _palabra(t, max(6, round(px * e)), c); m = q.getchannel('A'); a *= alfa
        im.paste(q.convert('RGB'), (round(x + w / 2 - q.width / 2), round(y - b + px * (e - 1) * .3)), m if a >= 1 else m.point(lambda v: round(v * max(0, a)))); x += w + esp
def _cabe(ts, px, ancho): w = sum(_palabra(t, px, BLANCO)[2] for t in ts) + round(px * .42) * (len(ts) - 1); return px if w <= ancho else max(8, int(px * ancho / w))
def _rotulo(im, texto, desde, queda):
    px = _cabe((texto.upper(),), round(min(im.size) * .078), im.width * .88); k = max(0, 1 - desde / .18)
    _fila(im, [(texto.upper(), BLANCO, 1 + .6 * round(k * k * 6) / 6, 1)], im.width / 2, im.height * (.17 if im.width > im.height else .15), px, min(1, desde / .06, queda / .2))


def _ficha(im, texto, desde, queda):
    """Presentación de un personaje: 'Nombre|una línea que lo define', sobre una banda que entra de lado."""
    from PIL import ImageDraw
    w, h = im.size; nom, _, que = texto.partition('|'); m = min(w, h); px = _cabe((nom.upper(),), round(m * .125), w * .60); p2 = _cabe((que.upper(),), round(m * .052), w * .62) if que else 0
    an = max(_palabra(nom.upper(), px, BLANCO)[2], _palabra(que.upper(), p2, BLANCO)[2] if que else 0) + m * .16; k = max(0, 1 - desde / .16) ** 2 + max(0, 1 - queda / .12) ** 2; x = w * .05 - k * (an + w * .1); y = h * (.58 if w > h else .56); al = px * 1.12; d = ImageDraw.Draw(im); s = m * .035
    for dx, dy, c in ((m * .014, m * .014, (22, 14, 26)), (0, 0, ORO)): d.polygon([(x + s + dx, y - al * .72 + dy), (x + an + s + dx, y - al * .72 + dy), (x + an + dx, y + al * .40 + dy), (x + dx, y + al * .40 + dy)], fill=c)
    _fila(im, [(nom.upper(), BLANCO, 1, 1)], x + s / 2 + an / 2, y + px * .16, px)
    if que: d.polygon([(x + s * 1.6, y + al * .44), (x + an * .96, y + al * .44), (x + an * .96 - s * .7, y + al * .44 + p2 * 1.7), (x + s * .9, y + al * .44 + p2 * 1.7)], fill=(22, 14, 26)); _fila(im, [(que.upper(), BLANCO, 1, 1)], x + s / 2 + an / 2, y + al * .44 + p2 * 1.22, p2)
def _enorme(im, texto, desde, queda):
    """Una palabra o un número gigante en el centro (cuenta atrás, revelación)."""
    px = _cabe((texto.upper(),), round(min(im.size) * .30), im.width * .80); k = max(0, 1 - desde / .14)
    _fila(im, [(texto.upper(), ORO, 1 + .7 * round(k * k * 6) / 6, 1)], im.width / 2, im.height * .46, px, min(1, desde / .05, queda / .12))


def acabar(im, t, f, tam, sub):
    if not sub: return im
    from tiempos import limpia
    w, h = tam; texto = sub['texto']; y = h * (.90 if f == 'horizontal' else .78); clave = {limpia(x) for d in sub.get('destacar', []) for x in d.split()}
    ts, ini = (texto.split(' '), sub.get('tiempos')) if not letras.compuesto(texto) else ([texto], None)
    if not ini or len(ini) != len(ts): ini = [sub['inicio']] * len(ts)
    ts = [x.upper() for x in ts]; px = _cabe(ts, round(min(w, h) * (.088 if f == 'horizontal' else .098)), w * .88); n = max([i for i, a in enumerate(ini) if a <= t + .02], default=0); partes = []
    for i, x in enumerate(ts):
        k = max(0, 1 - (t - ini[i]) / .14) if i == n else 0
        partes.append((x, ORO if limpia(x) in clave else BLANCO, (1.07 if i == n and len(ts) > 1 else 1) + .16 * round(k * 4) / 4, 1 if i <= n else .5))
    _fila(im, partes, w / 2, y, px); return im
