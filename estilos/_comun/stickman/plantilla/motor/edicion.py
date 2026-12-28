"""Base del editor: la imagen de la prueba en piezas de un segundo, rehacer solo un rango y poner encima lo que dice el montaje (montaje.py).

out/edicion/<formato>/  piezas/00000.mp4…  imagen.mp4 (las piezas unidas: el original sin cortes ni capas)  voz.m4a (para dibujar su onda)
                        sonido.m4a (la mezcla ya montada)  base.json (lo que lee el editor)  antes/ y antes.mp4 (las piezas y la imagen de antes del último cambio de la IA)
                        rotuladas/  rotulos/  huellas.json: lo ya hecho, para no repetirlo
Cada fotograma depende solo de su segundo: una pieza se puede volver a dibujar suelta y encaja con las demás.
«separables»: el subtítulo es una capa por encima de todo (biblioteca). En los Stickman va dentro del acabado y cambiarlo rehace sus segundos.
"""
import hashlib, json, os, shutil, subprocess, tempfile
from pathlib import Path

VERSION = 2      # la mira Umbra: con una menor (o sin este archivo), el proyecto se pone al día antes de editarlo
PASO = 1         # segundos por pieza
CAL = 'baja'     # el editor trabaja sobre la prueba
X264 = ['-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-bf', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']


def carpeta(N, f): return N.TRABAJO / 'out/edicion' / f
def total(N, n): return -(-n // (N.FPS * PASO))


def dibujar(N, f, n, ks, destino):
    """Dibuja las piezas ks en «destino»."""
    kit, _ = N.cargar_escenas(); p = N.FPS * PASO; destino.mkdir(parents=True, exist_ok=True)
    lista = [(k * p, min(n, (k + 1) * p), str(destino / f'{k:05d}.mp4')) for k in ks]
    if hasattr(kit, 'piezas'): return kit.piezas(f, CAL, lista)
    if hasattr(kit, 'rodar'): kit.rodar(f, N.tam_de(f, CAL), [i for a, z, _ in lista for i in range(a, z)], muestras=12)
    N.por_tramos([(f, CAL, *x) for x in lista])


def huella(*x):
    h = hashlib.sha1()
    for v in x: h.update(v.read_bytes() if isinstance(v, Path) else json.dumps(v, sort_keys=True).encode()); h.update(b'|')
    return h.hexdigest()


def unir(N, d, de, ks, destino):
    """Une piezas sin volver a codificarlas."""
    l = d / 'piezas.txt'; l.write_text(''.join(f"file '{de}/{k:05d}.mp4'\n" for k in ks), encoding='utf8')
    N.ff('-f', 'concat', '-safe', 0, '-i', l, '-c', 'copy', '-movflags', '+faststart', destino); l.unlink()


def contar(N, v, n):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(v)], capture_output=True, text=True)
    if r.stdout.strip().strip(',') != str(n): N.fallo(f'{v.name} tiene {r.stdout.strip()} fotogramas y debían ser {n}')


def dibujar_capas(N, f, cal, capas, d):
    """Un PNG transparente por capa (None si no lleva nada), con el mismo código que pinta el editor (web/capa.js). Los ya hechos se aprovechan."""
    d.mkdir(parents=True, exist_ok=True); web = N.MOTOR / 'web'; css = web / 'estilo.css'; im = N.TRABAJO / 'edicion/imagenes'; r = []; faltan = {}
    base = huella(web / 'capa.js', web / 'pagina.mjs', cal, f, *([css] if css.exists() else []))
    for c in capas:
        if not c['sub'] and not c['encima']: r.append(None); continue
        p = d / f"{huella(base, c, *[im / x['archivo'] for x in c['encima'] if x['tipo'] == 'imagen'])}.png"; r.append(p)
        if not p.exists(): faltan[p] = c
    if faltan:
        with tempfile.TemporaryDirectory(prefix='umbra-') as t:
            pedido = Path(t) / 'pedido.json'; pedido.write_text(json.dumps({'raiz': N.config()['raiz'], 'web': str(web), 'imagenes': str(im), 'formato': f, 'escala': N.tam_de(f, cal)[0] / N.TAM[f][0], 'capas': [*faltan.values()], 'salida': t}, ensure_ascii=False), encoding='utf8')
            q = subprocess.run(['node', str(web / 'capas.mjs'), str(pedido)], stderr=subprocess.PIPE, text=True, encoding='utf8', errors='replace')
            if q.returncode: N.fallo(q.stderr.strip().removeprefix('ERROR: ')[-1500:] or 'no se pudieron dibujar los subtítulos')
            for i, p in enumerate(faltan): shutil.move(Path(t) / f'{i:05d}.png', p)
    return r


def rotular(N, f, n, ks, pngs, cual):
    """Pone las capas encima de las piezas seguidas ks, solo en la zona que ocupan. Deja rotuladas/00000.mp4…"""
    from PIL import Image
    d = carpeta(N, f); p = N.FPS * PASO; a, z = ks[0] * p, min(n, (ks[-1] + 1) * p); sale = d / 'rotuladas'; sale.mkdir(exist_ok=True); trozo = d / 'trozo.mp4'; unir(N, d, 'piezas', ks, trozo)
    cortes = ['-segment_frames', ','.join(str(i) for i in range(p, z - a, p))] if len(ks) > 1 else ['-segment_time', '99999']
    tapar(N, ['-i', trozo], cual[a:z], pngs, [*X264, '-g', p, '-keyint_min', p, '-sc_threshold', 0, '-f', 'segment', '-reset_timestamps', 1, '-segment_start_number', ks[0], *cortes, sale / '%05d.mp4']); trozo.unlink()


def tapar(N, entrada, cual, pngs, salida, antes=''):
    """Pone encima del vídeo de «entrada», en el fotograma i, la capa pngs[cual[i]]. Solo viaja la zona que ocupan."""
    from PIL import Image
    ims = {k: Image.open(pngs[k]).convert('RGBA') for k in {*cual} if pngs[k]}; cajas = [c for c in (im.getchannel('A').getbbox() for im in ims.values()) if c] or [(0, 0, 2, 2)]
    x0, y0 = (min(c[i] for c in cajas) // 2 * 2 for i in (0, 1)); x1, y1 = (-(-max(c[i] for c in cajas) // 2) * 2 for i in (2, 3))
    capas = {k: im.crop((x0, y0, x1, y1)).tobytes() for k, im in ims.items()}; nada = bytes((x1 - x0) * (y1 - y0) * 4)
    r = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', *map(str, entrada), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{x1 - x0}x{y1 - y0}', '-r', str(N.FPS), '-i', '-', '-filter_complex',
                          f'[1:v]scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuva420p[s];[0:v]{antes}null[f];[f][s]overlay={x0}:{y0}:format=yuv420,format=yuv420p[v]', '-map', '[v]', *map(str, salida)], stdin=subprocess.PIPE)
    try:
        for k in cual: r.stdin.write(capas.get(k, nada))
        r.stdin.close()
    except OSError: pass          # ffmpeg se cerró: lo dice su código de salida
    if r.wait(): N.fallo('ffmpeg no pudo poner las capas')


def cortar(N, f, M, de, destino):
    """El vídeo en el orden de los clips: las piezas enteras se copian y solo se codifican las puntas."""
    d = carpeta(N, f); p = N.FPS * PASO; lista = []; tmp = d / 'cortes'; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir()
    for a, z in M.clips:
        while a < z:
            k = a // p; fin = min(z, (k + 1) * p, M.n); v = d / de / f'{k:05d}.mp4'
            if a % p or fin < min((k + 1) * p, M.n):
                v2 = tmp / f'{len(lista):05d}.mp4'; N.ff('-i', v, '-vf', f'trim=start_frame={a - k * p}:end_frame={fin - k * p},setpts=PTS-STARTPTS', *X264, '-pix_fmt', 'yuv420p', v2); v = v2
            lista.append(v); a = fin
    l = tmp / 'lista.txt'; l.write_text(''.join(f"file '{v.as_posix()}'\n" for v in lista), encoding='utf8')
    N.ff('-f', 'concat', '-safe', 0, '-i', l, '-c', 'copy', '-movflags', '+faststart', destino); shutil.rmtree(tmp)


def seguidas(ks):
    r = []
    for k in sorted(ks):
        if r and r[-1][-1] == k - 1: r[-1].append(k)
        else: r.append([k])
    return r


def escritas(N, f, M):
    """Stickman: qué subtítulo lleva dibujado cada pieza, para saber cuáles hay que volver a dibujar."""
    subs = M.subtitulos() if M.con_subtitulos() else []
    return [huella([[s['inicio'], s['fin'], s['texto'], s.get('destacar')] for s in subs if s['inicio'] < (k + 1) * PASO and s['fin'] > k * PASO]) for k in range(total(N, M.n))]


def sonar(N, f, M, h, guarda):
    """La voz suelta y la mezcla montada. Solo se rehacen si algo de lo que suena ha cambiado."""
    _, esc = N.cargar_escenas(); d = carpeta(N, f); g = N.guion(); voz = N.TRABAJO / f'voz/voz_{f}.wav' if N.narrado() else None
    musica, efectos, ambiente = N.musica_de(esc, f), N.efectos_de(esc, f), N.ambientes_de(esc, f); v = huella(voz) if voz else ''
    if voz and (h.get('voz') != v or not (d / 'voz.m4a').exists()): N.ff('-i', voz, '-c:a', 'aac', '-b:a', '64k', d / 'voz.m4a'); h['voz'] = v; guarda()
    nueva = huella(M.duracion, M.clips, musica, efectos, ambiente, g.get('musica'), N.opciones()['estilo'], v, {k: M.d.get(k) for k in ('voz', 'musica', 'efectos')})
    if h.get('sonido') != nueva or not (d / 'sonido.m4a').exists():
        t = d / 'sonido_nuevo.m4a'; N.mezclar(f, voz, t, M.n / N.FPS); os.replace(t, d / 'sonido.m4a'); h['sonido'] = nueva; guarda()
    con = N.opciones()['estilo'].get('musica', 'suave') != 'no'; dur = M.n / N.FPS
    return {'narrado': bool(voz), 'musica': (musica or ([[0, dur, g['musica'], 1]] if g.get('musica') else [])) if con else [], 'efectos': efectos, 'ambiente': ambiente}


def montar(N, f, n, salida, ks=(), solo_sonido=False):
    """Con las piezas al día (ks son las nuevas): imagen, sonido, capas y cortes del montaje, base.json y el vídeo de prueba. Lo que no cambia no se rehace."""
    from montaje import Montaje, huella_voz
    kit, _ = N.cargar_escenas(); d = carpeta(N, f); todas = range(total(N, n)); sep = hasattr(kit, 'filmar'); M = Montaje(N, f); ar = d / 'huellas.json'
    h = json.loads(ar.read_text(encoding='utf8')) if ar.exists() else {}
    def guarda(): N.guardar(f'out/edicion/{f}/huellas.json', h)
    if solo_sonido: return sonar(N, f, M, h, guarda)
    if not sep:                                # los subtítulos cambiados de un Stickman se dibujan otra vez
        e = escritas(N, f, M); viejas = [k for k in todas if k not in ks and h.get('escritas', e)[k] != e[k]]
        if viejas: cambiar(N, f, n, viejas); ks = sorted({*ks, *viejas})
        h['escritas'] = e; guarda()
    if len(ks) or not (d / 'imagen.mp4').exists(): unir(N, d, 'piezas', todas, d / 'nueva.mp4'); contar(N, d / 'nueva.mp4', n); os.replace(d / 'nueva.mp4', d / 'imagen.mp4')
    base = sonar(N, f, M, h, guarda); subs = M.subtitulos() if sep and M.con_subtitulos() else []; capas, cual = M.capas(subs, range(n)); de = 'piezas'
    if subs or M.encima():
        pngs = dibujar_capas(N, f, CAL, capas, d / 'rotulos'); p = N.FPS * PASO; de = 'rotuladas'
        firma = [huella([pngs[c].stem if pngs[c] else '' for c in cual[k * p:(k + 1) * p]]) for k in todas]; ya = h.get('rotuladas') or [None] * len(todas)
        for g in seguidas(k for k in todas if k in ks or firma[k] != ya[k] or not (d / f'rotuladas/{k:05d}.mp4').exists()): rotular(N, f, n, g, pngs, cual)
        h['rotuladas'] = firma; guarda(); usados = {x for x in pngs if x}; [x.unlink() for x in (d / 'rotulos').iterdir() if x not in usados]
    imagen = d / 'montada.mp4'; cortar(N, f, M, de, imagen) if M.cortado else unir(N, d, de, todas, imagen); contar(N, imagen, len(M.cuadros))
    nuevo = d / 'prueba.mp4'; N.ff('-i', imagen, '-i', d / 'sonido.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', M.duracion, '-movflags', '+faststart', nuevo)
    os.replace(nuevo, N.TRABAJO / salida); imagen.unlink()
    N.guardar(f'out/edicion/{f}/base.json', {'formato': f, 'fps': N.FPS, 'n': n, 'duracion': n / N.FPS, 'tam': N.tam_de(f, CAL), 'paso': PASO, 'separables': sep, 'con_subtitulos': M.con_subtitulos(),
                                             'huella': huella_voz(M.T), 'rev': M.rev, **base, **getattr(kit, 'BASE', {}), 'lineas': M.T['lineas'], 'subtitulos': M.T['subtitulos']})


def entera(N, f, n, salida):
    """La prueba completa. Hasta que no están todas las piezas no se toca la anterior."""
    d = carpeta(N, f); nuevas = d / 'nuevas'; ks = range(total(N, n)); shutil.rmtree(nuevas, ignore_errors=True); dibujar(N, f, n, ks, nuevas)
    for x in ('base.json', 'cambios.json', 'antes.mp4'): (d / x).unlink(missing_ok=True)
    for x in ('piezas', 'antes'): shutil.rmtree(d / x, ignore_errors=True)
    os.replace(nuevas, d / 'piezas'); montar(N, f, n, salida, ks)


def cambiar(N, f, n, ks, guardar=False):
    """Dibuja otra vez las piezas ks y las cambia por las viejas. «guardar»: las viejas se quedan en antes/."""
    d = carpeta(N, f); nuevas = d / 'nuevas'; shutil.rmtree(nuevas, ignore_errors=True); dibujar(N, f, n, ks, nuevas); (d / 'antes').mkdir(exist_ok=True)
    for k in ks:
        x = f'{k:05d}.mp4'; (d / 'rotuladas' / x).unlink(missing_ok=True)      # si se corta aquí, la próxima vez se rotula de nuevo
        if guardar and not (d / 'antes' / x).exists(): os.replace(d / 'piezas' / x, d / 'antes' / x)
        os.replace(nuevas / x, d / 'piezas' / x)
    nuevas.rmdir()


def al_dia(N, f, n):
    from montaje import huella_voz
    d = carpeta(N, f)
    if not (d / 'base.json').exists(): N.fallo('todavía no hay prueba que retocar: ejecuta «render --calidad baja»')
    b = json.loads((d / 'base.json').read_text(encoding='utf8'))
    if (b['n'], b['fps'], b['paso']) != (n, N.FPS, PASO) or b.get('huella') != huella_voz(N.leer(f'voz/tiempos_{f}.json')): N.fallo('la voz ha cambiado: sus tiempos mueven todo el vídeo y hay que rehacer la prueba entera')


def rangos(N, f, lista, n, salida, comparar=False):
    """Rehace solo las piezas que tocan esos rangos de segundos. «comparar»: guarda las de antes y mira si algo más ha cambiado (cambios.json)."""
    al_dia(N, f, n); p = N.FPS * PASO; ks = set(); dur = n / N.FPS; d = carpeta(N, f)
    for desde, hasta in lista:
        if not 0 <= desde < hasta <= dur + .05: N.fallo(f'el rango {desde:g}–{hasta:g} s no cabe en el vídeo ({dur:.1f} s)')
        a = min(n - 1, int(desde * N.FPS + 1e-6)); z = min(n, max(a + 1, -int(-hasta * N.FPS // 1))); ks |= {*range(a // p, (z - 1) // p + 1)}
    ks = sorted(ks); c = d / 'cambios.json'; hechas = {*json.loads(c.read_text(encoding='utf8'))['rehechas']} if c.exists() else set()
    if comparar and not (d / 'antes.mp4').exists(): shutil.copy2(d / 'imagen.mp4', d / 'antes.mp4')
    if ks: cambiar(N, f, n, ks, comparar)
    if comparar: hechas |= {*ks}; N.guardar(f'out/edicion/{f}/cambios.json', {'rehechas': sorted(hechas), 'fuera': fuera(N, f, n, hechas)})
    montar(N, f, n, salida, ks); print(f'{f}: rehechas {len(ks)} de {total(N, n)} piezas ({", ".join(f"{g[0] * PASO}–{min(dur, (g[-1] + 1) * PASO):.1f} s" for g in seguidas(ks))})')


def diferencia(a, b):
    """Lo que más cambia una zona de 1/24 del ancho entre dos imágenes (0–255). La compresión y los puntos sueltos de una trama casi no cuentan."""
    import numpy as np
    from PIL import Image
    w = 48; t = (w, max(1, round(w * a.height / a.width))); x, y = (np.asarray(im.convert('RGB').resize(t, Image.Resampling.BOX)).astype(np.float32) for im in (a, b)); q = np.abs(x - y).max(axis=2); c = (q[:-1, :-1] + q[1:, :-1] + q[:-1, 1:] + q[1:, 1:]) / 4
    return float(c.max())


def fuera(N, f, n, hechas, limite=11):
    """Piezas que no se pidieron y que con el código nuevo saldrían distintas. Mira el fotograma central de cada una."""
    import numpy as np
    from PIL import Image
    kit, esc = N.cargar_escenas(); d = carpeta(N, f); p = N.FPS * PASO; ks = [k for k in range(total(N, n)) if k not in hechas]; tope = getattr(kit, 'TOPE', 24 if hasattr(kit, 'rodar') else 240)
    if len(ks) > tope: ks = [ks[round(i * (len(ks) - 1) / (tope - 1))] for i in range(tope)]
    if not ks: return []
    medio = {k: (k * p + min(n, (k + 1) * p)) // 2 for k in ks}; tam = N.tam_de(f, CAL)
    if hasattr(kit, 'cuadros'): nuevos = kit.cuadros(f, [medio[k] / N.FPS for k in ks])
    else:
        if hasattr(kit, 'rodar'): kit.rodar(f, tam, [*medio.values()], muestras=12)
        nuevos = [N.fotograma(kit, esc, medio[k] / N.FPS, f, tam) for k in ks]
    r = []
    for k, im in zip(ks, nuevos):
        q = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(d / f'piezas/{k:05d}.mp4'), '-vf', f'select=eq(n\\,{medio[k] - k * p}),scale=in_color_matrix={"bt709" if hasattr(kit, "filmar") else "bt601"}', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
        if len(q) != tam[0] * tam[1] * 3: N.fallo(f'no se pudo leer la pieza {k}')
        if diferencia(Image.fromarray(np.frombuffer(q, np.uint8).reshape(tam[1], tam[0], 3)), im) > limite: r.append(k)
    return r


def volver(N, f, n, salida):
    """Deshace el último cambio: devuelve las piezas de antes/ (el código lo devuelve Umbra)."""
    d = carpeta(N, f); v = sorted((d / 'antes').glob('*.mp4')) if (d / 'antes').exists() else []; ks = [int(x.stem) for x in v]
    for x in v: (d / 'rotuladas' / x.name).unlink(missing_ok=True); os.replace(x, d / 'piezas' / x.name)
    for x in ('cambios.json', 'antes.mp4'): (d / x).unlink(missing_ok=True)
    montar(N, f, n, salida, ks); print(f'{f}: devueltas {len(ks)} piezas')
