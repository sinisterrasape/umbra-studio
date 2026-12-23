"""Fotos y clips reales para los estilos de documental: solo dominio público o CC0 de Wikimedia Commons (sin créditos obligatorios).

python motor/motor.py material --buscar "steam locomotive 1920" --tipo clip      candidatos + revision/material.jpg para verlos
python motor/motor.py material --nombre tren --archivo "File:….webm" --desde 12 --dura 6      baja el trozo a material/tren
"""
import html, io, json, re, shutil, subprocess, sys, time, urllib.parse, urllib.request
from pathlib import Path

TRABAJO = Path(__file__).resolve().parent.parent
AGENTE = {'User-Agent': 'Mozilla/5.0 (compatible; media-research/1.0)'}
FPS = 15


def _baja(url, intentos=4):
    for i in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=60) as r: return r.read()
        except Exception as e:
            if i == intentos - 1: sys.exit(f'ERROR: no se pudo descargar: {e}')
            time.sleep(2 + 4 * i)


def _api(**q):
    for i in range(5):
        r = json.loads(_baja('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': 2, **q})))
        if 'error' not in r: return r
        time.sleep(3 + 4 * i)
    sys.exit(f"ERROR: Wikimedia no responde ahora ({r['error'].get('code')}). Espera un minuto y repite.")


def _libre(m):
    v = lambda k: re.sub('<[^>]+>', '', html.unescape(str(m.get(k, {}).get('value', '')))).strip()
    l = v('LicenseShortName').lower()
    return bool(re.match(r'(public domain|cc0|pd\b|pd-|no restrictions)', l)) and v('NonFree') not in ('true', '1')


def _fichas(paginas):
    r = []
    for p in paginas:
        i = (p.get('videoinfo') or p.get('imageinfo') or [None])[0]
        if i and _libre(i.get('extmetadata', {})):
            m = i['extmetadata']; t = lambda k: re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', html.unescape(str(m.get(k, {}).get('value', ''))))).strip()
            r.append({'archivo': p['title'], 'mini': i.get('thumburl'), 'url': i['url'], 'w': i.get('width'), 'h': i.get('height'), 'dura': i.get('duration'), 'mime': i.get('mime'), 'licencia': t('LicenseShortName'), 'texto': t('ImageDescription')[:160], 'fecha': t('DateTimeOriginal')[:40], 'orden': p.get('index', 0), 'derivados': i.get('derivatives', [])})
    return sorted(r, key=lambda x: x['orden'])


PROP = {'prop': 'videoinfo', 'viprop': 'url|size|mime|extmetadata|derivatives', 'viurlwidth': 1920}


def buscar(q, tipo):
    t = 'video' if tipo == 'clip' else 'bitmap'
    # primero lo que Commons ya tiene marcado como dominio público o CC0; si es poco, el resto filtrado por su licencia
    pide = lambda extra: _fichas(_api(generator='search', gsrnamespace=6, gsrlimit=50, gsrsearch=f'{q} filetype:{t}{extra}', **{**PROP, 'viurlwidth': 480}).get('query', {}).get('pages', []))
    hechas = pide(' haswbstatement:P6216=Q19652|P275=Q6938433')
    if len(hechas) < 6: hechas += [f for f in pide('') if f['archivo'] not in {x['archivo'] for x in hechas}]
    hechas = [f for f in hechas if (f['w'] or 0) >= (320 if tipo == 'clip' else 900)][:12]
    if not hechas: print(f'Nada de uso libre para «{q}». Prueba en inglés, con menos palabras o algo más general.'); return
    from PIL import Image, ImageDraw
    h = Image.new('RGB', (4 * 400, ((len(hechas) + 3) // 4) * 270), '#222'); d = ImageDraw.Draw(h)
    for i, f in enumerate(hechas):
        try: m = Image.open(io.BytesIO(_baja(f['mini'], 2))).convert('RGB'); m.thumbnail((390, 240)); h.paste(m, (i % 4 * 400 + 5, i // 4 * 270 + 25))
        except (SystemExit, OSError, TypeError): pass
        d.text((i % 4 * 400 + 8, i // 4 * 270 + 6), str(i + 1), fill='white')
        print(f"{i + 1}. {f['archivo']}  {f['w']}×{f['h']}{' ' + str(round(f['dura'])) + ' s' if f['dura'] else ''} · {f['licencia']} · {f['fecha']} · {f['texto']}")
    (TRABAJO / 'revision').mkdir(exist_ok=True); h.save(TRABAJO / 'revision/material.jpg', quality=82); print('Míralos en revision/material.jpg')


def bajar(nombre, archivo, desde, dura):
    if not re.fullmatch(r'[a-z0-9_-]{1,40}', nombre): sys.exit('ERROR: --nombre solo admite minúsculas, números, - y _')
    if not archivo.startswith('File:'): archivo = f'File:{archivo}'
    f = _fichas(_api(titles=archivo, **PROP).get('query', {}).get('pages', []))
    if not f: sys.exit('ERROR: ese archivo no existe o no es de dominio público / CC0: elige otro')
    f = f[0]; d = TRABAJO / 'material'; d.mkdir(exist_ok=True); indice = d / 'fuentes.json'; todo = json.loads(indice.read_text(encoding='utf8')) if indice.exists() else {}
    base = {'origen': f['archivo'], 'licencia': f['licencia'], 'texto': f['texto'], 'fecha': f['fecha']}
    if (f['mime'] or '').startswith('video'):
        c = d / nombre; shutil.rmtree(c, ignore_errors=True); c.mkdir(); dura = min(max(1, dura), 12)
        v = sorted([x for x in f['derivados'] if x.get('src', '').startswith('https://') and (x.get('height') or 0) and x['type'].startswith('video/webm')], key=lambda x: abs((x.get('height') or 0) - 720)); url = v[0]['src'] if v else f['url']
        r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-user_agent', AGENTE['User-Agent'], '-ss', str(max(0, desde)), '-t', str(dura), '-i', url, '-vf', f"fps={FPS},scale='min(1280,iw)':-2", '-q:v', '4', str(c / '%04d.jpg')], capture_output=True, text=True, errors='replace')
        n = len(list(c.glob('*.jpg')))
        if r.returncode or n < 3: sys.exit(f'ERROR: no se pudo leer el clip desde {desde} s: {r.stderr[-300:]}')
        from PIL import Image
        w, h = Image.open(c / '0001.jpg').size; todo[nombre] = {'tipo': 'clip', 'carpeta': nombre, 'n': n, 'fps': FPS, 'w': w, 'h': h, **base}
    else:
        from PIL import Image
        m = Image.open(io.BytesIO(_baja(f['mini'] or f['url']))).convert('RGB'); m.thumbnail((2200, 2200)); m.save(d / f'{nombre}.jpg', quality=90); todo[nombre] = {'tipo': 'foto', 'archivo': f'{nombre}.jpg', 'w': m.width, 'h': m.height, **base}
    indice.write_text(json.dumps(todo, ensure_ascii=False, indent=1), encoding='utf8'); print(f"material/{nombre}: {todo[nombre]['tipo']} {todo[nombre]['w']}×{todo[nombre]['h']} · {f['licencia']} · {f['texto']}")


def main(o):
    if o.buscar: buscar(o.buscar, o.tipo)
    elif o.nombre and o.archivo: bajar(o.nombre, o.archivo, o.desde, o.dura)
    else: sys.exit('ERROR: usa --buscar "palabras", o --nombre y --archivo')
