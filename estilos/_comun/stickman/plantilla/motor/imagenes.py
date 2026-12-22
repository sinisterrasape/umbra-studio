"""Imágenes que genera el usuario a mano (p. ej. en Google Flow). Lo llama nucleo.py:

  lista                        imagenes.json (Claude) + estilo_imagenes.json (estilo) → imagenes/lista.json con los prompts completos
  imagen --id X --archivo F    revisa, recorta y separa en poses una imagen subida → imagenes/listas/
"""
import hashlib, json, math, re, shutil
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

TRABAJO = Path(__file__).resolve().parents[1]
CARPETA = TRABAJO / 'imagenes'; LISTAS = CARPETA / 'listas'
TIPOS = {'fondo': 'Fondo', 'personaje': 'Personaje', 'objeto': 'Objeto'}
FORMATOS = {'16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1., '4:3': 4 / 3, '3:4': 3 / 4}
NUMEROS = ('', 'one', 'two', 'three', 'four')


class Mal(Exception): pass


def leer(f): return json.loads(Path(f).read_text(encoding='utf8'))
def guardar(f, x): f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf8')
def huella(x): return hashlib.sha1(x['prompt'].encode()).hexdigest()[:12]


# ---------- lista de prompts ----------
def lista(skill, elegidos, total):
    est = leer(TRABAJO / 'motor/estilo_imagenes.json'); cat = est['referencias']
    if not (TRABAJO / 'imagenes.json').exists(): raise Mal('falta imagenes.json')
    xs = leer(TRABAJO / 'imagenes.json').get('imagenes') or []; mal = []; out = []; ids = [x.get('id') for x in xs]
    if not xs: raise Mal('imagenes.json: «imagenes» está vacío')
    minimo = math.ceil(total * .85)
    if len(xs) > total: mal.append(f'pide {len(xs)} imágenes y el usuario eligió {total}: junta poses en una lámina o reutiliza fondos')
    if len(xs) < minimo: mal.append(f'pide {len(xs)} imágenes y el usuario eligió {total} (mínimo {minimo}): añade lugares, encuadres, poses u objetos que den planos nuevos')
    for i, x in enumerate(xs):
        n = x.get('id') or f'imagen {i + 1}'; e = lambda m: mal.append(f'{n}: {m}')
        if not re.fullmatch(r'[a-z][a-z0-9]*(-[a-z0-9]+)*', str(x.get('id'))): e('«id» en minúsculas, sin tildes y con guiones (p. ej. zeus-furioso)')
        if ids.count(x.get('id')) > 1: e('«id» repetido')
        if x.get('tipo') not in TIPOS: e(f"«tipo» debe ser {', '.join(TIPOS)}"); continue
        if not str(x.get('descripcion', '')).strip() or not x.get('titulo'): e('faltan «titulo» o «descripcion»'); continue
        fondo = x['tipo'] == 'fondo'; poses = [str(p).strip() for p in x.get('poses') or []]; enc = x.get('encuadre', 'cuerpo'); refs = list(x.get('referencias') or [])
        if fondo and poses: e('un fondo no lleva «poses»')
        if len(poses) > 4: e('máximo 4 poses por imagen')
        if x['tipo'] == 'personaje' and not poses: e('un personaje necesita «poses» (1 a 4)')
        if enc not in ('cuerpo', 'busto'): e('«encuadre» debe ser cuerpo o busto')
        fmt = x.get('formato') or ('16:9' if not fondo and len(poses) > 1 else '16:9' if fondo else '3:4' if x['tipo'] == 'personaje' else '1:1')
        if fmt not in FORMATOS: e(f"«formato» debe ser {', '.join(FORMATOS)}"); continue
        if fondo and fmt not in ('16:9', '9:16'): e('un fondo es 16:9 (horizontal) o 9:16 (vertical)')
        if fondo and {'16:9': 'horizontal', '9:16': 'vertical'}.get(fmt) not in elegidos: e(f'fondo {fmt}, pero ese formato de vídeo no se fabrica')
        for r in refs:
            if r.startswith('@'):
                if r[1:] not in ids[:i]: e(f'la referencia «{r}» debe ser una imagen anterior de la lista')
            elif r not in cat: e(f"no existe la referencia «{r}» (hay: {', '.join(cat)})")
        if mal: continue
        # Las referencias propias del estilo van siempre; las primeras fijan la identidad.
        refs = list(dict.fromkeys(refs + est.get('siempre', {}).get(x['tipo'], []))) if fondo or not refs else refs
        propia = x['tipo'] != 'personaje' and any(r.startswith('@') for r in refs)   # el mismo lugar u objeto que otra imagen
        if propia: refs = [r for r in refs if r.startswith('@')]
        t = est['textos']; nueva = x['tipo'] == 'personaje' and not [r for r in refs if r.startswith('@') or cat[r].get('identidad')]
        partes = [t[x['tipo'] + '_igual'] if propia else t['fondo'] if fondo else t['personaje_nuevo'] if nueva else t[x['tipo']], x['descripcion'].strip()]
        if fondo: partes.append(t['fondo_final'].replace('{formato}', fmt))
        else:
            k = max(1, len(poses)); que = ('waist-up bust views, cut off only by the bottom edge of the image' if enc == 'busto' else 'complete full-body poses, head to feet, standing on the same ground line') if x['tipo'] == 'personaje' else 'versions of the same object'
            if k > 1: partes.append(f'Draw exactly {NUMEROS[k]} {que}, side by side from left to right, all at the same scale, with a wide empty gap between them so that nothing touches or overlaps:\n' + '\n'.join(f'{j + 1}. {p}' for j, p in enumerate(poses)))
            elif poses: partes.append(f"Draw a single {'waist-up bust view, cut off only by the bottom edge of the image' if enc == 'busto' else 'complete full-body pose, head to feet' if x['tipo'] == 'personaje' else 'object'}: {poses[0]}")
            else: partes.append('Draw a single object, complete and centered.')
            partes.append(t['recorte'].replace('on all sides', 'on the left, right and top') if enc == 'busto' else t['recorte'])
        out.append({'id': x['id'], 'titulo': x['titulo'], 'tipo': x['tipo'], 'formato': fmt, 'uso': x.get('uso', ''), 'poses': poses, 'encuadre': enc, 'prompt': '\n\n'.join(partes), 'referencias': [{'imagen': r[1:]} if r.startswith('@') else {'archivo': f"imagenes/referencias/{r}{Path(cat[r]['ruta']).suffix}", 'titulo': cat[r]['titulo']} for r in refs], '_refs': refs})
    if mal: raise Mal('imagenes.json no está bien:\n- ' + '\n- '.join(dict.fromkeys(mal)))
    for f in elegidos:
        if not any(x['tipo'] == 'fondo' and x['formato'] == ('16:9' if f == 'horizontal' else '9:16') for x in out): raise Mal(f"imagenes.json: falta algún fondo {'16:9' if f == 'horizontal' else '9:16'} para el vídeo {f}")
    d = CARPETA / 'referencias'; d.mkdir(parents=True, exist_ok=True)
    for r in {r for x in out for r in x.pop('_refs') if not r.startswith('@')}: shutil.copy2(skill / cat[r]['ruta'], d / f"{r}{Path(cat[r]['ruta']).suffix}")
    guardar(CARPETA / 'lista.json', {'imagenes': out}); print(f"{len(out)} imágenes por generar: {', '.join(x['id'] for x in out)}")


# ---------- recorte ----------
def _vecinos(m, r):
    """Dilata una máscara booleana r píxeles."""
    return np.asarray(Image.fromarray(m.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(2 * r + 1))) > 127


def _componentes(m):
    """Etiquetas de los grupos conectados de una máscara pequeña y su tamaño."""
    h, w = m.shape; et = np.zeros((h, w), dtype=np.int32); tam = [0]; v = m.tolist(); e = [[0] * w for _ in range(h)]
    for y0 in range(h):
        for x0 in range(w):
            if not v[y0][x0] or e[y0][x0]: continue
            n = len(tam); q = deque([(y0, x0)]); e[y0][x0] = n; c = 0
            while q:
                y, x = q.popleft(); c += 1
                for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= a < h and 0 <= b < w and v[a][b] and not e[a][b]: e[a][b] = n; q.append((a, b))
            tam.append(c)
    et[:] = e; return et, tam


def _borde(a):
    g = max(2, min(a.shape[:2]) // 100); lados = [a[:g].reshape(-1, 3), a[: a.shape[0] * 2 // 3, :g].reshape(-1, 3), a[: a.shape[0] * 2 // 3, -g:].reshape(-1, 3)]; p = np.concatenate(lados); c = np.median(p, axis=0)
    return c, float((np.abs(p - c).max(axis=1) < 40).mean())


def recortar(im):
    """RGBA sin el fondo liso (magenta o el color uniforme que haya). Devuelve también los avisos."""
    avisos = []; rgba = im.convert('RGBA'); al = np.asarray(rgba.getchannel('A'))
    if (al < 20).mean() > .15: return rgba, avisos          # ya venía con fondo transparente
    a = np.asarray(rgba.convert('RGB')).astype(np.float32); bg, liso = _borde(a)
    if liso < .8: raise Mal('el fondo de la imagen no es liso. Genera otra: el prompt pide un fondo magenta plano, sin suelo ni decorado')
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; mb = min(bg[0], bg[2]) - bg[1]
    if mb > 110:                                               # magenta: transparencia exacta en los bordes
        crudo = 1 - m / mb; alfa = np.clip((crudo - .06) / .8, 0, 1); lejos = ~_vecinos(alfa < .1, max(2, round(max(im.size) / 700))); alfa[lejos] = 1
        k = np.clip(crudo, .15, 1)[..., None]; limpio = np.where((alfa < 1)[..., None], (a - (1 - k) * bg) / k, a); orilla = _vecinos(alfa < .1, max(3, round(max(im.size) / 220)))
        # Cerca del borde no puede quedar reflejo rosa: lo claro vuelve a blanco y lo oscuro se apaga.
        r, g, b = limpio[..., 0], limpio[..., 1], limpio[..., 2]; menor = np.minimum(r, b); rosa = orilla & (menor > g + 8); claro = rosa & (menor > 130); limpio[..., 1] = np.where(claro, menor - 4, g)
        for c in (0, 2): limpio[..., c] = np.where(rosa & ~claro, np.minimum(limpio[..., c], g + 8), limpio[..., c])
    else:                                                      # otro color liso: se vacía solo lo que toca el borde
        igual = np.abs(a - bg).max(axis=2) < 26; f = max(1, math.ceil(max(im.size) / 700)); chico = igual[::f, ::f]; et, _ = _componentes(chico)
        fuera = set(np.unique(np.concatenate([et[0], et[:, 0], et[:, -1]]))) - {0}; g = np.isin(et, list(fuera)); grande = np.asarray(Image.fromarray(g.astype(np.uint8) * 255).resize(im.size, Image.Resampling.NEAREST)) > 127
        vacio = _vecinos(grande, f + 1) & igual; alfa = np.asarray(Image.fromarray(((~vacio) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(max(.7, max(im.size) / 2400)))).astype(np.float32) / 255; limpio = a
        dentro = chico & ~g
        if dentro.mean() > .004: avisos.append('El fondo no es magenta: puede quedar algún hueco sin recortar (entre un brazo y el cuerpo). Si se nota, genera otra con el prompt tal cual.')
    if not .015 < (alfa > .5).mean() < .93: raise Mal('no consigo separar la figura del fondo. Genera otra con el prompt tal cual')
    return Image.fromarray(np.dstack([np.clip(limpio, 0, 255), alfa * 255]).astype(np.uint8), 'RGBA'), avisos


def separar(im, n, busto, suelto=False):
    """Las n figuras de una lámina, de izquierda a derecha; los trozos sueltos se quedan con la más cercana."""
    f = max(1, math.ceil(max(im.size) / 640)); m = np.asarray(im.getchannel('A'))[::f, ::f] > 100; et, tam = _componentes(m); avisos = []
    orden = sorted(range(1, len(tam)), key=lambda i: -tam[i]); grandes = [i for i in orden if tam[i] >= .25 * tam[orden[0]]]
    if n > 1 and len(grandes) < n: raise Mal(f'esperaba {n} figuras separadas y veo {len(grandes)}. Genera otra: no deben tocarse entre sí')
    if len(grandes) > n and not (suelto and n == 1): raise Mal(f'esperaba {n} {"figura" if n == 1 else "figuras"} y veo {len(grandes)}. Genera otra')
    base = orden[:n]; cajas = {}
    for i in base: ys, xs = np.where(et == i); cajas[i] = (xs.min(), ys.min(), xs.max(), ys.max())
    base.sort(key=lambda i: cajas[i][0]); de = {i: i for i in base}
    for i in orden:
        if i in de or tam[i] < 3: continue
        ys, xs = np.where(et == i); x, y = xs.mean(), ys.mean(); de[i] = min(base, key=lambda b: max(cajas[b][0] - x, 0, x - cajas[b][2]) + max(cajas[b][1] - y, 0, y - cajas[b][3]))
    out = []; H, W = m.shape
    for b in base:
        g = np.isin(et, [i for i, d in de.items() if d == b]); x0, y0, x1, y1 = cajas[b]
        if x0 <= 0 or x1 >= W - 1 or y0 <= 0 or (y1 >= H - 1 and not busto): avisos.append(f"{'La figura' if n == 1 else f'La figura {base.index(b) + 1}'} toca el borde de la imagen: puede verse cortada.")
        q = np.asarray(Image.fromarray(_vecinos(g, 2).astype(np.uint8) * 255).resize((W * f, H * f), Image.Resampling.NEAREST).crop((0, 0, *im.size))); c = im.copy(); c.putalpha(Image.fromarray(np.minimum(np.asarray(im.getchannel('A')), q)))
        caja = c.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); out.append(c.crop(caja))
    return out, avisos


def imagen(ident, archivo):
    x = next((x for x in leer(CARPETA / 'lista.json')['imagenes'] if x['id'] == ident), None)
    if not x: raise Mal(f'«{ident}» no está en la lista de imágenes')
    archivo = Path(archivo)
    try: im = ImageOps.exif_transpose(Image.open(archivo)); im.load()
    except Exception: raise Mal('no se puede leer la imagen. Usa JPG, PNG o WebP') from None
    w, h = im.size; avisos = []
    if min(w, h) < 500: raise Mal(f'la imagen es muy pequeña ({w}×{h}). Descárgala de nuevo en 2K')
    if max(w, h) < 1900: avisos.append(f'Mide {w}×{h}. En Flow puedes descargarla en 2K: se verá más nítida en los primeros planos.')
    if x['tipo'] == 'fondo':
        r = FORMATOS[x['formato']]
        if abs(w / h / r - 1) > .3: raise Mal(f"el fondo debe ser {x['formato']} y la imagen mide {w}×{h}. Elige ese formato en Flow y genera otra")
        cw, ch = (w, round(w / r)) if w / h < r else (round(h * r), h); im = im.convert('RGB').crop(((w - cw) // 2, (h - ch) // 2, (w - cw) // 2 + cw, (h - ch) // 2 + ch))
        if max(im.size) > 2880: im.thumbnail((2880, 2880), Image.Resampling.LANCZOS)
        trozos = [im]; ext = '.jpg'
    else:
        if max(w, h) > 3000: im.thumbnail((3000, 3000), Image.Resampling.LANCZOS)
        im, a = recortar(im); avisos += a; trozos, a = separar(im, max(1, len(x['poses'])), x['encuadre'] == 'busto', x['tipo'] == 'objeto'); avisos += a; ext = '.png'
    LISTAS.mkdir(parents=True, exist_ok=True); orig = CARPETA / 'originales'; orig.mkdir(exist_ok=True)
    for f in [*LISTAS.glob(f'{ident}.*'), *(g for g in LISTAS.glob(f'{ident}_*') if re.fullmatch(rf'{ident}_\d', g.stem)), *orig.glob(f'{ident}.*')]: f.unlink()
    nombres = [f'{ident}{f"_{i + 1}" if len(trozos) > 1 else ""}{ext}' for i in range(len(trozos))]
    for t, n in zip(trozos, nombres): t.save(LISTAS / n, **({'quality': 95} if ext == '.jpg' else {}))
    dest = orig / f'{ident}{archivo.suffix.lower()}'; shutil.copy2(archivo, dest)
    guardar(LISTAS / f'{ident}.json', {'original': f'imagenes/originales/{dest.name}', 'archivos': [f'imagenes/listas/{n}' for n in nombres], 'tamanos': [t.size for t in trozos], 'avisos': avisos, 'huella': huella(x)})
    print(f"{ident}: {len(trozos)} {'figura' if len(trozos) == 1 else 'figuras'}", *avisos, sep='\n')


def muestrario():
    """revision/imagenes.png: todo lo que hay, con su nombre y número de pose, para que Claude lo mire de una vez."""
    ims = [(x, n, i) for x in leer(CARPETA / 'lista.json')['imagenes'] if (LISTAS / f"{x['id']}.json").exists() for i, n in enumerate(leer(LISTAS / f"{x['id']}.json")['archivos'])]
    if not ims: raise Mal('todavía no hay imágenes')
    col = 4; cw, ch = 380, 300; W = Image.new('RGB', (col * cw, math.ceil(len(ims) / col) * ch), '#7d8590'); d = ImageDraw.Draw(W)
    for k, (x, n, i) in enumerate(ims):
        m = Image.open(TRABAJO / n).convert('RGBA'); tam = m.size; m.thumbnail((cw - 16, ch - 34), Image.Resampling.LANCZOS); px, py = k % col * cw, k // col * ch
        W.paste(m, (px + (cw - m.width) // 2, py + 26 + (ch - 34 - m.height) // 2), m); d.rectangle((px, py, px + cw - 2, py + 20), fill='black')
        d.text((px + 6, py + 4), f"{x['id']}" + (f' pose={i + 1}' if len(x['poses']) > 1 else '') + f"  {x['tipo']} {tam[0]}x{tam[1]}", fill='yellow')
    f = TRABAJO / 'revision/imagenes.png'; f.parent.mkdir(exist_ok=True); W.save(f); print('revision/imagenes.png')
