"""Editor para estilos que entregan el vídeo ya montado (Remotion, Blender o un bucle), sin rehacerlo: se parte el vídeo de prueba en piezas de un
segundo y encima se aplica el mismo montaje que en los demás estilos (edicion.py y montaje.py). Lo llama motor.py; «editor» de estilo.json dice dónde está todo.

  incorporar --formato F   parte la prueba recién hecha y la deja lista para el editor
  montar, retocar, volver  como en nucleo.py; «retocar» vuelve a renderizar con Remotion solo esos segundos
  entregar                 aplica el montaje al vídeo final y a todo lo que hay en el ZIP (doblajes, subtítulos, capítulos)

La «voz» es aquí todo el sonido original del vídeo: la voz y su música van juntas y no se pueden separar.
"""
import argparse, json, math, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from types import SimpleNamespace

import edicion, nucleo as N

E = N.config().get('editor', {}) if (N.MOTOR / 'config.json').exists() else {}
BUCLE = E.get('bucle'); T = N.TRABAJO
X264 = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
BT709 = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
fuente = None


def sonda(v):
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,nb_read_packets', '-of', 'json', str(v)], capture_output=True, text=True)
    s = {x['codec_type']: x for x in json.loads(r.stdout or '{}').get('streams', [])}
    if 'video' not in s or 'audio' not in s: N.fallo(f'a {Path(v).name} le falta la imagen o el sonido')
    x = s['video']; a, b = map(int, x['r_frame_rate'].split('/'))
    if abs(a / b - N.FPS) > .01: N.fallo(f'{Path(v).name} va a {a / b:.2f} fotogramas por segundo y se esperaban {N.FPS}')
    return int(x['width']), int(x['height']), int(x['nb_read_packets'])


# ---------- lo que nucleo.py y edicion.py preguntan a un estilo ----------
def partir(src, lista):
    """Corta un vídeo que empieza en el fotograma lista[0][0] en las piezas pedidas (seguidas)."""
    p = N.FPS * edicion.PASO; a, z, primero = lista[0][0], lista[-1][1], Path(lista[0][2])
    cortes = ['-segment_frames', ','.join(str(i) for i in range(p, z - a, p))] if len(lista) > 1 else ['-segment_time', 99999]
    N.ff('-i', src, '-an', '-vf', f'{BT709}null', *edicion.X264, '-g', p, '-keyint_min', p, '-sc_threshold', 0, '-f', 'segment', '-reset_timestamps', 1, '-segment_start_number', int(primero.stem), *cortes, primero.parent / '%05d.mp4')
    for i, f, v in lista: edicion.contar(N, Path(v), f - i)


def remotion(f): return E['remotion'][f] if 'remotion' in E else N.fallo('este estilo no se puede volver a dibujar por trozos')
def orden(x):
    if subprocess.run(x, shell=True, cwd=T).returncode: N.fallo(f'falló «{x}»')


def piezas(f, cal, lista):
    if fuente: return partir(fuente, lista)
    r = remotion(f); hechas = 0
    for x in r.get('antes', []): orden(x)
    for g in edicion.seguidas(int(Path(x[2]).stem) for x in lista):
        suyas = [x for x in lista if int(Path(x[2]).stem) in g]; v = T / 'out/edicion' / f / 'trozo_nuevo.mp4'
        orden(f"npx remotion render {r['composicion']} \"{v.relative_to(T).as_posix()}\" --frames={suyas[0][0]}-{suyas[-1][1] - 1} --scale={r.get('escala', 1)} --crf=20 --jpeg-quality=85 --concurrency=2")
        partir(v, suyas); v.unlink(); hechas += len(suyas); print(f'{f}: {hechas * N.FPS}/{len(lista) * N.FPS} fotogramas', flush=True)


def cuadros(f, ts):
    from PIL import Image
    r = remotion(f)
    with tempfile.TemporaryDirectory(prefix='umbra-') as t:
        x = subprocess.run(['node', str(N.MOTOR / 'cuadros.mjs'), r['composicion'], str(r.get('escala', 1)), t, *[str(round(s * N.FPS)) for s in ts]], cwd=T, stderr=subprocess.PIPE, text=True, encoding='utf8', errors='replace')
        if x.returncode: N.fallo(f'no se pudieron comparar los demás segundos: {x.stderr[-800:]}')
        return [Image.open(Path(t) / f'{i:05d}.png').convert('RGB') for i in range(len(ts))]


KIT = SimpleNamespace(filmar=None, piezas=piezas, cuadros=cuadros, TOPE=24, BASE={'externo': True, **({'cortes': False} if BUCLE else {}), **({} if 'remotion' in E else {'ia': False})})
_opciones = N.opciones
def opciones(): o = _opciones(); return {**o, 'estilo': {**(o.get('estilo') or {}), 'subtitulos': 'no', 'musica': 'no'}}
def tam_de(f, cal): return N.TAM[f] if cal == 'alta' else tuple(N.leer(f'voz/tiempos_{f}.json')['tam'])


def mezclar(f, sonido, destino, dur, bucle=False):
    """El sonido del vídeo con lo cambiado en el editor: volumen por frases, cortes, y la música y los efectos que se añaden. «bucle»: lo repite hasta «dur»."""
    destino = Path(destino); destino.parent.mkdir(parents=True, exist_ok=True); M = N.montaje(f); D = M.n / N.FPS; dur = dur if bucle else M.duracion; cat = N.catalogo()
    propio, wav = (destino.with_name(destino.stem + x) for x in ('_voz.wav', '_efectos.wav')); ent = ['-i', sonido]; fil = []; suma = ['[o]']; antes = ''
    if bucle: antes = f"aloop=loop=-1:size={round(N.medir(sonido) * 48000)},volume={(M.d.get('voz') or {}).get('vol', 1)},"
    elif M.cambia_voz(): N.ff('-i', sonido, '-ac', 2, '-ar', 48000, '-c:a', 'pcm_s16le', propio); M.voz(propio); ent = ['-i', propio]
    musica = M.musica(None) or []; efectos = M.efectos([])
    if bucle: musica = [(a, dur if b >= D - .1 else b, *x) for a, b, *x in musica]      # lo que llega al final de la prueba sigue hasta el final del vídeo
    fil.append(f"[0:a]{antes}aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur={dur},atrim=0:{dur}{',asplit[o][k]' if musica else '[o]'}")
    for j, (a, b, i, vol) in enumerate(musica):
        b = min(b, dur); ent += ['-stream_loop', -1, '-i', N.recurso(cat, i)]
        fil.append(f'[{j + 1}:a]atrim=0:{b - a:.3f},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-28:TP=-4,aresample=48000,volume={max(0, min(2, vol))},afade=t=in:d=0.6,afade=t=out:st={max(0, b - a - 1.2):.3f}:d=1.2,adelay={round(a * 1000)}:all=1[m{j}]')
    if musica:
        fil += [''.join(f'[m{j}]' for j in range(len(musica))) + f'amix=inputs={len(musica)}:normalize=0:duration=longest[mk]', '[k]anullsink' if bucle else '[mk][k]sidechaincompress=threshold=0.05:ratio=3:attack=30:release=500[m]']; suma.append('[mk]' if bucle else '[m]')
    if efectos: N.pista_efectos(efectos, cat, D if bucle else dur, wav); ent += ['-i', wav]; fil.append(f'[{len(musica) + 1}:a]anull[e]'); suma.append('[e]')
    # Sin nada añadido, el sonido original no pasa por el limitador.
    fil.append(f"{''.join(suma)}amix=inputs={len(suma)}:normalize=0:duration=longest,atrim=0:{dur},alimiter=limit=0.95:level=0[a]" if len(suma) > 1 else '[o]anull[a]')
    N.ff(*ent, '-filter_complex', ';'.join(fil), '-map', '[a]', '-ar', 48000, *(['-c:a', 'pcm_s16le'] if destino.suffix == '.wav' else ['-c:a', 'aac', '-b:a', '192k' if bucle or 'edicion' in destino.parts else '320k']), destino)
    propio.unlink(missing_ok=True); wav.unlink(missing_ok=True)


def nombre_video(f, cal): return E['final' if cal == 'alta' else 'prueba'][f]
def cargar_escenas(): return KIT, SimpleNamespace()
for x in (opciones, tam_de, mezclar, nombre_video, cargar_escenas): setattr(N, x.__name__, x)
N.narrado = lambda: True
N.guion = lambda: {'titulo': '', 'musica': None}


# ---------- órdenes ----------
def preparar(o):
    estilo = Path(o.estilo).resolve(); datos = Path(os.environ['STICKMAN_DATOS']); sk = datos / 'skills/stickman/directing-stickman-videos'; e = json.loads((estilo / 'estilo.json').read_text(encoding='utf8'))
    if not (sk / 'SKILL.md').exists(): N.fallo('falta la biblioteca de sonidos del editor: python scripts/instalar_stickman.py')
    N.guardar('motor/config.json', {'datos': str(datos), 'skill': str(sk), 'estilo': estilo.name, 'raiz': str(N.raiz_umbra(estilo)), 'fps': e.get('fps', 30), 'editor': e['editor']})
    web = estilo.parent / '_comun/biblioteca/web'; shutil.copytree(web / 'fuentes', N.MOTOR / 'web/fuentes', dirs_exist_ok=True)
    for f in ('capa.js', 'capas.mjs', 'pagina.mjs'): shutil.copy2(web / f, N.MOTOR / 'web')
    N.catalogar(sk)


def lineas(f, dur):
    """Qué se dice y cuándo, si el estilo lo deja escrito: {tiempos: {beats: [{voiceStart, voiceFrames}]}, guion: [{text}]}."""
    x = (E.get('lineas') or {}).get(f)
    if not x: return []
    r = []; g = N.leer(x['guion']); g = g if isinstance(g, list) else g.get('lineas', [])
    for b, l in zip(N.leer(x['tiempos'])['beats'], g):
        a = b['voiceStart'] / N.FPS; z = min(dur, a + b['voiceFrames'] / N.FPS); t = l if isinstance(l, str) else l.get('texto') or l.get('text') or ''
        if t and z - a > .05: r.append({'texto': t, 'inicio': round(a, 3), 'fin': round(z, 3), 'palabras': [], 'destacar': []})
    return r


def incorporar(o):
    global fuente
    f = o.formato; src = T / nombre_video(f, 'baja'); d = edicion.carpeta(N, f)
    if not src.exists():
        if (d / 'base.json').exists() and (d / 'piezas').exists(): return N.prueba(f, 'montar')      # la prueba se borró, pero sus piezas siguen aquí
        N.fallo(f'no está {src.name}: hay que hacer la prueba')
    w, h, n = sonda(src); (T / 'voz').mkdir(exist_ok=True); d.mkdir(parents=True, exist_ok=True)
    N.ff('-i', src, '-vn', '-ac', 2, '-ar', 48000, '-c:a', 'pcm_s16le', T / f'voz/voz_{f}.wav')
    N.guardar(f'voz/tiempos_{f}.json', {'duracion': n / N.FPS, 'tam': [w, h], 'lineas': lineas(f, n / N.FPS), 'subtitulos': []})
    fuente = src; edicion.entera(N, f, n, nombre_video(f, 'baja')); fuente = None; print(f'{f}: {n / N.FPS:.1f} s listos para editar')


# ---------- entrega ----------
def tocado(f): return any(v for k, v in N.montaje(f).d.items() if k != 'huella')


def une(vs, destino, tmp):
    l = tmp / 'lista.txt'; l.write_text(''.join(f"file '{Path(v).resolve().as_posix()}'\n" for v in vs), encoding='utf8'); N.ff('-f', 'concat', '-safe', 0, '-i', l, '-c', 'copy', destino)


def sonido_igual(f): d = N.montaje(f).d; return not (N.montaje(f).cambia_voz() or d.get('musica') or (d.get('efectos') or {}).get('nuevos'))


def final(f, src, tmp):
    """El vídeo final con sus cortes, lo de encima y su sonido. La imagen solo se codifica si cambia."""
    M = N.montaje(f); w, h, n = sonda(src)
    if (w, h) != N.TAM[f] or n != M.n: N.fallo(f'{src.name} mide {w}×{h} y tiene {n} fotogramas; se esperaban {N.TAM[f][0]}×{N.TAM[f][1]} y {M.n}: la prueba y el vídeo final no son del mismo guion')
    imagen, sonido, wav, listo = (tmp / x for x in ('imagen.mp4', 'sonido.m4a', 'original.wav', 'listo.mp4'))
    if M.encima() or M.cortado:
        capas, cual = M.capas([], range(M.n)); pngs = edicion.dibujar_capas(N, f, 'alta', capas, tmp / 'capas'); partes = []; q = N.FPS
        for k, (a, z) in enumerate(M.clips):
            v = tmp / f'clip_{k:04d}.mp4'; partes.append(v); salto = ['-ss', f'{(a - .5) / q:.5f}'] if a else []
            edicion.tapar(N, [*salto, '-i', src], cual[a:z], pngs, [*X264, '-frames:v', z - a, v], antes=f'setpts=PTS-STARTPTS,{BT709}'); print(f'{f}: {sum(y - x for x, y in M.clips[:k + 1])}/{len(M.cuadros)} fotogramas', flush=True)
        une(partes, imagen, tmp); edicion.contar(N, imagen, len(M.cuadros))
    else: imagen = src
    if sonido_igual(f): sonido = src
    else: N.ff('-i', src, '-vn', '-ac', 2, '-ar', 48000, '-c:a', 'pcm_s16le', wav); mezclar(f, wav, sonido, M.n / N.FPS)
    N.ff('-i', imagen, '-i', sonido, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', M.duracion, '-movflags', '+faststart', listo)
    return listo


def cae(M, t):
    """Segundo del vídeo montado en el que cae un momento del original; si se cortó, el siguiente que se ve."""
    r = min(M.salida(t, M.n / N.FPS), key=lambda x: x[2], default=None); return r and r[0]


def leer_srt(t):
    s = lambda x: sum(float(y) * m for y, m in zip(x.replace(',', '.').split(':'), (3600, 60, 1)))
    return [{'inicio': s(a), 'fin': s(b), 'texto': c.strip()} for a, b, c in re.findall(r'(\d+:\d\d:\d\d[,.]\d+) --> (\d+:\d\d:\d\d[,.]\d+)[^\n]*\n(.*?)(?=\n\s*\n|\Z)', t.replace('\r', ''), re.S)]


def reloj(t, ms=False): s = int(t); return f'{s // 3600:02d}:{s // 60 % 60:02d}:{s % 60:02d}.{round(t % 1 * 1000) % 1000:03d}' if ms else f'{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60:02d}:{s % 60:02d}'


def textos(p, tocados):
    """Los segundos escritos en el guion final («[00:00:03.200] …») y en los capítulos («01:20 …»), llevados al vídeo cortado."""
    f = 'horizontal'; r = []; ultimo = None; seg = lambda x: sum(float(y) * 60 ** k for k, y in enumerate(reversed(x.split(':'))))
    for l in p.read_text(encoding='utf-8').split('\n'):
        if 'SHORT' in l.upper() and p.name == 'guion_final.txt' and not l.startswith('['): f = 'vertical'
        a, c = re.match(r'\[([\d:.]+)\] (.*)', l), re.match(r'(\d+:\d\d(?::\d\d)?) (.*)', l) if p.name.startswith('metadatos') else None
        if (a or c) and f in tocados:
            t = cae(N.montaje(f), seg((a or c)[1])) if c else next((x[0] for x in N.montaje(f).salida(seg(a[1]), seg(a[1]) + .3)), None)      # una frase cortada no sale en el guion
            if t is None: continue
            if c:
                if ultimo is not None and t < ultimo + 10: continue      # YouTube pide 10 s entre capítulos
                t = 0 if ultimo is None else t; ultimo = t
            l = f'[{reloj(t, True)}] {a[2]}' if a else f'{reloj(t)} {c[2]}'
        r.append(l)
    p.write_text('\n'.join(r), encoding='utf-8')


def entregar_bucle(tmp):
    """Vídeos de horas hechos con un bucle: lo que dura toda la prueba se queda todo el vídeo; lo demás sale solo en el primer minuto."""
    f = 'horizontal'; M = N.montaje(f); v = T / nombre_video(f, 'alta'); D = M.n / N.FPS; b = N.leer(BUCLE['datos']); nb = b['frames']; dur = N.medir(v); n = round(dur * b['fps'] / nb); imagen = v
    if M.encima():
        M.d['encima'] = [{**x, 'inicio': 0, 'fin': 1e9} if x['inicio'] <= .1 and x['fin'] >= D - .1 else x for x in M.encima()]; k = min(n, math.ceil(M.n / nb)); hay = any(x['fin'] < 1e9 for x in M.encima())
        capas, cual = M.capas([], [*range(k * nb if hay else 0), *[10 ** 8] * nb]); pngs = edicion.dibujar_capas(N, f, 'alta', capas, tmp / 'capas'); partes = []
        for x, veces in ((cual[:-nb], k), (cual[-nb:], 1)):
            if x: p = tmp / f'parte_{len(partes)}.mp4'; edicion.tapar(N, ['-stream_loop', veces - 1, '-i', T / BUCLE['video']], x, pngs, [*X264, '-crf', 20, '-preset', 'slow', '-g', nb, '-keyint_min', nb, '-sc_threshold', 0, '-x264-params', 'open-gop=0', '-frames:v', len(x), p], antes=BT709); partes.append(p); edicion.contar(N, p, len(x))
        imagen = tmp / 'imagen.mp4'; une([partes[0]] + [partes[1]] * (n - k) if hay else [partes[0]] * n, imagen, tmp)
    sonido = v
    if not sonido_igual(f): sonido = tmp / 'sonido.m4a'; mezclar(f, T / BUCLE['sonido'], sonido, dur, bucle=True)
    listo = tmp / 'listo.mp4'; N.ff('-i', imagen, '-i', sonido, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', dur, '-movflags', '+faststart', listo)
    if abs(N.medir(listo) - dur) > .2: N.fallo(f'el vídeo editado dura {N.medir(listo):.1f} s y debía durar {dur:.1f}')
    os.replace(listo, v); print(f'{v.name}: editado, {dur / 60:.1f} min')


def entregar(o):
    tocados = [f for f in N.elegidos() if (T / f'voz/tiempos_{f}.json').exists() and tocado(f)]
    if not tocados: return print('Sin cambios del editor: la entrega se queda como está')
    with tempfile.TemporaryDirectory(prefix='edicion-', dir=T / 'out') as t:      # en el mismo disco: son archivos grandes
        t = Path(t)
        if BUCLE: return entregar_bucle(t)
        z = T / 'out/Entrega_Final.zip'; dentro = t / 'zip'
        with zipfile.ZipFile(z) as h: h.extractall(dentro)
        archivos = [p for p in dentro.rglob('*') if p.is_file()]; de = lambda p: 'vertical' if 'short' in p.name.lower() else 'horizontal'; nuevos = {}
        for f in tocados:
            (t / f).mkdir(); nuevos[f] = final(f, T / nombre_video(f, 'alta'), t / f); M = N.montaje(f)
            for p in archivos:
                if de(p) != f: continue
                if p.suffix == '.mp4': shutil.copy2(nuevos[f], p)
                elif p.suffix == '.wav' and not sonido_igual(f):
                    x = t / f / 'doblaje.wav'; mezclar(f, p, x, M.n / N.FPS); os.replace(x, p)
                    if abs(N.medir(p) - M.duracion) > .05: N.fallo(f'{p.name} dura {N.medir(p):.2f} s y su vídeo {M.duracion:.2f}')
                elif p.suffix == '.srt' and M.cortado: p.write_text(N.srt(M.para_srt(leer_srt(p.read_text(encoding='utf-8-sig')))), encoding='utf-8')
        cortados = [f for f in tocados if N.montaje(f).cortado]
        for p in archivos:
            if p.suffix == '.txt' and cortados: textos(p, cortados)
        with zipfile.ZipFile(t / 'nuevo.zip', 'w', zipfile.ZIP_DEFLATED) as h:
            for p in archivos: h.write(p, p.relative_to(dentro).as_posix(), zipfile.ZIP_STORED if p.suffix == '.mp4' else None)
        os.replace(t / 'nuevo.zip', z)
        for f, v in nuevos.items(): os.replace(v, T / nombre_video(f, 'alta')); print(f"{nombre_video(f, 'alta')}: con tus cambios, {N.montaje(f).duracion:.1f} s")


def main():
    ap = argparse.ArgumentParser(); s = ap.add_subparsers(dest='orden', required=True); s.add_parser('preparar').add_argument('--estilo', required=True); s.add_parser('entregar')
    for x in ('incorporar', 'montar', 'volver', 'retocar'):
        q = s.add_parser(x); q.add_argument('--formato', choices=N.FORMATOS, required=True)
        if x == 'montar': q.add_argument('--solo-sonido', action='store_true')
        if x == 'retocar': q.add_argument('--desde', type=float); q.add_argument('--hasta', type=float); q.add_argument('--rangos'); q.add_argument('--comparar', action='store_true')
    o = ap.parse_args(); (globals().get(o.orden) or getattr(N, o.orden))(o)


if __name__ == '__main__': main()
