"""Voz clonada para los generadores de voz de los estilos: Umbra la fabrica y aquí se ajusta su velocidad y volumen.

  sys.path.insert(0, os.environ['UMBRA_SCRIPTS']); import umbra_clon
  if umbra_clon.es(voz): palabras = umbra_clon.decir(texto, voz, '+8%', destino)      # [[inicio, fin, palabra], …]
"""
import json, os, subprocess, urllib.error, urllib.request
from pathlib import Path


def es(voz): return str(voz).startswith('clon-')


def decir(texto, voz, ritmo, destino, volumen=0):
    """Escribe «destino» (mp3 o wav) y devuelve los tiempos de cada palabra. «ritmo»: '+8%' u 8; «volumen»: en %."""
    url = os.environ.get('UMBRA_URL', 'http://127.0.0.1:4317')
    pet = urllib.request.Request(f'{url}/api/clones/{voz}/decir', json.dumps({'texto': texto, 'idioma': _idioma()}).encode(), {'content-type': 'application/json'})
    try:
        with urllib.request.urlopen(pet, timeout=3600) as r: d = json.load(r)
    except urllib.error.HTTPError as e: raise RuntimeError(json.load(e).get('error') or str(e)) from None
    except urllib.error.URLError as e: raise RuntimeError(f'Umbra no responde en {url} y sin ella no hay voz clonada: {e.reason}') from None
    tempo = min(2, max(.5, 1 + int(str(ritmo).rstrip('%')) / 100))
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', d['ruta'], '-af', f'atempo={tempo:.3f},volume={1 + volumen / 100:.2f}', *(['-b:a', '192k'] if str(destino).endswith('.mp3') else []), str(destino)], capture_output=True, text=True, encoding='utf8', errors='replace')
    if r.returncode: raise RuntimeError(f'ffmpeg: {r.stderr[-400:]}')
    return [[a / tempo, b / tempo, p] for a, b, p in d['palabras']]


def _idioma():
    """El narrador habla el idioma principal del proyecto: umbra_opciones.json está en la carpeta de trabajo."""
    for d in (Path.cwd(), *Path.cwd().parents):
        if (d / 'umbra_opciones.json').exists(): return json.loads((d / 'umbra_opciones.json').read_text(encoding='utf8'))['idioma']
    return 'es'
