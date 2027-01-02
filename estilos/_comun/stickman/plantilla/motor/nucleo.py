"""Voz, tiempos, render, mezcla, doblaje y entrega comunes a los estilos Stickman. Se llama desde motor.py."""
import argparse, asyncio, hashlib, importlib, json, math, os, re, shutil, subprocess, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

MOTOR = Path(__file__).resolve().parent; TRABAJO = MOTOR.parent
sys.path.insert(0, str(MOTOR)); sys.path.append(str(TRABAJO))      # lo de la carpeta del vídeo, al final: nunca tapa una librería
FORMATOS = ('horizontal', 'vertical')
FPS = json.loads((MOTOR / 'config.json').read_text(encoding='utf8')).get('fps', 30) if (MOTOR / 'config.json').exists() else 30
TAM = {'horizontal': (1920, 1080), 'vertical': (1080, 1920)}
COLA = 1.2       # segundos de cierre tras la última palabra
# «tono» de una línea del guion: (ritmo %, tono Hz, volumen %) que se suman a la voz elegida.
TONOS = {'tension': (-9, -7, 0), 'susurro': (-12, -10, -28), 'energia': (12, 9, 8), 'triste': (-14, -8, -8), 'epico': (-4, -12, 10), 'ironia': (2, 6, 0)}
RITMO = {'tranquilo': 0, 'normal': 8, 'rapido': 18}
SIN_ESPACIOS = ('ja',)


def leer(rel): return json.loads((TRABAJO / rel).read_text(encoding='utf8'))
def guardar(rel, x):
    f = TRABAJO / rel; f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf8')
def config(): return leer('motor/config.json')
def opciones(): return leer('umbra_opciones.json')
def elegidos(): return [f for f in FORMATOS if opciones()['formatos'][f]]
def narrado(): return opciones()['estilo'].get('narracion', 'si') == 'si'
def objetivo(f): return float(opciones()['estilo']['duracion' if f == 'horizontal' else 'duracion_short'])
def skill(): return Path(config()['skill'])
def fallo(m): sys.exit(f'ERROR: {m}')
def ff(*a, entrada=None):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'error', '-y', *map(str, a)], capture_output=True, text=True, encoding='utf8', errors='replace')
    if r.returncode: fallo(f'ffmpeg: {r.stderr[-1500:]}')
def medir(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True)
    if r.returncode: fallo(f'ffprobe no lee {f}')
    return float(r.stdout.strip())


# ---------- preparar ----------
def raiz_umbra(estilo): scripts = os.environ.get('UMBRA_SCRIPTS'); return Path(scripts).parents[2] if scripts else estilo.parents[1]
def preparar_web(estilo):
    comun = estilo.parent / '_comun/biblioteca'
    if not (raiz_umbra(estilo) / 'node_modules/playwright-core').exists(): fallo('faltan librerías de Umbra: cierra Umbra y ábrela con iniciar.cmd, o ejecuta «npm install» en su carpeta')
    shutil.copytree(comun / 'web', MOTOR / 'web', dirs_exist_ok=True); [shutil.copy2(comun / f, MOTOR) for f in ('kit.py', 'material.py')]; shutil.copy2(comun / 'LICENCIA-MIT.txt', MOTOR / 'web')
    for f in ('estilo.js', 'estilo.css'): shutil.copy2(estilo / f, MOTOR / 'web')
    for f in ('ESTILO.md', 'ejemplo_escenas.js'): shutil.copy2(estilo / f, TRABAJO)


def preparar(o):
    estilo = Path(o.estilo).resolve(); datos = Path(os.environ['STICKMAN_DATOS']); sk = datos / 'skills/stickman/directing-stickman-videos'
    if not (sk / 'SKILL.md').exists(): fallo('falta la skill: python scripts/instalar_stickman.py')
    guardar('motor/config.json', {'datos': str(datos), 'skill': str(sk), 'estilo': estilo.name, 'raiz': str(raiz_umbra(estilo)), 'fps': json.loads((estilo / 'estilo.json').read_text(encoding='utf8')).get('fps', 30)})
    if (estilo / 'estilo.js').exists(): preparar_web(estilo)      # estilos de la biblioteca: se dibujan en el navegador
    else:
        for f in ('kit.py', 'ESTILO.md', 'ejemplo_escenas.py'): shutil.copy2(estilo / f, (MOTOR if f == 'kit.py' else TRABAJO) / f)
        web = estilo.parent / '_comun/biblioteca/web'; shutil.copytree(web / 'fuentes', MOTOR / 'web/fuentes', dirs_exist_ok=True)      # lo que se pone encima en el editor
        for f in ('capa.js', 'capas.mjs', 'pagina.mjs'): shutil.copy2(web / f, MOTOR / 'web')
    if (estilo / 'mundo.py').exists():      # estilo con personajes 3D
        import estudio3d
        estudio3d.comprobar(); shutil.copy2(estilo / 'mundo.py', MOTOR)
    if (estilo / 'estilo_imagenes.json').exists(): shutil.copy2(estilo / 'estilo_imagenes.json', MOTOR)
    (TRABAJO / 'recursos.md').write_text(catalogar(sk), encoding='utf8')
    print('Proyecto preparado con', estilo.name)


def catalogar(sk):
    """Los sonidos disponibles: motor/catalogo.json para el editor y, para la IA, el texto de recursos.md."""
    import sonidos
    sonidos.hacer(MOTOR / 'sonidos')
    cat = json.loads((sk / 'assets/b-audio-library/catalog.json').read_text(encoding='utf8'))['assets']
    l = ['# Música y efectos disponibles', '', 'Todo con licencia CC0 o CC-BY; los créditos los escribe el motor.', '', '## Música (`musica` en guion.json)', '']
    ok = lambda a: a['license'].get('commercial_use') and a['license'].get('modifications_allowed') and (sk / 'assets/b-audio-library' / a['path']).exists()
    etq = lambda a: ', '.join(t for t in a.get('tags', []) if t.isascii())[:90]
    l += [f"- `{a['id']}` · {a['title']} · {a['duration']:.0f} s · {etq(a)}" for a in cat if a['id'].startswith('bgm-') and ok(a)]
    l += ['', '## Efectos (`EFECTOS` en escenas.py)', ''] + [f'- `{n}`: {q}' for n, q in sonidos.QUE.items()]; por = {}
    for a in cat:
        if not a['id'].startswith('bgm-') and ok(a) and a['duration'] <= 12: por.setdefault(a['category'], []).append(a)
    for c, v in sorted(por.items()): l.append(f'- **{c}**: ' + ', '.join(f"`{a['id']}` ({a['duration']:.1f} s)" for a in v[:24]))
    fichas = [{'id': n, 'titulo': q[:1].upper() + q[1:], 'dura': 0, 'tipo': 'efecto', 'grupo': 'Hechos por Umbra', 'ruta': f'motor/sonidos/{n}.wav'} for n, q in sonidos.QUE.items()]
    fichas += [{'id': a['id'], 'titulo': a['title'], 'dura': round(a['duration'], 1), 'tipo': 'musica' if a['id'].startswith('bgm-') else 'efecto', 'grupo': a['category'], 'ruta': str(sk / 'assets/b-audio-library' / a['path'])} for a in cat if ok(a)]
    guardar('motor/catalogo.json', fichas)      # lo ofrece el editor
    return '\n'.join(l) + '\n'


# ---------- guion y voz ----------
def guion():
    if not (TRABAJO / 'guion.json').exists(): fallo('falta guion.json')
    g = leer('guion.json')
    if not g.get('titulo'): fallo('guion.json: falta «titulo»')
    for f in elegidos():
        ls = (g.get(f) or {}).get('lineas')
        if not ls: fallo(f'guion.json: falta «{f}.lineas»')
        for i, x in enumerate(ls):
            if not str(x.get('texto', '')).strip(): fallo(f'guion.json: {f}, línea {i} sin texto')
            if x.get('tono') and x['tono'] not in TONOS: fallo(f"guion.json: {f}, línea {i}: el tono «{x['tono']}» no existe; hay: {', '.join(TONOS)}")
    return g


async def _tts(texto, voz, ritmo, mp3, tono=None):
    r, p, v = TONOS.get(tono, (0, 0, 0))
    if voz.startswith('clon-'):      # voz clonada del usuario: la fabrica Umbra (sin cambio de altura, que la deformaría)
        sys.path.insert(0, os.environ['UMBRA_SCRIPTS']); import umbra_clon
        try: return await asyncio.to_thread(umbra_clon.decir, texto, voz, ritmo + r, mp3, v)
        except RuntimeError as x: fallo(f'voz clonada: {x}')
    import edge_tts
    palabras = []; audio = bytearray()
    async for m in edge_tts.Communicate(texto, voz, rate=f'{ritmo + r:+d}%', pitch=f'{p:+d}Hz', volume=f'{v:+d}%', boundary='WordBoundary').stream():
        if m['type'] == 'audio': audio += m['data']
        elif m['type'] == 'WordBoundary': palabras.append([m['offset'] / 1e7, (m['offset'] + m['duration']) / 1e7, m['text']])
    if not audio: raise RuntimeError('sin audio')
    mp3.write_bytes(audio); return palabras


# El servicio de voces falla a ratos: se pasa varias veces por las frases que faltan, cada vez con más espera.
ESPERAS_VOZ = [int(x) for x in os.environ.get('UMBRA_ESPERAS_VOZ', '5,15,30').split(',')]


async def _insistir(voz, faltan, decir):
    """Dice todas las frases. Una que falla no para a las demás; solo se rinde si varias pasadas seguidas no sacan ninguna."""
    secas = 0; veces = 0; ultimo = None
    while faltan:
        bien = []; seguidos = 0; turno = asyncio.Semaphore(4)
        async def una(x):
            nonlocal seguidos, veces, ultimo
            async with turno:
                if seguidos >= 8: return      # esta pasada no va a ningún lado: mejor esperar
                veces += 1
                try: await decir(*x)
                except Exception as e: seguidos += 1; ultimo = e
                else: seguidos = 0; bien.append(x)
        await asyncio.gather(*[una(x) for x in faltan])
        faltan = [x for x in faltan if x not in bien]; secas = 0 if bien else secas + 1
        if not faltan: return
        if secas > len(ESPERAS_VOZ): fallo(f'VOZ_NO_RESPONDE {voz}: {veces} intentos. Frases por decir: {len(faltan)}. Último aviso del servicio: {ultimo}')
        print(f'La voz {voz} no responde bien, se insiste. Frases por decir: {len(faltan)}', flush=True)
        await asyncio.sleep(ESPERAS_VOZ[max(0, secas - 1)])


def hablar(frases, voz, ritmo, tonos=None):
    """[(wav, duración, palabras)] de cada frase, sin silencios en los extremos. Se guarda en caché por texto, voz y ritmo."""
    cache = TRABAJO / 'voz/cache'; cache.mkdir(parents=True, exist_ok=True)
    tonos = list(tonos or [None] * len(frases)); claves = [hashlib.sha1((f'2|{voz}|{ritmo}|{t}' + (f'|{q}{TONOS[q]}' if q else '')).encode()).hexdigest()[:16] for t, q in zip(frases, tonos)]
    async def decir(k, t, q):
        w = await _tts(t, voz, ritmo, cache / f'{k}.mp3', q)
        (cache / f'{k}.json').write_text(json.dumps(w, ensure_ascii=False), encoding='utf8')
    faltan = [(k, t, q) for k, (t, q) in dict(zip(claves, zip(frases, tonos))).items() if not (cache / f'{k}.json').exists()]
    asyncio.run(_insistir(voz, faltan, decir)); r = []
    for t, k in zip(frases, claves):
        w = json.loads((cache / f'{k}.json').read_text(encoding='utf8')); wav = cache / f'{k}.wav'
        total = medir(cache / f'{k}.mp3')
        a = max(0, (w[0][0] if w else 0) - .02); b = min(total, (w[-1][1] if w else total) + .22)
        if not wav.exists(): ff('-i', cache / f'{k}.mp3', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-ar', 48000, '-ac', 1, wav)
        r.append((wav, b - a, [[round(x - a, 3), round(y - a, 3), z] for x, y, z in w]))
    return r


def lectura(texto):
    """Sin narrador: tiempo de lectura de cada línea, repartido entre sus palabras."""
    d = max(1.5, len(texto) / 15); return None, d, repartir(texto, 0, d)


def repartir(texto, a, b):
    ps = texto.split(); n = sum(len(p) + 1 for p in ps); w = []
    for p in ps: e = (b - a) * (len(p) + 1) / n; w.append([round(a, 3), round(a + e, 3), p]); a += e
    return w


def trocear(l, maximo, idioma):
    """Subtítulos de una línea: grupos de palabras que caben en «maximo», cortando antes en la puntuación."""
    ps = l['texto'].split()
    if idioma in SIN_ESPACIOS or len(ps) == 1 and len(l['texto']) > maximo:
        ps = [x for x in re.findall(rf'.{{1,{maximo}}}', l['texto'])]; juntar = ''
    else: juntar = ' '
    grupos = [[]]
    for p in ps:
        ya = juntar.join(grupos[-1])
        if grupos[-1] and (len(ya) + len(p) + len(juntar) > maximo or (len(ya) > maximo * .45 and ya[-1] in '.,;:!?…。、！？')): grupos.append([])
        grupos[-1].append(p)
    # Sin una palabra suelta al final, si cabe repartir.
    if len(grupos) > 1 and len(grupos[-1]) == 1 and len(grupos[-2]) > 2 and len(juntar.join(grupos[-2][-1:] + grupos[-1])) <= maximo: grupos[-1].insert(0, grupos[-2].pop())
    w = l['palabras']; n = sum(len(p) for g in grupos for p in g); hechos = 0; r = []
    for g in grupos:
        a = w[min(len(w) - 1, round(hechos / n * len(w)))][0] if w and hechos else l['inicio']
        ini = []
        for p in g: ini.append(w[min(len(w) - 1, round(hechos / n * len(w)))][0] if w and hechos else l['inicio']); hechos += len(p)
        if w and len(w) == sum(map(len, grupos)): k = sum(len(x['tiempos']) for x in r); ini = [x[0] for x in w[k:k + len(g)]]; a = ini[0] if k else a
        r.append({'inicio': round(a, 3), 'fin': 0, 'texto': juntar.join(g), 'destacar': l.get('destacar', []), 'tiempos': [round(x, 3) for x in ini]})
    for a, b in zip(r, r[1:]): a['fin'] = b['inicio']
    r[-1]['fin'] = round(l['fin'] + .3, 3); return r


def subtitular(lineas, f, idioma):
    import kit
    maximo = round(kit.MAX_SUB[f] * (.45 if idioma in SIN_ESPACIOS else 1)); subs = [s for l in lineas for s in trocear(l, maximo, idioma)]
    for a, b in zip(subs, subs[1:]): a['fin'] = b['inicio'] if b['inicio'] - a['fin'] < 1 else a['fin']   # sin parpadeo en pausas cortas
    return subs


def montar_voz(lineas, trozos, destino, dur):
    """Coloca cada frase en su inicio: una pista WAV de la duración del vídeo."""
    import numpy as np, wave
    pista = np.zeros(int(dur * 48000) + 1, dtype=np.float32)
    for ini, wav in trozos:
        with wave.open(str(wav)) as h: x = np.frombuffer(h.readframes(h.getnframes()), dtype=np.int16).astype(np.float32)
        a = int(ini * 48000); x = x[:max(0, len(pista) - a)]; pista[a:a + len(x)] += x
    destino.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(destino), 'wb') as h: h.setnchannels(1); h.setsampwidth(2); h.setframerate(48000); h.writeframes(np.clip(pista, -32768, 32767).astype(np.int16).tobytes())


def voz(o):
    g, op = guion(), opciones(); doc = [f"# {g['titulo']}", '']; avisos = []
    if g.get('resumen'): doc += [g['resumen'], '']
    for f in elegidos():
        ls, meta = g[f]['lineas'], objetivo(f); base = RITMO[op['estilo'].get('ritmo', 'normal')]
        pausas = [max(0, float(x.get('pausa', .4))) for x in ls]
        def intentar(r):
            h = hablar([x['texto'] for x in ls], op['voz'], r, [x.get('tono') for x in ls]) if narrado() else [lectura(x['texto']) for x in ls]
            return h, sum(d for _, d, _ in h) + .4 + COLA
        h, hablado = intentar(base); total = hablado + sum(pausas[:-1])
        if narrado() and abs(total / meta - 1) > .06:
            # Un ajuste pequeño del ritmo (±8 %) para acercarse a la duración elegida.
            aj = max(-8, min(8, round((hablado / max(5, meta - sum(pausas[:-1])) - 1) * 100)))
            if aj: h, hablado = intentar(base + aj)
        libre = meta - hablado; suma = sum(pausas[:-1])
        if suma: k = max(.8 if narrado() else .4, min(2.2 if narrado() else 4, libre / suma)); pausas = [p * k for p in pausas]
        t = .4; out = []; trozos = []
        for x, (wav, d, w), p in zip(ls, h, pausas):
            l = {'texto': x['texto'], 'inicio': round(t, 3), 'fin': round(t + d - (.2 if wav else 0), 3), 'palabras': [[round(a + t, 3), round(b + t, 3), z] for a, b, z in w], 'destacar': x.get('destacar', [])}
            out.append(l); trozos.append((t, wav)); t += d + p
        dur = math.ceil((t - pausas[-1] + COLA) * FPS) / FPS
        subs = subtitular(out, f, op['idioma'])
        guardar(f'voz/tiempos_{f}.json', {'duracion': dur, 'lineas': out, 'subtitulos': subs})
        pista = TRABAJO / f'voz/voz_{f}.wav'
        if narrado(): montar_voz(out, trozos, pista, dur)
        elif pista.exists(): pista.unlink()
        desvio = dur / meta - 1
        doc += [f"## {'Vídeo horizontal 16:9' if f == 'horizontal' else 'Short vertical 9:16'} · {dur:.1f} s (pediste {meta:.0f} s)", '', '| Tiempo | Se dice | Se ve |' if narrado() else '| Tiempo | Texto en pantalla | Se ve |', '|---|---|---|']
        cel = lambda s: str(s or '').replace('|', '/').replace('\n', ' ')
        doc += [f"| {l['inicio']:.1f}–{l['fin']:.1f} s | {cel(l['texto'])} | {cel(x.get('dibujo'))} |" for l, x in zip(out, ls)] + ['']
        print(f'{f}: {dur:.1f} s (objetivo {meta:.0f} s, {desvio:+.0%})')
        if abs(desvio) > .12: avisos.append(f"{f}: dura {dur:.1f} s y pediste {meta:.0f} s. {'Recorta' if desvio > 0 else 'Alarga'} el texto un {abs(desvio):.0%}.")
    if (TRABAJO / 'personajes.json').exists():
        papel = {'protagonista': 'protagonista', 'presentador': 'presenta', 'puntual': 'apariciones puntuales'}
        doc += ['## Personajes', ''] + [re.sub(r'(; (piel|pelaje|ojos))? #[0-9a-f]{6}', '', f"- **{x['nombre']}**{' (' + papel[x['papel']] + ')' if x['papel'] in papel else ''}. {x['como']}{' No puede faltar: ' + x['siempre'] if x['siempre'] else ''}".replace('\n', ' ')) for x in leer('personajes.json')['personajes'].values()] + ['']
    if g.get('fuentes'): doc += ['## Fuentes de los datos', ''] + [f'- {x}' for x in g['fuentes']] + ['']
    if g.get('dudas'): doc += ['## Preguntas para ti', ''] + [f'- {x}' for x in g['dudas']] + ['']
    if avisos: doc += ['## Avisos', ''] + [f'- {x}' for x in avisos] + ['']; print('AVISO:', *avisos, sep='\n  ')
    (TRABAJO / 'guion_para_aprobar.md').write_text('\n'.join(doc), encoding='utf8')


# ---------- imagen ----------
def cargar_escenas():
    kit = importlib.import_module('kit')
    if not hasattr(kit, 'filmar') and not (TRABAJO / 'escenas.py').exists(): fallo('falta escenas.py')
    if hasattr(kit, 'Escenas'): return kit, kit.Escenas()      # biblioteca (escenas.js) y 3D: escenas.py se ejecuta dentro de Blender
    esc = importlib.import_module('escenas')
    if not callable(getattr(esc, 'dibujar', None)): fallo('escenas.py debe definir dibujar(im, t, formato)')
    return kit, esc


def fotograma(kit, esc, t, f, tam):
    im = kit.lienzo(f, tam); r = esc.dibujar(im, t, f); im = r if r is not None else im
    M = montaje(f); s = next((x for x in subtitulos(f) if x['inicio'] <= t + 1e-6 < x['fin']), None) if M.con_subtitulos() else None
    im = kit.acabar(im, t, f, tam, s)
    if im.size != tam or im.mode != 'RGB': raise ValueError(f'el fotograma mide {im.size} {im.mode}; se esperaba {tam} RGB')
    return im


@lru_cache(maxsize=4)
def montaje(f):
    """Lo que la persona cambió en el editor (montaje.py)."""
    from montaje import Montaje
    return Montaje(sys.modules[__name__], f)


@lru_cache(maxsize=8)
def _subtitulos(f, c):
    ls = montaje(f).subtitulos(leer(f'voz/subtitulos_{f}_{c}.json') if c else None)
    for s in ls:
        if 'tiempos' not in s: s['tiempos'] = [x[0] for x in repartir(s['texto'], s['inicio'], s['fin'])]      # texto cambiado en el editor
    return ls
def subtitulos(f): return _subtitulos(f, os.environ.get('STICKMAN_IDIOMA'))      # sin narrador, cada idioma tiene su vídeo con los suyos


def tam_de(f, calidad): w, h = TAM[f]; return (w, h) if calidad == 'alta' else (w // 2, h // 2)


def tramo(a):
    from PIL import Image
    f, calidad, ini, fin, destino, *plan = a; cuadros, cual, capas = plan[0] if plan else (None, None, None); tam = tam_de(f, calidad); kit, esc = cargar_escenas()
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{tam[0]}x{tam[1]}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-threads', '2',
                          '-crf', '16' if calidad == 'alta' else '22', '-preset', 'medium' if calidad == 'alta' else 'veryfast', *(['-bf', '0'] if calidad == 'baja' else []), '-pix_fmt', 'yuv420p', destino], stdin=subprocess.PIPE)
    n = ini
    try:
        for i in range(ini, fin):
            n = cuadros[i] if cuadros else i; im = fotograma(kit, esc, n / FPS, f, tam); c = capas[cual[i]] if cuadros else None
            if c: c = Image.open(c).convert('RGBA'); im.paste(c, (0, 0), c)
            p.stdin.write(im.tobytes())
    except Exception as x:
        import traceback
        p.kill(); raise RuntimeError(f'escenas.py falla en el segundo {n / FPS:.2f} ({f}): {x}\n{traceback.format_exc()[-1500:]}') from None
    p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg no pudo codificar un tramo')
    return fin - ini


def hoja(o):
    from PIL import Image, ImageDraw
    from tiempos import cargar
    f = o.formato or elegidos()[0]; T = cargar(f); kit, esc = cargar_escenas(); tam = tam_de(f, 'baja')
    ts = [float(x) for x in o.t.split(',')] if o.t else [T.duracion * (i + .5) / 12 for i in range(12)] if not hasattr(kit, 'rodar') else [T.duracion * (i + .5) / 24 for i in range(24)]
    for t in ts:
        if not 0 <= t <= T.duracion: fallo(f'--t {t}: el vídeo dura {T.duracion:.1f} s')
    if hasattr(kit, 'rodar'): kit.rodar(f, tam, sorted({round(t * FPS) for t in ts}), revisar=not o.t)
    w = 480 if f == 'horizontal' else 270; h = w * tam[1] // tam[0]; col = (3 if len(ts) <= 12 else 4) if f == 'horizontal' else 6
    out = Image.new('RGB', (col * w, math.ceil(len(ts) / col) * h), 'gray')
    listas = kit.capturar(f, ts) if hasattr(kit, 'capturar') else None
    for i, t in enumerate(ts):
        m = (listas[i] if listas else fotograma(kit, esc, t, f, tam)).resize((w, h), Image.Resampling.LANCZOS); d = ImageDraw.Draw(m)
        d.rectangle((0, 0, 52, 13), fill='black'); d.text((3, 1), f'{t:.2f} s', fill='yellow'); out.paste(m, (i % col * w, i // col * h))
    d = TRABAJO / 'revision'; d.mkdir(exist_ok=True); out.save(d / f'hoja_{f}.png'); print(f'revision/hoja_{f}.png')
    for x in (kit.avisos(f) if hasattr(kit, 'avisos') else []): print('AVISO:', x)
    for n, x in getattr(kit, 'AVISOS', {}).items(): print(f'AVISO: «{n}» se amplía {x:.1f} veces en el vídeo final y puede verse borroso: baja su tamaño o el zoom, o usa una imagen más cercana (busto)')


# ---------- sonido ----------
def catalogo(): return {a['id']: a for a in json.loads((skill() / 'assets/b-audio-library/catalog.json').read_text(encoding='utf8'))['assets']}


def recurso(cat, i):
    if i.startswith('propio:'): return TRABAJO / 'edicion/sonidos' / Path(i[7:]).name      # subido por la persona en el editor
    if (MOTOR / f'sonidos/{i}.wav').exists(): return MOTOR / f'sonidos/{i}.wav'
    a = cat.get(i)
    if not a: fallo(f'«{i}» no está en recursos.md')
    return skill() / 'assets/b-audio-library' / a['path']


def musica_de(esc, f): m = getattr(esc, 'MUSICA', None); return m.get(f) if m else None
def efectos_de(esc, f): e = getattr(esc, 'EFECTOS', {}); return e.get(f, []) if hasattr(e, 'get') else e


def ambientes_de(esc, f): a = getattr(esc, 'AMBIENTE', None); return (a.get(f) or []) if a else []


def pista_efectos(ef, cat, dur, destino):
    """Todos los efectos en un solo WAV estéreo: caben cientos (pasos, alas…) y cada uno cae un poco a un lado."""
    import numpy as np, wave
    pista = np.zeros((int(dur * 48000) + 1, 2), dtype=np.float32); hechos = {}
    for k, (t, i, vol) in enumerate(ef):
        if not 0 <= t < dur: fallo(f'EFECTOS: {i} en {t:.2f} s queda fuera del vídeo ({dur:.1f} s)')
        if i not in hechos:
            r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(recurso(cat, i)), '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], capture_output=True)
            if r.returncode: fallo(f'no se puede leer el efecto {i}: {r.stderr[-300:]}')
            hechos[i] = np.frombuffer(r.stdout, dtype=np.float32).reshape(-1, 2)
        a = int(t * 48000); x = hechos[i][:max(0, len(pista) - a)]; p = .28 * math.sin(k * 2.4) * (.4 if vol > .45 else 1); pista[a:a + len(x)] += x * max(0, min(1, vol)) * np.float32([1 - p, 1 + p])
    destino.parent.mkdir(parents=True, exist_ok=True); m = float(np.abs(pista).max()); pista = np.tanh(pista * .9) / .9 if m > 1 else pista
    with wave.open(str(destino), 'wb') as h: h.setnchannels(2); h.setsampwidth(2); h.setframerate(48000); h.writeframes((np.clip(pista, -1, 1) * 32000).astype(np.int16).tobytes())
    return destino


def mezclar(f, pista_voz, destino, dur):
    """Voz a -16 LUFS, música por debajo (baja cuando se habla) y efectos de escenas.py, con lo cambiado en el editor. «dur» es la del original; la mezcla dura lo que el montaje."""
    destino.parent.mkdir(parents=True, exist_ok=True); g, op, cat = guion(), opciones(), catalogo(); _, esc = cargar_escenas(); ent = []; fil = []; suma = []
    M = montaje(f); dur = M.duracion; hablada = destino.with_name(destino.stem + '_voz.wav'); propia = M.d.get('musica') is not None
    nivel = {'suave': -30, 'presente': -25}.get(op['estilo'].get('musica', 'suave'), -30 if M.d.get('musica') else None); tramos = M.musica(musica_de(esc, f)) if nivel is not None else None
    if propia and not tramos: nivel = None
    def entrada(*a): ent.extend(map(str, a)); return sum(1 for x in ent if x == '-i') - 1
    if pista_voz:
        nivelar = 'loudnorm=I=-16:TP=-2:LRA=9,aresample=48000,pan=stereo|c0=c0|c1=c0'
        if M.cambia_voz(): ff('-i', pista_voz, '-af', nivelar, '-ar', 48000, hablada); M.voz(hablada); pista_voz, nivelar = hablada, 'anull'
        n = entrada('-i', pista_voz); fil.append(f'[{n}:a]{nivelar},apad=whole_dur={dur},asplit[v][vk]'); suma.append('[v]')
    if nivel is not None:
        fin = '[mk]' if pista_voz else '[m]'; lufs = nivel if pista_voz else nivel + 8
        if tramos:                                   # varias músicas y silencios, elegidos en escenas.py
            for j, (a, b, i, vol) in enumerate(tramos):
                b = min(b, dur); x0, x1 = (.6, 1.2) if propia else (.08, .12)      # los de la persona entran y salen suaves
                if not 0 <= a < b: fallo(f'MUSICA: el tramo {i} ({a:.2f}–{b:.2f} s) no es válido')
                n = entrada('-stream_loop', -1, '-i', recurso(cat, i)); fil.append(f'[{n}:a]atrim=0:{b - a:.3f},asetpts=PTS-STARTPTS,aformat=channel_layouts=stereo,loudnorm=I={lufs}:TP=-4,aresample=48000,volume={max(0, min(2, vol))},afade=t=in:d={x0},afade=t=out:st={max(0, b - a - (1.2 if b > dur - .1 else x1)):.3f}:d={1.2 if b > dur - .1 else x1},adelay={round(a * 1000)}:all=1[m{j}]')
            fil.append(''.join(f'[m{j}]' for j in range(len(tramos))) + f'amix=inputs={len(tramos)}:normalize=0:duration=longest{fin}')
        else:
            if not g.get('musica'): fallo('guion.json: falta «musica» (un id de recursos.md)')
            n = entrada('-stream_loop', -1, '-i', recurso(cat, g['musica'])); fil.append(f'[{n}:a]atrim=0:{dur},aformat=channel_layouts=stereo,loudnorm=I={lufs}:TP=-4,aresample=48000,afade=t=in:d=0.6,afade=t=out:st={max(0, dur - 1.8):.3f}:d=1.8{fin}')
        if pista_voz: fil.append('[mk][vk]sidechaincompress=threshold=0.03:ratio=3:attack=30:release=500[m]')
        suma.append('[m]')
    elif pista_voz: fil.append('[vk]anullsink')
    for k, (a, b, i, lufs) in enumerate(M.ambiente(ambientes_de(esc, f))):       # el sonido del lugar, siempre muy por debajo
        b = min(b, dur); n = entrada('-stream_loop', -1, '-i', recurso(cat, i)); fil.append(f'[{n}:a]atrim=0:{b - a:.3f},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,loudnorm=I={lufs}:TP=-9,aresample=48000,afade=t=in:d=0.2,afade=t=out:st={max(0, b - a - .25):.3f}:d=0.25,adelay={round(a * 1000)}:all=1[b{k}]'); suma.append(f'[b{k}]')
    ef = M.efectos(efectos_de(esc, f)); wav = destino.with_name(destino.stem + '_efectos.wav')
    if ef: n = entrada('-i', pista_efectos(ef, cat, dur, wav)); suma.append(f'[{n}:a]')
    if not suma: entrada('-f', 'lavfi', '-t', dur, '-i', 'anullsrc=r=48000:cl=stereo'); fil.append('[0:a]anull[z]'); suma.append('[z]')
    fil.append(f"{''.join(suma)}amix=inputs={len(suma)}:normalize=0:duration=longest,apad=whole_dur={dur},atrim=0:{dur},alimiter=limit=0.89:level=0[a]")
    ff(*ent, '-filter_complex', ';'.join(fil), '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', '-ar', 48000, destino); wav.unlink(missing_ok=True); hablada.unlink(missing_ok=True)


def nombre_video(f, calidad): return f"out/{'video' if f == 'horizontal' else 'short'}{'_baja' if calidad == 'baja' else ''}.mp4"


def render(o):
    if o.calidad == 'alta': return hacer_video(o.formato, 'alta', nombre_video(o.formato, 'alta'))
    prueba(o.formato)


def retocar(o):
    if o.rangos == 'nada': r = []
    elif o.rangos: r = [tuple(float(y) for y in x.split('-')) for x in o.rangos.split(',')]
    elif o.desde is None or o.hasta is None: fallo('retocar: pon --desde y --hasta, o --rangos 3-5,8-9')
    else: r = [(o.desde, o.hasta)]
    prueba(o.formato, 'rangos', r, comparar=o.comparar)


def montar(o): prueba(o.formato, 'montar', solo_sonido=o.solo_sonido)
def volver(o): prueba(o.formato, 'volver')


def prueba(f, que='entera', rangos=None, comparar=False, solo_sonido=False):
    """La prueba en baja, por piezas (edicion.py): entera, unos rangos de segundos, solo el montaje o volver atrás."""
    import edicion
    from tiempos import cargar
    kit, _ = cargar_escenas(); dur = cargar(f).duracion; n = round(dur * FPS); salida = nombre_video(f, 'baja'); yo = sys.modules[__name__]
    if que == 'entera': edicion.entera(yo, f, n, salida)
    elif que == 'rangos': edicion.rangos(yo, f, rangos, n, salida, comparar)
    elif que == 'volver': edicion.al_dia(yo, f, n); edicion.volver(yo, f, n, salida)
    else: edicion.al_dia(yo, f, n); edicion.montar(yo, f, n, salida, solo_sonido=solo_sonido)
    if hasattr(kit, 'rodar'): kit.recoger(f, tam_de(f, 'baja'))
    print(salida, f'{dur:.1f} s')


def hilos(): return max(1, min(8, (os.cpu_count() or 2) // 3))


def por_tramos(tareas):
    """Dibuja a la vez varios trozos: [(formato, calidad, primero, último + 1, archivo)]."""
    f, cal = tareas[0][:2]; n = sum(t[3] - t[2] for t in tareas); hechos = 0
    try:
        with ProcessPoolExecutor(min(len(tareas), hilos())) as ex:
            for r in ex.map(tramo, tareas): hechos += r; print(f'{f} {cal}: {hechos}/{n} fotogramas', flush=True)
    except RuntimeError as x: fallo(x)


def en_trozos(f, cal, n, tmp, plan):
    paso = max(FPS * 2, math.ceil(n / (hilos() * 2))); tareas = [(f, cal, a, min(n, a + paso), str(tmp / f'{a:06d}.mp4'), *plan) for a in range(0, n, paso)]; por_tramos(tareas)
    lista = tmp / 'lista.txt'; lista.write_text(''.join(f"file '{Path(t[4]).name}'\n" for t in tareas), encoding='utf8')
    ff('-f', 'concat', '-safe', 0, '-i', lista, '-c', 'copy', tmp / 'imagen.mp4')


def hacer_video(f, cal, salida):
    from tiempos import cargar
    kit, _ = cargar_escenas(); dur = cargar(f).duracion; tam = tam_de(f, cal); M = montaje(f); cuadros = M.cuadros
    if hasattr(kit, 'rodar'): kit.rodar(f, tam, sorted(cuadros), muestras=20)
    tmp = TRABAJO / f'out/tmp_{f}_{cal}'; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(parents=True)
    if hasattr(kit, 'filmar'): kit.filmar(f, cal, cuadros, tmp / 'imagen.mp4', subtitulos(f) if M.con_subtitulos() else [], M.encima())
    else:
        plan = []
        if M.d:
            import edicion
            capas, cual = M.capas([], cuadros); plan = [(cuadros, cual, [x and str(x) for x in edicion.dibujar_capas(sys.modules[__name__], f, cal, capas, tmp / 'capas')])]
        en_trozos(f, cal, len(cuadros), tmp, plan)
    pista = TRABAJO / f'voz/voz_{f}.wav'; mezclar(f, pista if narrado() else None, tmp / 'sonido.m4a', dur); dur = M.duracion
    (TRABAJO / salida).parent.mkdir(parents=True, exist_ok=True)
    ff('-i', tmp / 'imagen.mp4', '-i', tmp / 'sonido.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', dur, '-movflags', '+faststart', TRABAJO / salida)
    if hasattr(kit, 'rodar') and narrado(): kit.recoger(f, tam)     # sin narrador, los otros idiomas reutilizan la imagen
    shutil.rmtree(tmp); print(salida, f'{dur:.1f} s')


# ---------- imágenes del usuario ----------
def _imagenes(hacer):
    import imagenes
    try: hacer(imagenes)
    except imagenes.Mal as x: fallo(x)
def lista(o): _imagenes(lambda m: m.lista(skill(), elegidos(), max(1, int(sum(map(objetivo, elegidos())) / float(opciones()['estilo']['segundos_imagen']) + .5))))
def imagen(o): _imagenes(lambda m: m.imagen(o.id, o.archivo))
def muestrario(o): _imagenes(lambda m: m.muestrario())


# ---------- idiomas y entrega ----------
def srt(ls):
    def ts(t): ms = round(t * 1000); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
    return '\n'.join(f"{i + 1}\n{ts(l['inicio'])} --> {ts(l['fin'])}\n{l['texto']}\n" for i, l in enumerate(ls))


def traduccion(c):
    f = TRABAJO / f'traducciones/{c}.json'
    if not f.exists(): fallo(f'falta traducciones/{c}.json')
    return leer(f'traducciones/{c}.json')


def lineas_de(c, f):
    n = len(leer(f'voz/tiempos_{f}.json')['lineas']); ls = traduccion(c).get(f) or []
    if len(ls) != n or not all(isinstance(x, str) and x.strip() for x in ls): fallo(f'traducciones/{c}.json: «{f}» debe tener {n} frases, una por línea del guion (tiene {len(ls)})')
    return ls


def con_editadas(sub, c, f):
    """Los subtítulos de otro idioma con lo que la persona cambió en el editor: frases quitadas, movidas o con otro texto (traducciones/editadas.json)."""
    a = TRABAJO / 'traducciones/editadas.json'; e = (leer('traducciones/editadas.json').get(f) or {}) if a.exists() else {}; r = []
    for k, l in enumerate(sub):
        x = e.get(str(k), {})
        if x is None: continue
        if x.get('texto'):
            t = ((traduccion(c).get('subtitulos') or {}).get(f) or {}).get(str(k))
            if not t: fallo(f'traducciones/{c}.json: falta «subtitulos.{f}.{k}», el subtítulo que cambió la persona: «{x["texto"]}»')
            l = {**l, 'texto': t}
        r.append({**l, 'inicio': x.get('inicio', l['inicio']), 'fin': max(x.get('fin', l['fin']), x.get('inicio', l['inicio']) + .3)})
    return sorted(r, key=lambda l: l['inicio'])


def doblar(o):
    for c, i in opciones()['idiomas'].items():
        if i['principal']: continue
        for f in elegidos():
            if not (i[f] or i['subtitulos']): continue
            T = leer(f'voz/tiempos_{f}.json'); ls = lineas_de(c, f); orig = T['lineas']
            sub = [{'inicio': a['inicio'], 'fin': a['fin'], 'texto': t} for a, t in zip(orig, ls)]
            if i[f] and narrado():
                ritmo = RITMO[opciones()['estilo'].get('ritmo', 'normal')]; h = hablar(ls, i['voz'], ritmo, [x.get('tono') for x in guion()[f]['lineas']]); trozos = []
                for k, (wav, d, _) in enumerate(h):
                    hueco = (orig[k + 1]['inicio'] if k + 1 < len(orig) else T['duracion'] - .1) - orig[k]['inicio'] - .05
                    if d > hueco:
                        x = d / hueco
                        if x > 1.45: fallo(f'{c}, {f}, línea {k}: la traducción es demasiado larga ({d:.1f} s para {hueco:.1f} s). Acórtala: «{ls[k]}»')
                        rap = wav.with_name(f'{wav.stem}_{round(x * 1000)}.wav'); ff('-i', wav, '-af', f'atempo={x:.4f}', rap); wav, d = rap, d / x
                    trozos.append((orig[k]['inicio'], wav)); sub[k]['fin'] = round(orig[k]['inicio'] + d, 3)
                pista = TRABAJO / f'voz/voz_{f}_{c}.wav'; montar_voz(sub, trozos, pista, T['duracion'])
                mezclar(f, pista, TRABAJO / f"out/doblajes/{c}_{'video' if f == 'horizontal' else 'short'}.m4a", T['duracion']); print(f'Doblaje {c} {f} listo')
            sub = con_editadas(sub, c, f)
            if not narrado():
                for l in sub: l['palabras'] = repartir(l['texto'], l['inicio'], l['fin'])
                sub = subtitular(sub, f, c)
            guardar(f'voz/subtitulos_{f}_{c}.json', sub)
            if i[f] and not narrado():
                os.environ['STICKMAN_IDIOMA'] = c
                try: hacer_video(f, 'alta', f"out/idiomas/{c}_{'video' if f == 'horizontal' else 'short'}.mp4")
                finally: del os.environ['STICKMAN_IDIOMA']


def metadatos_txt(m, creditos):
    for k in ('titulo', 'descripcion', 'etiquetas'):
        if not m.get(k): fallo(f'metadatos: falta «{k}»')
    return f"TÍTULO\n{m['titulo']}\n\nDESCRIPCIÓN\n{m['descripcion']}\n\n{' '.join(m.get('hashtags', []))}\n\n{creditos}\n\nETIQUETAS\n{', '.join(m['etiquetas'])}\n"


def creditos():
    g, cat = guion(), catalogo(); _, esc = cargar_escenas(); con = opciones()['estilo'].get('musica') != 'no'; ids = []
    for f in elegidos(): ids += [x[2] for x in montaje(f).musica(None)] if montaje(f).d.get('musica') is not None else ([x[2] for x in musica_de(esc, f) or []] or [g['musica']] * bool(g.get('musica'))) * con + [x[1] for x in montaje(f).efectos(efectos_de(esc, f))] + [x[2] for x in ambientes_de(esc, f)]
    r = [cat[i]['license']['attribution'].split('\nLibrary copy')[0] for i in dict.fromkeys(ids) if i in cat and cat[i]['license'].get('attribution_required')]
    return '\n\n'.join((['Música y efectos (recortados y mezclados):'] + r) if r else [])


def empaquetar(o):
    op = opciones(); z = TRABAJO / 'out/Entrega_Final.zip'; cred = creditos(); m = leer('metadatos.json'); kit, _ = cargar_escenas(); corto = hasattr(kit, 'rodar')     # con subtítulos de pocas palabras, el .srt lleva la frase entera
    if corto: kit.recoger()
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as h:
        for c, i in op['idiomas'].items():
            for f in elegidos():
                n = 'video' if f == 'horizontal' else 'short'
                if i['principal']:
                    h.write(TRABAJO / nombre_video(f, 'alta'), f"{i['carpeta']}/{n}.mp4", zipfile.ZIP_STORED)
                    h.writestr(f"{i['carpeta']}/{n}.srt", srt(montaje(f).para_srt(leer(f'voz/tiempos_{f}.json')['lineas'] if corto and montaje(f).d.get('subtitulos') is None else subtitulos(f))))
                else:
                    if i[f] and narrado(): h.write(TRABAJO / f'out/doblajes/{c}_{n}.m4a', f"{i['carpeta']}/{n}_audio.m4a", zipfile.ZIP_STORED)
                    if i[f] and not narrado(): h.write(TRABAJO / f'out/idiomas/{c}_{n}.mp4', f"{i['carpeta']}/{n}.mp4", zipfile.ZIP_STORED)
                    if i['subtitulos']: h.writestr(f"{i['carpeta']}/{n}.srt", srt(montaje(f).para_srt(leer(f'voz/subtitulos_{f}_{c}.json'))))
            if i['metadatos']: h.writestr(f"{i['carpeta']}/metadatos.txt", metadatos_txt(m if i['principal'] else traduccion(c)['metadatos'], cred))
    print('out/Entrega_Final.zip', f'{z.stat().st_size / 1e6:.1f} MB')


def verificar(o):
    op = opciones(); mal = []; esperado = []
    for f in elegidos():
        v = TRABAJO / nombre_video(f, 'alta'); dur = montaje(f).duracion
        r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,duration', '-of', 'json', str(v)], capture_output=True, text=True)
        ss = {s['codec_type']: s for s in json.loads(r.stdout or '{}').get('streams', [])}
        if 'video' not in ss or 'audio' not in ss: mal.append(f'{v.name}: falta imagen o sonido'); continue
        if (ss['video']['width'], ss['video']['height']) != TAM[f]: mal.append(f'{v.name}: tamaño incorrecto')
        for k in ('video', 'audio'):
            if abs(float(ss[k]['duration']) - dur) > .15: mal.append(f"{v.name}: {k} dura {ss[k]['duration']} s y debía durar {dur:.2f}")
        d = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(v), '-f', 'null', '-'], capture_output=True, text=True)
        if d.returncode or d.stderr.strip(): mal.append(f'{v.name}: errores al decodificar: {d.stderr[-300:]}')
        n = 'video' if f == 'horizontal' else 'short'
        for c, i in op['idiomas'].items():
            if i['principal']: esperado += [f"{i['carpeta']}/{n}.mp4", f"{i['carpeta']}/{n}.srt"]
            else: esperado += [f"{i['carpeta']}/{n}{'_audio.m4a' if narrado() else '.mp4'}"] * bool(i[f]) + [f"{i['carpeta']}/{n}.srt"] * bool(i['subtitulos'])
    esperado += [f"{i['carpeta']}/metadatos.txt" for i in op['idiomas'].values() if i['metadatos']]
    with zipfile.ZipFile(TRABAJO / 'out/Entrega_Final.zip') as h:
        if h.testzip(): mal.append('el ZIP está dañado')
        mal += [f'falta en el ZIP: {x}' for x in esperado if x not in h.namelist()]
    if mal: fallo('la entrega no está bien:\n- ' + '\n- '.join(mal))
    print(f'Entrega verificada: {len(esperado)} archivos')


def material(o):
    try: import material as m
    except ImportError: fallo('este estilo no usa fotos ni clips reales')
    m.main(o)


def main():
    ap = argparse.ArgumentParser(); s = ap.add_subparsers(dest='orden', required=True)
    s.add_parser('preparar').add_argument('--estilo', required=True); s.add_parser('voz')
    h = s.add_parser('hoja'); h.add_argument('--formato', choices=FORMATOS); h.add_argument('--t')
    r = s.add_parser('render'); r.add_argument('--formato', choices=FORMATOS, required=True); r.add_argument('--calidad', choices=('baja', 'alta'), default='baja')
    q = s.add_parser('retocar'); q.add_argument('--formato', choices=FORMATOS, required=True); q.add_argument('--desde', type=float); q.add_argument('--hasta', type=float); q.add_argument('--rangos'); q.add_argument('--comparar', action='store_true')
    q = s.add_parser('montar'); q.add_argument('--formato', choices=FORMATOS, required=True); q.add_argument('--solo-sonido', action='store_true')
    q = s.add_parser('volver'); q.add_argument('--formato', choices=FORMATOS, required=True)
    m = s.add_parser('imagen'); m.add_argument('--id', required=True); m.add_argument('--archivo', required=True)
    w = s.add_parser('material'); w.add_argument('--buscar'); w.add_argument('--tipo', choices=('foto', 'clip'), default='foto'); w.add_argument('--nombre'); w.add_argument('--archivo'); w.add_argument('--desde', type=float, default=0); w.add_argument('--dura', type=float, default=6)
    for x in ('doblar', 'empaquetar', 'verificar', 'lista', 'muestrario'): s.add_parser(x)
    o = ap.parse_args(); globals()[o.orden](o)


if __name__ == '__main__': main()
