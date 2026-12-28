"""Base del editor: la imagen de la prueba en piezas de un segundo y sin subtítulos, el sonido en pistas sueltas y rehacer solo un rango.

out/edicion/<formato>/  piezas/00000.mp4…  imagen.mp4 (las piezas unidas)  voz.m4a  musica.m4a  efectos.m4a  sonido.m4a (todo mezclado)  base.json (lo que lee el editor)
                        rotuladas/  rotulos/  huellas.json: lo ya hecho, para no repetirlo
Cada fotograma depende solo de su segundo: una pieza se puede volver a dibujar suelta y encaja con las demás.
«separables»: el subtítulo es una capa por encima de todo (biblioteca). En los Stickman va dentro del acabado y cambiarlo rehace sus segundos.
"""
import hashlib, json, os, shutil, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PASO = 1         # segundos por pieza
CAL = 'baja'     # el editor trabaja sobre la prueba
PISTAS = ('voz', 'musica', 'efectos')


def carpeta(N, f): return N.TRABAJO / 'out/edicion' / f
def lineas(N, f): return N.leer(f'voz/tiempos_{f}.json')['lineas']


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


def rotular(N, f, n, ks, subs):
    """Pone los subtítulos encima de las piezas seguidas ks: la misma capa que dibuja el navegador, solo la franja que ocupa. Deja rotuladas/00000.mp4…"""
    from PIL import Image
    d = carpeta(N, f); p = N.FPS * PASO; a, z = ks[0] * p, min(n, (ks[-1] + 1) * p); sale = d / 'rotuladas'; sale.mkdir(exist_ok=True)
    ims = [Image.open(d / f'rotulos/{i:05d}.png').convert('RGBA') for i in range(len(subs))]; cajas = [c for c in (im.getchannel('A').getbbox() for im in ims) if c] or [(0, 0, 2, 2)]
    x0, y0 = (min(c[i] for c in cajas) // 2 * 2 for i in (0, 1)); x1, y1 = (-(-max(c[i] for c in cajas) // 2) * 2 for i in (2, 3))
    capas = [im.crop((x0, y0, x1, y1)).tobytes() for im in ims]; nada = bytes((x1 - x0) * (y1 - y0) * 4); trozo = d / 'trozo.mp4'; unir(N, d, 'piezas', ks, trozo)
    cortes = ['-segment_frames', ','.join(str(i) for i in range(p, z - a, p))] if len(ks) > 1 else ['-segment_time', '99999']
    r = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-i', str(trozo), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{x1 - x0}x{y1 - y0}', '-r', str(N.FPS), '-i', '-', '-filter_complex',
                          f'[1:v]scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuva420p[s];[0:v][s]overlay={x0}:{y0}:format=yuv420,format=yuv420p[v]', '-map', '[v]', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast',
                          '-bf', '0', '-g', str(p), '-keyint_min', str(p), '-sc_threshold', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-f', 'segment', '-reset_timestamps', '1', '-segment_start_number', str(ks[0]), *cortes, str(sale / '%05d.mp4')], stdin=subprocess.PIPE)
    try:
        for i in range(a, z):
            t = i / N.FPS; k = next((k for k, s in enumerate(subs) if s['inicio'] <= t < s['fin']), None); r.stdin.write(nada if k is None else capas[k])
        r.stdin.close()
    except OSError: pass          # ffmpeg se cerró: lo dice su código de salida
    if r.wait(): N.fallo('ffmpeg no pudo poner los subtítulos')
    trozo.unlink()


def montar(N, f, dur, n, salida, ks):
    """Con las piezas al día (ks son las nuevas): imagen, pistas sueltas, base.json y el vídeo de prueba. El sonido y los subtítulos que no cambian no se rehacen."""
    kit, esc = N.cargar_escenas(); d = carpeta(N, f); todas = range(-(-n // (N.FPS * PASO))); voz = N.TRABAJO / f'voz/voz_{f}.wav' if N.narrado() else None
    sep = hasattr(kit, 'rotulos'); con = N.opciones()['estilo'].get('subtitulos', 'si') == 'si' or not N.narrado(); T = N.leer(f'voz/tiempos_{f}.json'); g = N.guion()
    hechas = json.loads((d / 'huellas.json').read_text(encoding='utf8')) if (d / 'huellas.json').exists() else {}; h = {}
    unir(N, d, 'piezas', todas, d / 'nueva.mp4'); contar(N, d / 'nueva.mp4', n); os.replace(d / 'nueva.mp4', d / 'imagen.mp4')
    musica, efectos, ambiente = N.musica_de(esc, f), N.efectos_de(esc, f), N.ambientes_de(esc, f)
    h['sonido'] = huella(dur, musica, efectos, ambiente, g.get('musica'), N.opciones()['estilo'], *([voz] if voz else []))
    if h['sonido'] == hechas.get('sonido'): hay = hechas['pistas']
    else:
        (d / 'huellas.json').unlink(missing_ok=True); [(d / f'{x}.m4a').unlink(missing_ok=True) for x in PISTAS]
        with ThreadPoolExecutor(4) as ex: r = list(ex.map(lambda x: N.mezclar(f, voz, d / f'{x or "sonido"}.m4a', dur, solo=x), (*PISTAS, None)))
        hay = [x for x, si in zip(PISTAS, r) if si]
    h['pistas'] = hay; imagen = d / 'imagen.mp4'
    if sep and con and T['subtitulos']:
        subs = T['subtitulos']; h['rotulos'] = huella(subs, N.MOTOR / 'web/estilo.css')
        if h['rotulos'] != hechas.get('rotulos'):
            (d / 'huellas.json').unlink(missing_ok=True); shutil.rmtree(d / 'rotulos', ignore_errors=True); (d / 'rotulos').mkdir(); kit.rotulos(f, CAL, subs, d / 'rotulos'); ks = todas
        if any(k not in ks and not (d / f'rotuladas/{k:05d}.mp4').exists() for k in todas): ks = todas
        rotular(N, f, n, ks, subs); imagen = d / 'rotulada.mp4'; unir(N, d, 'rotuladas', todas, imagen); contar(N, imagen, n)
    base = {'formato': f, 'fps': N.FPS, 'n': n, 'duracion': dur, 'tam': N.tam_de(f, CAL), 'paso': PASO, 'separables': sep, 'con_subtitulos': con, 'pistas': hay,
            'musica': musica or ([[0, dur, g['musica'], 1]] if 'musica' in hay else []), 'efectos': efectos, 'ambiente': ambiente, 'lineas': T['lineas'], 'subtitulos': T['subtitulos']}
    nuevo = d / 'prueba.mp4'; N.ff('-i', imagen, '-i', d / 'sonido.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', dur, '-movflags', '+faststart', nuevo)
    os.replace(nuevo, N.TRABAJO / salida); (d / 'rotulada.mp4').unlink(missing_ok=True)
    N.guardar(f'out/edicion/{f}/base.json', base); N.guardar(f'out/edicion/{f}/huellas.json', h)


def entera(N, f, dur, n, salida):
    """La prueba completa. Hasta que no están todas las piezas no se toca la anterior."""
    d = carpeta(N, f); nuevas = d / 'nuevas'; shutil.rmtree(nuevas, ignore_errors=True); dibujar(N, f, n, range(-(-n // (N.FPS * PASO))), nuevas)
    (d / 'base.json').unlink(missing_ok=True); shutil.rmtree(d / 'piezas', ignore_errors=True); os.replace(nuevas, d / 'piezas'); montar(N, f, dur, n, salida, range(-(-n // (N.FPS * PASO))))


def rango(N, f, desde, hasta, dur, n, salida):
    """Rehace solo las piezas entre dos segundos y las cambia por las viejas."""
    d = carpeta(N, f)
    if not (d / 'base.json').exists(): N.fallo('todavía no hay prueba que retocar: ejecuta «render --calidad baja»')
    b = json.loads((d / 'base.json').read_text(encoding='utf8'))
    if (b['n'], b['fps'], b['paso']) != (n, N.FPS, PASO) or b['lineas'] != lineas(N, f): N.fallo('la voz ha cambiado: sus tiempos mueven todo el vídeo y hay que rehacer la prueba entera')
    if not 0 <= desde < hasta <= dur + .05: N.fallo(f'el rango {desde:g}–{hasta:g} s no cabe en el vídeo ({dur:.1f} s)')
    p = N.FPS * PASO; a = min(n - 1, int(desde * N.FPS + 1e-6)); z = min(n, max(a + 1, -int(-hasta * N.FPS // 1))); ks = range(a // p, (z - 1) // p + 1)
    nuevas = d / 'nuevas'; shutil.rmtree(nuevas, ignore_errors=True); dibujar(N, f, n, ks, nuevas)
    for k in ks: (d / f'rotuladas/{k:05d}.mp4').unlink(missing_ok=True)      # si se corta aquí, la próxima vez se rotulan de nuevo
    for k in ks: os.replace(nuevas / f'{k:05d}.mp4', d / f'piezas/{k:05d}.mp4')
    nuevas.rmdir(); montar(N, f, dur, n, salida, ks); print(f'{f}: rehechas {len(ks)} de {-(-n // p)} piezas ({ks[0] * PASO}–{min(dur, (ks[-1] + 1) * PASO):.1f} s)')
