"""Se ejecuta dentro de Blender (lo llama estudio3d.py): dibuja con escenas.py los fotogramas que se le piden.
blender -b --factory-startup -P pintar.py -- formato ancho alto muestras carpeta lista.json parte revisar"""
import json, os, sys, time, traceback
from pathlib import Path

MOTOR = Path(__file__).resolve().parent; sys.path[:0] = [str(MOTOR.parent), str(MOTOR)]
A = sys.argv[sys.argv.index('--') + 1:]; W, H, N = map(int, A[1:4]); CARPETA = Path(A[4]); PARTE, REVISAR = A[6], A[7] == '1'


def main():
    import bpy, kit, escenas
    fps = json.loads((MOTOR / 'config.json').read_text(encoding='utf8'))['fps']
    for x in ('PLANOS', 'EFECTOS'):
        if not hasattr(escenas, x): raise ValueError(f'escenas.py debe definir {x}')
    m = kit.Montaje(escenas.PLANOS, fps); S = bpy.context.scene; r = S.render
    if PARTE == '0':
        cortes = [[p.inicio, 'congela' if p.congela else 'rebobina' if p.vuelve else p.entra, p.fin - p.inicio] for p in m.P]; av = []
        for p in m.P:
            if p.fin - p.inicio > 4.6 and not p.vuelve: av.append(f'{p.inicio:.1f} s · {p.fn.__name__}: el plano dura {p.fin - p.inicio:.1f} s; pártelo en dos o tres')
        if m.P[0].fin > 2.6 and m.dur > 12: av.append(f'0.0 s · el primer corte llega a los {m.P[0].fin:.1f} s: para enganchar, antes de 2 s')
        if m.dur / len(m.P) > 3: av.append(f'0.0 s · un plano cada {m.dur / len(m.P):.1f} s de media: apunta a 1,5–2,5 s')
        foley = m.sonido() if hasattr(m, 'sonido') else []; tomas = [m.tomas.get(i) for i in range(len(m.P))]; usadas = [x for x in tomas if x]
        for p, a, b in zip(m.P[1:], tomas, tomas[1:]):
            if a and a == b: av.append(f'{p.inicio:.1f} s · {p.fn.__name__}: repite la toma «{b}» del plano anterior; cambia de ángulo y de tamaño')
        if m.dur > 20:
            if len(set(usadas)) < min(9, len(usadas) * .5): av.append(f'0.0 s · solo hay {len(set(usadas))} tomas distintas en {len(m.P)} planos: usa más variedad')
            if len(escenas.EFECTOS) < m.dur * .35: av.append(f'0.0 s · {len(escenas.EFECTOS)} efectos en {m.dur:.0f} s: faltan golpes, subidas y sonidos de lo que se ve (los pasos y las alas ya van solos)')
            mu = sorted(getattr(escenas, 'MUSICA', [])); (not mu or not any(b[0] - a[1] > .4 for a, b in zip(mu, mu[1:]))) and av.append('0.0 s · la música no para nunca: deja un hueco de 1–1,5 s en el clímax (MUSICA)')
        if REVISAR:
            for p in m.P:
                if p.vuelve: continue
                for q in (.01, .12, .5, .9, .99): m._escena(p, (p.fin - p.inicio) * q); m.revisar(p, 0)
        (CARPETA / 'datos.json').write_text(json.dumps({'efectos': [list(x) for x in escenas.EFECTOS], 'musica': [list(x) for x in getattr(escenas, 'MUSICA', [])], 'rotulos': [list(x) for x in getattr(escenas, 'ROTULOS', [])], 'foley': foley, 'ambiente': kit.ambiente_sonoro(m), 'cortes': cortes, 'avisos': av + kit.AVISOS}, ensure_ascii=False), encoding='utf8')
    r.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] or bpy.app.version >= (5, 0) else 'BLENDER_EEVEE_NEXT'
    r.resolution_x, r.resolution_y, S.eevee.taa_render_samples, r.fps = W, H, N, fps; S.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 96; r.use_persistent_data = True
    with open(CARPETA / f'post_{os.getpid()}.jsonl', 'a', encoding='utf8') as h:
        for n in json.loads(Path(A[5]).read_text()):
            post = m.dibujar(n); tmp = CARPETA / f'tmp_{PARTE}_{n}.jpg'; r.filepath = str(tmp); bpy.ops.render.render(write_still=True)
            h.write(json.dumps([n, post]) + '\n'); h.flush(); os.replace(tmp, CARPETA / f'{n:06d}.jpg')


try: main()
except BaseException as x:
    seg = getattr(sys.modules.get('kit'), 'RELOJ', [0])[0]
    print(f'###ERROR {type(x).__name__} (segundo {seg:.2f}): {x}\n' + ''.join(traceback.format_exc().splitlines(True)[-14:]), flush=True); sys.stdout.flush(); os._exit(3)
