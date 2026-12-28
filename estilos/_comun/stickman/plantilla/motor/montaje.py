"""Lo que la persona cambia en el editor (edicion/montaje.json) sin tocar las escenas: cortes, subtítulos, sonidos y lo que pone encima.

Los tiempos son segundos del original, salvo los de la música, que va seguida sobre el vídeo ya montado. Sin montaje.json todo queda como estaba.
clips [[de, a]] en orden · subtitulos [{inicio, fin, texto, destacar, estilo}] · estiloSub · voz {vol, lineas: {n: vol}} · musica [[ini, fin o null, id, vol]]
efectos {cambios: {"segundo|id": {t, vol, quitar}}, nuevos: [{t, sonido, vol}]} · encima [{tipo, inicio, fin, …}]   (los valida apps/server/src/proyectos/edicion.ts)
«huella» es la de la voz: si la voz cambia, los tiempos del montaje ya no valen y no se aplica.
"""
import hashlib, json


def huella_voz(T): return hashlib.sha1('|'.join(f"{l['inicio']:.3f}-{l['fin']:.3f}-{l['texto']}" for l in T['lineas']).encode()).hexdigest()[:16]
def clave(t, i): return f'{t:.3f}|{i}'


class Montaje:
    def __init__(self, N, f):
        self.N, self.f = N, f; self.T = N.leer(f'voz/tiempos_{f}.json'); self.n = round(self.T['duracion'] * N.FPS); a = N.TRABAJO / 'edicion/montaje.json'
        t = json.loads(a.read_text(encoding='utf8')) if a.exists() else {}; d = t.get(f); self.rev = t.get('rev', 0)
        self.d = d if d and d.get('huella') == huella_voz(self.T) else {}
        v = [(max(0, round(a * N.FPS)), min(self.n, round(b * N.FPS))) for a, b in self.d.get('clips') or []]
        self.clips = []
        for x in v:
            if self.clips and self.clips[-1][1] == x[0] < x[1]: self.clips[-1] = (self.clips[-1][0], x[1])      # partido, pero sin quitar nada
            elif x[1] > x[0]: self.clips.append(x)
        self.clips = self.clips or [(0, self.n)]; self.cortado = self.clips != [(0, self.n)]
        self.cuadros = [i for a, z in self.clips for i in range(a, z)]      # fotograma del original que va en cada uno del vídeo
        self.duracion = len(self.cuadros) / N.FPS

    def salida(self, ini, fin):
        """Dónde cae un trozo del original en el vídeo montado: [(inicio, fin, inicio en el original)], uno por clip que lo enseña."""
        r = []; o = 0; q = self.N.FPS
        for a, z in self.clips:
            x, y = max(ini, a / q), min(fin, z / q)
            if y > x + 1e-6: r.append((o + x - a / q, o + y - a / q, x))
            o += (z - a) / q
        return r

    # ---------- subtítulos y lo de encima ----------
    def con_subtitulos(self): return self.N.opciones()['estilo'].get('subtitulos', 'si') == 'si' or not self.N.narrado()
    def subtitulos(self, otros=None):
        """Los del vídeo en segundos del original, con su aspecto. «otros»: los de otro idioma, que solo toman el aspecto general."""
        g = self.d.get('estiloSub') or {}; subs = otros if otros is not None else self.d.get('subtitulos') if self.d.get('subtitulos') is not None else self.T['subtitulos']
        return [{**s, 'estilo': {**g, **(s.get('estilo') or {})}} for s in subs]
    def para_srt(self, subs):
        r = []
        for s in subs:
            for a, b, _ in self.salida(s['inicio'], s['fin']):
                if r and r[-1]['texto'] == s['texto'] and abs(r[-1]['fin'] - a) < .01: r[-1]['fin'] = b      # un corte que no quita nada
                elif b - a > .08: r.append({'inicio': round(a, 3), 'fin': round(b, 3), 'texto': s['texto']})
        return sorted(r, key=lambda x: x['inicio'])
    def encima(self): return self.d.get('encima') or []
    def capas(self, subs, cuadros):
        """Qué capa lleva cada fotograma del original: (capas distintas, número de capa por fotograma)."""
        q = self.N.FPS; e = [{k: v for k, v in x.items() if k not in ('id', 'inicio', 'fin')} for x in self.encima()]; s = [{k: x[k] for k in ('texto', 'destacar', 'estilo') if x.get(k)} for x in subs]
        lista = []; ya = {}; cual = []
        for i in cuadros:
            t = i / q + 1e-6; k = (next((j for j, x in enumerate(subs) if x['inicio'] <= t < x['fin']), None), tuple(j for j, x in enumerate(self.encima()) if x['inicio'] <= t < x['fin']))
            if k not in ya: ya[k] = len(lista); lista.append({'sub': None if k[0] is None else s[k[0]], 'encima': [e[j] for j in k[1]]})
            cual.append(ya[k])
        return lista, cual

    # ---------- sonido ----------
    def musica(self, original):
        m = self.d.get('musica')
        if m is None:
            if not original or not self.cortado: return original
            m = [[a, b if b < self.n / self.N.FPS - .1 else None, *x] for a, b, *x in original]
        return [(a, min(b if b is not None else self.duracion, self.duracion), *x) for a, b, *x in m if a < self.duracion - .05]
    def efectos(self, original):
        c = self.d.get('efectos') or {}; h = c.get('cambios') or {}; r = []; fin = self.n / self.N.FPS
        for t, i, vol, *_ in original:
            x = h.get(clave(t, i), {})
            if not x.get('quitar'): r.append((x.get('t', t), i, x.get('vol', vol)))
        r += [(x['t'], x['sonido'], x['vol']) for x in c.get('nuevos') or []]
        if not self.d: return r
        return sorted((s[0][0], i, vol) for t, i, vol in r for s in [self.salida(t, min(fin, t + 1 / self.N.FPS))] if s)
    def ambiente(self, original): return [(a, b, i, l) for x, y, i, l in original for a, b, _ in self.salida(x, y) if b - a > .3] if self.cortado else original
    def cambia_voz(self): v = self.d.get('voz') or {}; return self.cortado or v.get('vol', 1) != 1 or any(x != v.get('vol', 1) for x in (v.get('lineas') or {}).values())
    def voz(self, wav):
        """Aplica a un WAV estéreo de 48 kHz (tiempo del original) el volumen de cada frase y los cortes, con fundidos de 8 ms para que no chasquee."""
        import numpy as np, wave
        v = self.d.get('voz') or {}; g = v.get('vol', 1); q = self.N.FPS
        with wave.open(str(wav)) as h: x = np.frombuffer(h.readframes(h.getnframes()), dtype=np.int16).reshape(-1, 2).astype(np.float32)
        x = np.pad(x, ((0, max(0, round(self.n / q * 48000) - len(x))), (0, 0))); vol = np.full(len(x), g, dtype=np.float32); L = self.T['lineas']
        for k, y in (v.get('lineas') or {}).items():
            k = int(k)
            if k < len(L): a = max(0, L[k]['inicio'] - .05); b = L[k]['fin'] + .25; b = min(b, L[k + 1]['inicio'] - .05) if k + 1 < len(L) else b; vol[int(a * 48000):int(b * 48000)] = y
        if v.get('lineas'): vol = np.convolve(np.pad(vol, 240, mode='edge'), np.ones(480, dtype=np.float32) / 480, 'same')[240:240 + len(x)]
        x *= vol[:, None]; r = []; fundido = np.linspace(0, 1, 384, dtype=np.float32)[:, None]
        for a, z in self.clips:
            y = x[round(a / q * 48000):round(z / q * 48000)].copy()
            if len(y) > 800:
                if a: y[:384] *= fundido
                if z < self.n: y[-384:] *= fundido[::-1]
            r.append(y)
        with wave.open(str(wav), 'wb') as h: h.setnchannels(2); h.setsampwidth(2); h.setframerate(48000); h.writeframes(np.clip(np.concatenate(r), -32768, 32767).astype(np.int16).tobytes())
