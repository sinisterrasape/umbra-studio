"""Mundo 3D del estilo B8 (se ejecuta dentro de Blender). La guía de uso está en kit.py; aquí, cómo está hecho."""
import bpy, bmesh, math, random, sys
from mathutils import Vector, Quaternion, Matrix, noise
from tiempos import cargar

A = sys.argv[sys.argv.index('--') + 1:]; FORMATO = A[0]; VERTICAL = FORMATO == 'vertical'; T = cargar(FORMATO)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; COL = S.collection; pi = math.pi
RELOJ = [0.]                           # segundo del vídeo que se está dibujando
DESTINO = [COL]; NUEVOS = []; AVISOS = []
def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in v) + (1,)
def suave(a, b, x): x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def mez(a, b, k): return a + (b - a) * k
def v3(a, b, k): return tuple(mez(x, y, k) for x, y in zip(a, b))
def sal(u): return 1 - (1 - max(0, min(1, u))) ** 3      # arranca rápido y frena
def ent(u): return max(0, min(1, u)) ** 3                # arranca lento y acelera

# ---------- materiales de dibujo animado ----------
G = bpy.data.node_groups.new('Toon', 'ShaderNodeTree')
G.interface.new_socket('Color', in_out='INPUT', socket_type='NodeSocketColor'); G.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
def nodo(t, tipo, **k):
    n = t.nodes.new(tipo)
    for a, b in k.items(): setattr(n, a, b)
    return n
gi, go = nodo(G, 'NodeGroupInput'), nodo(G, 'NodeGroupOutput'); L = G.links.new
dif = nodo(G, 'ShaderNodeBsdfDiffuse'); s2 = nodo(G, 'ShaderNodeShaderToRGB'); bw = nodo(G, 'ShaderNodeRGBToBW'); ra = nodo(G, 'ShaderNodeValToRGB')
ra.color_ramp.interpolation = 'LINEAR'; e = ra.color_ramp.elements; e[0].position, e[1].position = .16, .19; e[0].color = (0, 0, 0, 1); e[1].color = (.62, .62, .62, 1); q = e.new(.62); q.color = (.62, .62, .62, 1); q = e.new(.66); q.color = (1, 1, 1, 1)
som = nodo(G, 'ShaderNodeRGB'); luz = nodo(G, 'ShaderNodeRGB'); mx = nodo(G, 'ShaderNodeMixRGB'); mu = nodo(G, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); mu.inputs[0].default_value = 1; em = nodo(G, 'ShaderNodeEmission')
dif.inputs[0].default_value = (1, 1, 1, 1); L(dif.outputs[0], s2.inputs[0]); L(s2.outputs[0], bw.inputs[0]); L(bw.outputs[0], ra.inputs[0]); L(ra.outputs[0], mx.inputs[0]); L(som.outputs[0], mx.inputs[1]); L(luz.outputs[0], mx.inputs[2]); L(mx.outputs[0], mu.inputs[1]); L(gi.outputs[0], mu.inputs[2]); L(mu.outputs[0], em.inputs[0]); L(em.outputs[0], go.inputs[0])
def tinte(s, l): som.outputs[0].default_value = s; luz.outputs[0].default_value = l

MATERIA = {'oro': ('#ffe68a', '#f5b51e', '#dc9414', (1.6, 1.35, .7)), 'piedra': ('#dddbd4', '#aaa8a5', '#7c7a7d', (.9, .9, .95)), 'hielo': ('#effcff', '#9fd8ee', '#5fa9cf', (1.1, 1.5, 1.7)),
           'sombra': ('#4a4160', '#241e33', '#120e1c', (.5, .25, .8)), 'fuego': ('#ffe27a', '#ff8a2a', '#c43a14', (1.8, 1.1, .4)), 'vida': None}
class Onda:
    """Transformación que se extiende desde un punto por todos los materiales de un personaje, objeto o lugar."""
    def __init__(s): s.c, s.r, s.ramp, s.bor, s.tipo, s.ultimo = [], [], [], [], 'oro', None
    def pon(s, radio=0, centro=None, tipo='oro'):
        if (radio, centro, tipo) == s.ultimo: return
        s.ultimo = (radio, centro, tipo); radio > 0 and suena(id(s), True, 'cambio_' + tipo, .5, True)
        for r in s.r: r.outputs[0].default_value = radio if radio > 0 else -9
        if centro is not None:
            for c in s.c: c.inputs[1].default_value = centro
        if tipo != s.tipo:
            s.tipo = tipo; *cs, b = MATERIA[tipo]
            for e in s.ramp:
                for x, c in zip(e.color_ramp.elements, cs): x.color = lin(c)
            for x in s.bor: x.inputs[2].default_value = (*b, 1)
ONDA = [Onda()]; _MATS = {}
def mat(color, plano=False, textura=None, onda=None):
    O = onda or ONDA[0]; clave = (color, plano, textura, id(O))
    if clave in _MATS: return _MATS[clave]
    m = bpy.data.materials.new('M'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = nodo(t, 'ShaderNodeOutputMaterial'); c = nodo(t, 'ShaderNodeRGB'); c.outputs[0].default_value = lin(color); sal_ = c.outputs[0]; k = t.links.new
    if textura: sal_ = textura(t, sal_)
    if O is not SIN:
        geo = nodo(t, 'ShaderNodeNewGeometry'); d = nodo(t, 'ShaderNodeVectorMath', operation='DISTANCE'); d.inputs[1].default_value = (0, 0, -999); ru = nodo(t, 'ShaderNodeTexNoise'); ru.inputs['Scale'].default_value = 5
        su = nodo(t, 'ShaderNodeMath', operation='MULTIPLY_ADD'); su.inputs[1].default_value = .5; r = nodo(t, 'ShaderNodeValue'); r.outputs[0].default_value = -9; me = nodo(t, 'ShaderNodeMath', operation='LESS_THAN'); bo = nodo(t, 'ShaderNodeMath', operation='LESS_THAN'); ad = nodo(t, 'ShaderNodeMath', operation='ADD'); ad.inputs[1].default_value = .1
        k(geo.outputs['Position'], d.inputs[0]); k(geo.outputs['Position'], ru.inputs['Vector']); k(ru.outputs[0], su.inputs[0]); k(d.outputs['Value'], su.inputs[2]); k(su.outputs[0], me.inputs[0]); k(r.outputs[0], me.inputs[1]); k(r.outputs[0], ad.inputs[0]); k(su.outputs[0], bo.inputs[0]); k(ad.outputs[0], bo.inputs[1])
        a = nodo(t, 'ShaderNodeMixRGB'); a.inputs[2].default_value = (1.6, 1.35, .7, 1); k(bo.outputs[0], a.inputs[0]); k(sal_, a.inputs[1]); b = nodo(t, 'ShaderNodeMixRGB'); k(me.outputs[0], b.inputs[0]); k(a.outputs[0], b.inputs[1])
        ref = nodo(t, 'ShaderNodeLayerWeight'); ref.inputs[0].default_value = .35; rr = nodo(t, 'ShaderNodeValToRGB'); rr.color_ramp.interpolation = 'CONSTANT'; ee = rr.color_ramp.elements; ee[1].position = .28; ee.new(.62)
        for x, h in zip(ee, MATERIA['oro']): x.color = lin(h)
        k(ref.outputs['Facing'], rr.inputs[0]); k(rr.outputs[0], b.inputs[2]); sal_ = b.outputs[0]; O.c.append(d); O.r.append(r); O.ramp.append(rr); O.bor.append(a)
    if plano: x = nodo(t, 'ShaderNodeEmission')
    else: x = nodo(t, 'ShaderNodeGroup'); x.node_tree = G
    k(sal_, x.inputs[0]); k(x.outputs[0], o.inputs[0]); _MATS[clave] = m; return m
SIN = Onda()                           # para lo que nunca se transforma
NEGRO = mat('#1a0f14', True, onda=SIN); NEGRO.use_backface_culling = True; NEGRO.use_backface_culling_shadow = True
ORO_, MARMOL, ROJO = '#ffbe2e', '#fbe3c0', '#b4472f'

# ---------- mallas ----------
def obj(nombre, bm, m, padre=None, borde=.016, liso=True, mods=()):
    me = bpy.data.meshes.new(nombre); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if bm.faces else None; bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nombre, me); DESTINO[0].objects.link(o); NUEVOS.append(o); me.materials.append(mat(m) if isinstance(m, str) else m)
    for p in me.polygons: p.use_smooth = liso
    for tipo, k in mods:
        x = o.modifiers.new(tipo, tipo)
        for a, b in k.items(): setattr(x, a, b)
    if borde:
        me.materials.append(NEGRO); x = o.modifiers.new('Borde', 'SOLIDIFY'); x.thickness = borde; x.offset = 1; x.use_flip_normals = True; x.use_rim = False; x.material_offset = 1
    if padre: o.parent = padre
    return o
def bola(bm, c, r, sub=3):
    r = (r,) * 3 if isinstance(r, (int, float)) else r; bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))
def torno(bm, perfil, n=32, onda=None, c=(0, 0)):
    """Superficie de revolución: perfil = [(radio, z)…]; onda(ang, k) multiplica el radio."""
    an = []
    for i, (r, z) in enumerate(perfil):
        an.append([bm.verts.new((c[0] + r * (onda(2 * pi * j / n, i / (len(perfil) - 1)) if onda else 1) * math.cos(2 * pi * j / n), c[1] + r * (onda(2 * pi * j / n, i / (len(perfil) - 1)) if onda else 1) * math.sin(2 * pi * j / n), z)) for j in range(n)])
    for a, b in zip(an, an[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(an[0][::-1]); bm.faces.new(an[-1])
def caja(bm, c, t): bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*t, 1)))
def mechon(bm, pts, r0, r1, n=9):
    """Cadena de bolas por una curva: un mechón de pelo."""
    P = [Vector(p) for p in pts]
    for i in range(n):
        u = i / (n - 1); q = P[:]
        while len(q) > 1: q = [a.lerp(b, u) for a, b in zip(q, q[1:])]
        bola(bm, q[0], mez(r0, r1, u ** 1.4), 2)
def vacio(n, padre=None): o = bpy.data.objects.new(n, None); DESTINO[0].objects.link(o); o.parent = padre; return o

# ---------- personajes: miran a +X con giro=0 ----------
CADERA, HOMBRO, MUSLO, BRAZO = .62, 1.12, .335, .30
def _mezcla(a, b, k): x, y = [[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b)]; return '#' + ''.join(f'{round(mez(p, q, k)):02x}' for p, q in zip(x, y))
def _boca(n, padre, color):
    """Boca con dientes y lengua; la forma 'r' la curva: 1 sonríe, −1 se entristece."""
    bm = bmesh.new(); bola(bm, (0, 0, 0), (.03, .06, .05)); o = obj(n + 'Boca', bm, color, padre, .008); todo = [o]
    for c, t, col in (((.014, 0, .030), (.022, .044, .013), '#ffffff'), ((.012, 0, -.026), (.022, .034, .018), '#e8705f')): bm = bmesh.new(); bola(bm, c, t); todo.append(obj(n + 'Diente', bm, mat(col, True), o, 0))
    for x in todo:
        x.shape_key_add(name='Base'); k = x.shape_key_add(name='r'); k.slider_min = -1
        for v in k.data: y, z = v.co.y, v.co.z; v.co.z = z * (.30 if z > 0 else 1) + .052 * (y / .06) ** 2 - .018; v.co.y = y * 1.35
    o['partes'] = 1; o_partes[o.name] = todo; return o
o_partes = {}
class Figura:
    def __init__(s, n, pelo='#5a3220', tunica='#fff0d8', banda='#c8322b', barba=0, corona=None, capa=None, escala=1, piel='#fff1e6', peinado='melena', alas=None, cuernos=False, hocico=False, ciclope=False, casco=None):
        antes = ONDA[0]; s.onda = ONDA[0] = Onda(); n0 = len(NUEVOS); s.nombre, s.escala, s.giro = n, escala, 0; FIGURAS.append(s)
        PIEL, PALO, DORADO, OJO, BOCA, BRILLO = mat(piel), mat('#1d1218', True), mat(ORO_), mat('#0d080a', True), mat('#7a1f1f', True), mat('#ffffff', True)
        s.raiz = vacio(n); s.raiz.scale = (escala,) * 3; s.cuerpo = vacio(n + 'C', s.raiz); s.cabeza = vacio(n + 'K', s.cuerpo); s.raiz.rotation_mode = s.cuerpo.rotation_mode = s.cabeza.rotation_mode = 'XYZ'
        P, TU, B = mat(pelo), mat(tunica), mat(banda); W = s.cuerpo; K = s.cabeza
        plie = lambda a, k: 1 + (.02 + .07 * (1 - k)) * math.cos(9 * a) + .03 * (1 - k) * math.sin(4 * a + 1)
        bm = bmesh.new(); torno(bm, [(.30, -.16), (.29, -.10), (.25, .06), (.205, .24), (.17, .40), (.145, .50), (.09, .56)], 72, plie); s.tun = obj(n + 'Tunica', bm, TU, W)
        bm = bmesh.new(); torno(bm, [(.303, -.175), (.312, -.165), (.303, -.115), (.29, -.11)], 72, plie); s.orla = obj(n + 'Orla', bm, DORADO, W, .01)
        bm = bmesh.new()
        for i in range(30):                                    # banda cruzada del hombro a la cadera
            u = i / 29; a = mez(-2.5, .75, u); r = mez(.165, .262, u); bola(bm, (r * math.cos(a), r * math.sin(a), mez(.49, .02, u)), (.045, .045, .062), 2)
        s.banda = obj(n + 'Cruz', bm, B, W, .012, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.018)), ('SMOOTH', dict(iterations=6))])
        for o in (s.tun, s.orla, s.banda):                     # la tela se balancea
            o.shape_key_add(name='Base')
            for j, eje in enumerate('xy'):
                k = o.shape_key_add(name=eje)
                for v in k.data: v.co[j] += .16 * max(0, (.45 - v.co.z) / .6) ** 1.6
        bm = bmesh.new(); bola(bm, (.10, -.13, .50), (.055, .055, .055)); obj(n + 'Broche', bm, DORADO, W, .012)
        # cabeza (centro en el origen del vacío)
        bm = bmesh.new(); bola(bm, (0, 0, 0), (.255, .25, .26), 4); obj(n + 'Cara', bm, PIEL, K, .014)
        s.ojos = []; s.cejas = []; gordo = 1.7 if ciclope else 1
        for y in ((0,) if ciclope else (-.10, .10)):
            bm = bmesh.new(); bola(bm, (0, 0, 0), (.024, .042 * gordo, .064 * gordo)); o = obj(n + 'Ojo', bm, OJO, K, 0); s.ojos.append((o, y))
            bm = bmesh.new(); bola(bm, (.016, -.012, .02), (.01, .011, .014), 2); obj(n + 'Br', bm, BRILLO, o, 0)
            bm = bmesh.new(); bola(bm, (0, 0, 0), (.02, .06 * gordo, .016)); o = obj(n + 'Ceja', bm, P, K, .008); s.cejas.append((o, y, .055 if ciclope else 0))
        s.bx, s.bz = (.375, -.15) if hocico else (.262, -.115)
        if hocico:
            bm = bmesh.new(); bola(bm, (.22, 0, -.10), (.16, .15, .115)); obj(n + 'Hocico', bm, PIEL, K, .014)
            bm = bmesh.new(); [bola(bm, (.368, y, -.055), (.012, .018, .014), 2) for y in (-.05, .05)]; obj(n + 'Nariz', bm, OJO, K, 0)
        s.boca = _boca(n, K, BOCA); s.boca.location = (s.bx, 0, s.bz); s.gotas = []
        for y in (-1, 1):
            if not hocico and not ciclope: bm = bmesh.new(); bola(bm, (.198, .152 * y, -.055), (.012, .040, .024), 2); o = obj(n + 'Mejilla', bm, mat(_mezcla(piel, '#ff6f61', .42)), K, 0); o.rotation_euler = (0, 0, 0)
            for tipo in 'ls': bm = bmesh.new(); bola(bm, (0, 0, 0), (.016, .016, .020), 2); bola(bm, (0, 0, .020), (.009, .009, .016), 2); s.gotas.append((obj(n + 'Gota', bm, mat('#8fdcff', True), K, .006), y, tipo))
        R = random.Random(n); bm = bmesh.new(); largo = {'corto': .25, 'melena': 1, 'coletas': .8, 'largo': 2.1}.get(peinado, 0); fino = [('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.014)), ('SMOOTH', dict(iterations=5))]
        if peinado != 'calvo': bola(bm, (-.10, 0, .07), (.27, .285, .275), 3)
        if peinado == 'serpientes':
            for i in range(22):
                a = mez(.5, 2 * pi - .5, (i * .618) % 1); r = .36 + .16 * R.random(); z = .02 + .50 * R.random(); c_, s_ = math.cos(a), math.sin(a)
                mechon(bm, [(-.05 + .12 * c_, .14 * s_, .24), (-.05 + r * .8 * c_, r * .9 * s_, z + .16), (-.05 + r * c_, r * 1.1 * s_, z - .14), (-.05 + (r + .12) * c_, (r + .12) * s_, z)], .052, .034, 11); bola(bm, (-.05 + (r + .15) * c_, (r + .15) * s_, z + .01), (.055, .055, .04), 2)
        elif largo:
            for i in range(20):                                    # mechones que salen de la coronilla y caen
                a = mez(1.25, 2 * pi - 1.25, i / 19); c_, s_ = math.cos(a), math.sin(a); al = .10 + .20 * R.random(); caida = largo * (mez(.05, .40, abs(math.sin(a / 2))) + .08 * R.random())
                mechon(bm, [(-.05 + .14 * c_, .14 * s_, .25), (-.03 + .32 * c_, .33 * s_, al), (-.03 + .33 * c_, .34 * s_, al - caida), (-.03 + .44 * c_, .45 * s_, al - caida - .02), (-.03 + .43 * c_, .44 * s_, al - caida + .08)], .10, .035, 9 if largo < 2 else 14)
            for i in range(7): y = mez(-.2, .2, i / 6); mechon(bm, [(-.05, y * .5, .30), (.12, y * .9, .37), (.22, y * 1.3, .30), (.215, y * 1.6, .225)], .075, .026)
        if peinado == 'coletas':
            for y in (-1, 1): mechon(bm, [(-.05, .27 * y, .10), (-.08, .46 * y, .16), (-.10, .50 * y, -.08), (-.08, .46 * y, -.30)], .085, .035, 11)
        if bm.verts: obj(n + 'Pelo', bm, P, K, .016, mods=fino)
        else: bm.free()
        if barba:
            bm = bmesh.new()
            for i in range(17):
                a = mez(-1.5, 1.5, i / 16); c_, s_ = math.cos(a), math.sin(a); b = barba * (.55 + .45 * c_) + .03 * R.random()
                mechon(bm, [(.17 * c_, .235 * s_, -.06 - .13 * c_), (.25 * c_, .26 * s_, -.21), (.25 * c_, .23 * s_, -.19 - b * .8), (.28 * c_ + .02, .23 * s_, -.16 - b), (.31 * c_ + .02, .23 * s_, -.12 - b)], .06, .022)
            for y in (-1, 1): mechon(bm, [(.262, .012 * y, -.045), (.275, .07 * y, -.035), (.245, .13 * y, -.075), (.24, .15 * y, -.04)], .028, .012)
            obj(n + 'Barba', bm, P, K, .015, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.014)), ('SMOOTH', dict(iterations=3))])
        if cuernos:
            bm = bmesh.new(); [mechon(bm, [(0, .20 * y, .20), (.02, .42 * y, .24), (.04, .52 * y, .36), (.08, .46 * y, .56)], .062, .016, 30) for y in (-1, 1)]; obj(n + 'Cuernos', bm, '#f3e3c3', K, .012, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.014))])
        if casco:
            bm = bmesh.new(); torno(bm, [(.315, .10), (.325, .13), (.315, .21), (.26, .30), (.15, .365), (.02, .39)], 40); o = obj(n + 'Casco', bm, DORADO, K, .014); o.location = (-.03, 0, 0); bm = bmesh.new()
            for i in range(16): a = mez(.55, 3.0, i / 15); bola(bm, (-.03 + .36 * math.cos(a), 0, .10 + .38 * math.sin(a)), (.07, .035, .07), 2)
            obj(n + 'Penacho', bm, casco if isinstance(casco, str) else '#c8322b', K, .012)
        elif corona in (True, 'corona'):
            bm = bmesh.new(); N = 48; an = [[], [], [], []]
            for j in range(N):
                a = 2 * pi * j / N; h = .11 + .10 * abs(math.cos(a * 3.5)) ** 2.2
                for k, (r, z) in enumerate(((.285, .0), (.30, h), (.275, h), (.262, .0))): an[k].append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            for k in range(4):
                for j in range(N): bm.faces.new((an[k][j], an[k][(j + 1) % N], an[(k + 1) % 4][(j + 1) % N], an[(k + 1) % 4][j]))
            o = obj(n + 'Corona', bm, DORADO, K, .014, liso=False); o.location = (-.02, 0, .235); o.rotation_euler = (0, -.10, 0)
        elif corona == 'laurel':
            bm = bmesh.new()
            for i in range(26): a = mez(.35, 2 * pi - .35, i / 25); bola(bm, (-.02 + .335 * math.cos(a), .335 * math.sin(a), .19 + .022 * (-1) ** i), (.035, .035, .05), 2)
            obj(n + 'Laurel', bm, '#7fae3e', K, .010)
        elif corona == 'diadema':
            bm = bmesh.new(); bola(bm, (0, 0, 0), 1, 4)
            for v in list(bm.verts):
                if abs(v.co.z) > .075: bm.verts.remove(v)
            for v in bm.verts: r = math.hypot(v.co.x, v.co.y); v.co.x *= .345 / r; v.co.y *= .345 / r; v.co.z *= .42
            o = obj(n + 'Diadema', bm, DORADO, K, .012, mods=[('SOLIDIFY', dict(thickness=.03))]); o.location = (-.02, 0, .165); o.rotation_euler = (0, -.12, 0)
            bm = bmesh.new(); bola(bm, (.335, 0, .20), (.03, .045, .045)); obj(n + 'Gema', bm, DORADO, K, .01)
        # capa con onda que viaja (dos formas en cuadratura)
        s.capa = None
        if capa:
            bm = bmesh.new(); nu, nv = 16, 18; g = []
            for j in range(nv + 1):
                v = j / nv
                g.append([bm.verts.new((-.13 - .20 * v - .03 * math.cos(6 * pi * i / nu) * v, (i / nu - .5) * mez(.30, .74, v), .50 - .98 * v)) for i in range(nu + 1)])
            for j in range(nv):
                for i in range(nu): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            s.capa = obj(n + 'Capa', bm, mat(capa), W, .014, mods=[('SOLIDIFY', dict(thickness=.018))]); s.capa.shape_key_add(name='Base')
            for nom, fa in (('a', 0), ('b', pi / 2)):
                k = s.capa.shape_key_add(name=nom); k.slider_min = -1
                for p in k.data: v = (.50 - p.co.z) / .98; p.co.x += .12 * v * math.sin(5.5 * v + 2 * p.co.y + fa); p.co.y += .05 * v * math.cos(5 * v + fa)
            k = s.capa.shape_key_add(name='vuelo')
            for p in k.data: v = (.50 - p.co.z) / .98; p.co.x -= .55 * v ** 1.3; p.co.z += .22 * v ** 2
        s.alas = []
        for y in ((-1, 1) if alas else ()):
            bm = bmesh.new(); mechon(bm, [(0, 0, 0), (-.04, .22 * y, .22), (-.05, .42 * y, .30)], .05, .035, 10)
            for i in range(11):
                k = i / 10; a = mez(.75, -.95, k); L = mez(.80, .42, k); r0 = Vector((-.02, .05 * y + .36 * y * (1 - k), .27 * (1 - k)))
                for j in range(26): q = j / 25; p = r0 + Vector((-.03, y * math.cos(a), math.sin(a))) * L * q; bola(bm, p, (.016, .052 * (1 - .45 * q), .052 * (1 - .45 * q)), 2)
            o = obj(n + 'Ala', bm, alas if isinstance(alas, str) else '#fff7e8', W, .012, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.016))]); o.location = (-.17, .05 * y, .40); s.alas.append((o, y))
        # extremidades
        s.seg = {}
        for l in 'ID':
            for p, r in (('muslo', .030), ('pierna', .028), ('brazo', .026), ('ante', .024)):
                bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=r, radius2=r, depth=1); bola(bm, (0, 0, .5), (r, r, r / .3), 2); bola(bm, (0, 0, -.5), (r, r, r / .3), 2); o = obj(n + p + l, bm, PALO, s.raiz, 0); o.rotation_mode = 'QUATERNION'; s.seg[p + l] = o
            bm = bmesh.new(); bola(bm, (.05, 0, .012), (.095, .045, .036)); s.seg['pie' + l] = obj(n + 'Pie' + l, bm, PALO, s.raiz, 0); s.seg['pie' + l].rotation_mode = 'XYZ'
            bm = bmesh.new(); bola(bm, (0, 0, .03), (.055, .05, .06))
            for d in range(4): y = (d - 1.5) * .027; mechon(bm, [(.012, y, .06), (.02, y * 1.15, .10), (.03, y * 1.25, .125)], .019, .015, 4)
            mechon(bm, [(.02, -.045, .02), (.045, -.07, .05), (.05, -.072, .075)], .02, .016, 4); s.seg['mano' + l] = obj(n + 'Mano' + l, bm, PIEL, s.raiz, .011, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=.008)), ('SMOOTH', dict(iterations=2))]); s.seg['mano' + l].rotation_mode = 'QUATERNION'
        s.piezas = NUEVOS[n0:]; ONDA[0] = antes; s.visible = True; s.guarda()
    def guarda(s): ver(s, False); s.M = None
    def tramo(s, o, a, b): d = b - a; o.location = (a + b) / 2; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); o.scale = (1, 1, d.length)
    def ik(s, a, b, l, pista):
        d = b - a; D = min(d.length, 2 * l * .999); u = d.normalized(); b = a + u * D; p = pista - u * pista.dot(u); p.normalize(); return a + u * D / 2 + p * math.sqrt(max(0, l * l - D * D / 4)), b
    def mundo(s, p): return s.M @ Vector(p)                # punto del personaje → punto del lugar
    def cara(s): return s.cab_m.translation.copy()
    def mano(s, l='D'): return s.mundo(s.seg['mano' + l].location + s.seg['mano' + l].rotation_quaternion @ Vector((0, 0, .06)))
    def pose(s, *partes, **k):
        p = dict(BASE)
        for d in (*partes, k): p.update(d)
        malos = set(p) - set(BASE)
        if malos: raise ValueError(f'pose() no conoce {sorted(malos)}; usa {sorted(BASE)}')
        t = RELOJ[0]; fa = sum(map(ord, s.nombre)); g = SimpleNamespace(**p); quieto = 0 if g.fijo else 1; ver(s, True); s.giro = g.giro
        s.raiz.location = (g.x, g.y, g.z); s.raiz.rotation_euler = (0, 0, math.radians(g.giro)); s.M = Matrix.Translation((g.x, g.y, g.z)) @ Matrix.Rotation(math.radians(g.giro), 4, 'Z') @ Matrix.Scale(s.escala, 4)
        cz = CADERA + g.alto + quieto * .006 * math.sin(t * 2.6 + fa); s.cuerpo.location = (0, 0, cz); s.cuerpo.rotation_euler = (g.lado, g.incl + quieto * .012 * math.sin(t * 2.6 + fa), 0); M = Matrix.Translation((0, 0, cz)) @ s.cuerpo.rotation_euler.to_matrix().to_4x4()
        cab = Vector(g.cab) + quieto * Vector((0, .02 * math.sin(t * 1.7 + fa), .03 * math.sin(t * 1.1 + fa)))
        if g.mira:                                         # la cabeza gira hacia un punto del lugar
            q = (s.M @ M @ Matrix.Translation((.02, 0, .80))).inverted() @ Vector(g.mira); cab = Vector((cab[0], max(-.55, min(.55, -math.atan2(q.z, math.hypot(q.x, q.y)))), max(-1.15, min(1.15, math.atan2(q.y, q.x)))))
        s.cabeza.location = (.02, 0, .80); s.cabeza.rotation_euler = cab; s.cab_m = s.M @ M @ Matrix.Translation((.02, 0, .80))
        manos = dict(g.manos or {})
        for l, w in (g.toca or {}).items():                # la mano va a un punto del lugar
            manos[l] = s.M.inverted() @ Vector(w); lej = (manos[l] - M @ Vector((0, .125 * (1 if l == 'I' else -1), .47))).length
            if lej > 2 * BRAZO + .12: avisa(f'{s.nombre}: la mano {l} no llega (le faltan {(lej - 2 * BRAZO) * s.escala:.2f} m); acércalo')
        for l, sg in (('I', 1), ('D', -1)):
            c = M @ Vector((0, .085 * sg, -.02)); q = Vector((g.pies or {}).get(l, (0, .10 * sg, 0))); r, q = s.ik(c, q + Vector((0, 0, .035)), MUSLO, Vector((1, .1 * sg, 0))); s.tramo(s.seg['muslo' + l], c, r); s.tramo(s.seg['pierna' + l], r, q)
            o = s.seg['pie' + l]; o.location = q - Vector((0, 0, .02)); o.rotation_euler = (0, (g.pies or {}).get('g' + l, 0), .12 * sg)
            h = M @ Vector((0, .125 * sg, .47)); w = Vector(manos.get(l, (.08, .30 * sg, .62))); codo, w = s.ik(h, w, BRAZO, Vector((-.6, .8 * sg, -.4))); s.tramo(s.seg['brazo' + l], h, codo); s.tramo(s.seg['ante' + l], codo, w)
            o = s.seg['mano' + l]; o.location = w; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(w - codo)
        for o in (s.tun, s.orla, s.banda):
            for k_, v in zip('xy', g.tela): b = o.data.shape_keys.key_blocks[k_]; b.slider_min = -2; b.slider_max = 2; b.value = v + quieto * .06 * math.sin(t * 1.9 + fa)
        if s.capa:
            on = t * (5 + 5 * g.viento) * quieto
            for k_, v in (('a', (.35 + .5 * g.viento) * math.sin(on)), ('b', (.35 + .5 * g.viento) * math.cos(on)), ('vuelo', .06 + .75 * g.viento)): s.capa.data.shape_keys.key_blocks[k_].value = v
        par = .08 if quieto and (t * .9 + fa * .37) % 2.9 < .11 else 1; ojo = min(g.ojo, par) if g.susto < .5 else g.ojo; su = max(0, g.susto)
        for o, y in s.ojos: o.scale = (1, mez(1, 1.25, su), max(.06, ojo) * mez(1, 1.35, su)); o.location = (.236 if len(s.ojos) > 1 else .243, y, .035)
        for o, y, z in s.cejas: o.location = (.236, y, .125 + z + .05 * su - .02 * max(0, g.ceja)); o.rotation_euler = (.45 * g.ceja * (1 if y > 0 else -1 if y < 0 else 0), 0, 0)
        b = g.boca + (.30 * (.5 + .5 * math.sin(t * 17) * math.sin(t * 7.3)) if g.habla else 0); so = max(-1, min(1, g.sonrisa)); s.boca.scale = (1, mez(.9, 1.05, b), max(.12 + .40 * abs(so), b * .95))
        for i, o in enumerate(o_partes[s.boca.name]): o.data.shape_keys.key_blocks['r'].value = so; o.hide_render = i > 0 and b < (.22 if so > .3 else .55)
        for o, y, tipo in s.gotas:
            v = g.llora if tipo == 'l' else g.suda; q = (t * (.75 if tipo == 'l' else .55) + (.5 if y > 0 else 0)) % 1; o.hide_render = v <= 0
            if v > 0: a, z = (.115, mez(-.01, -.20, q)) if tipo == 'l' else (.195, mez(.13, -.04, q)); o.location = (math.sqrt(max(0, .262 ** 2 - z * z - a * a)), a * y, z); o.scale = (v * (1.15 - .4 * abs(2 * q - 1)),) * 3
        if s.alas: suena((s.nombre, 'alas'), math.floor((t - 0) * 9 / 2 / pi) if abs(g.alas) > .05 and g.viento > .8 else 0, 'aleteo', .30)
        for o, y in s.alas: o.rotation_euler = (y * (g.alas + quieto * .04 * math.sin(t * 2)), 0, y * -.25)
        return s
    def camina(s, seg, de, a, dur, corre=False):
        """Va de un punto a otro (x, y) en «dur» segundos, con pasos que no resbalan; antes y después, quieto."""
        de, a = Vector((de[0], de[1])), Vector((a[0], a[1])); d = a - de; v = d.length / dur / s.escala; k = max(0, min(1, seg / dur)); p = de + d * k; r = dict(x=p.x, y=p.y, giro=math.degrees(math.atan2(d.y, d.x)))
        if 0 <= seg < dur and v > .02:
            r.update(paso(seg, v, corre)); DU = .42 if corre else .60; T_ = min(.5 if corre else .95, .62 / (v * DU)); u = d.normalized()
            for l, f in (('I', 0), ('D', .5)):
                n = math.floor(seg / T_ + f); suena((s.nombre, l), n, 'paso', .55 if corre else .32)
                if corre:                               # polvo en cada pisada
                    q = (seg / T_ + f - n) * T_ / .38; c = de + d * max(0, (n - f) * T_ / dur); _polvo((c.x - u.x * .1, c.y - u.y * .1, .04), q, s.escala)
        else: r.update(gesto('quieto'))
        return r
def paso(t, v, corre=False):
    DU = .42 if corre else .60; T_ = min(.5 if corre else .95, .62 / (v * DU)); pies = {}; zan = v * T_ * DU
    for l, d, sg in (('I', 0, 1), ('D', .5, -1)):
        p = (t / T_ + d) % 1
        if p < DU: x = zan * (.5 - p / DU); z = 0; g = .8 * suave(DU * (.5 if corre else .7), DU, p)
        else: u = (p - DU) / (1 - DU); x = zan * (suave(0, 1, u) - .5) - (.10 * math.sin(pi * u) if corre else 0); z = (.24 if corre else .15) * math.sin(pi * u); g = mez(.8, -.35, suave(0, .8, u)) * (1 - suave(.9, 1, u))
        pies[l] = (x, .075 * sg, z); pies['g' + l] = g
    w = 2 * pi * t / T_; b = -.30 * math.cos(w)
    if corre: return dict(pies=pies, manos={'I': (.10 + b, .24, .82 + .16 * b), 'D': (.10 - b, -.24, .82 - .16 * b)}, alto=-.05 + .05 * math.cos(2 * w + 2.4), incl=.22, lado=.05 * math.sin(w), tela=(-.5 + .4 * math.sin(2 * w), .4 * math.sin(w)), cab=(0, -.15, 0), viento=.6)
    return dict(pies=pies, manos={'I': (.02 + b, .22, .70 + .10 * abs(b)), 'D': (.02 - b, -.22, .70 + .10 * abs(b))}, alto=-.035 + .028 * math.cos(2 * w + .9), incl=.07, lado=.035 * math.sin(w), tela=(-.25 + .3 * math.sin(2 * w), .35 * math.sin(w)), cab=(0, -.05, 0), viento=.3)
BASE = dict(x=0, y=0, z=0, giro=0, alto=0, incl=0, lado=0, cab=(0, 0, 0), mira=None, pies=None, manos=None, toca=None, tela=(0, 0), viento=.15, ojo=1, susto=0, ceja=0, boca=.3, habla=False, alas=.1, fijo=False, sonrisa=0, llora=0, suda=0)
FIGURAS = []; OBJETOS = []
TOMADAS = {}; CIELO_DE = {}; FOLEY = []; _ANTES = {}; GRABA = [False]; LUGAR = ['']      # sonidos que nacen de lo que se ve (solo se apuntan en la pasada de sonido)
def suena(quien, estado, id_, vol, siempre=False):
    """Apunta el sonido id_ cuando «estado» cambia de un fotograma al siguiente dentro del mismo plano."""
    if not GRABA[0]: return
    c = (GRABA[0], quien, id_); a = _ANTES.get(c); _ANTES[c] = estado
    if (a is None and siempre and estado) or (a is not None and a != estado and estado is not False): FOLEY.append([round(RELOJ[0], 3), id_, vol, LUGAR[0]])
from types import SimpleNamespace
def _par(x): return {'I': x, 'D': (x[0], -x[1], x[2])}
_PIE = {'I': (.02, .12, 0), 'D': (0, -.12, 0)}
def gesto(n, s=0, pies=True):
    """Pose con vida para el segundo s desde que empieza. pies=False: solo de cintura para arriba (para mezclar con camina)."""
    w = math.sin
    g = {'quieto': lambda: dict(manos=_par((.05, .27, .64))),
         'alegre': lambda: dict(manos={'I': (.10, .40, 1.50 + .05 * w(s * 14)), 'D': (.10, -.40, 1.50 + .05 * w(s * 14 + 1))}, alto=.05 * abs(w(s * 8)), cab=(0, -.28, .1 * w(s * 5)), susto=.4, boca=1, sonrisa=1, viento=.35),
         'horror': lambda: dict(manos={'I': (.34, .34, 1.20 + .01 * w(s * 40)), 'D': (.36, -.32, 1.16 - .01 * w(s * 40))}, pies={'I': (-.16, .12, 0), 'D': (.10, -.12, 0)}, alto=-.05, incl=-.14, cab=(0, -.02, .10 * w(s * 11)), susto=1, ceja=-1, boca=1, sonrisa=-.35, suda=1, viento=.35),
         'triste': lambda: dict(manos=_par((.10, .20, .56)), alto=-.03, incl=.14, cab=(0, .38, .05 * w(s * 2)), ceja=-1, ojo=.6, boca=.15, sonrisa=-1),
         'furia': lambda: dict(manos=_par((.16, .36, .80 + .012 * w(s * 30))), pies={'I': (.06, .17, 0), 'D': (-.08, -.17, 0)}, alto=-.04, incl=.12, cab=(0, .10, .05 * w(s * 9)), ceja=1, boca=.9, sonrisa=-.7, viento=.6),
         'orgullo': lambda: dict(manos=_par((.03, .27, .66)), pies={'I': (.04, .15, 0), 'D': (0, -.15, 0)}, incl=-.08, cab=(0, -.14, .12 * w(s * 1.5)), ceja=.35, boca=.25, sonrisa=.8, viento=.45),
         'piensa': lambda: dict(manos={'D': (.27, -.05, 1.06), 'I': (.16, -.04, .82)}, cab=(.08, -.06, .15 * w(s * 1.6)), ceja=.2, boca=.12),
         'senala': lambda: dict(manos={'D': v3((.10, -.3, .7), (.62, -.10, 1.18), sal(s / .3)), 'I': (.03, .27, .66)}, incl=.06, ceja=.5, boca=.7),
         'alza': lambda: dict(manos={'D': v3((.12, -.30, .8), (.04, -.36, 1.68), sal(s / .35)), 'I': (.05, .33, .70)}, incl=-.08, cab=(0, -.22, 0), ceja=.6, boca=.8, viento=.6),
         'ofrece': lambda: dict(manos=_par(v3((.12, .2, .8), (.48, .12, .98), sal(s / .4))), incl=.08, cab=(0, .06, 0), boca=.4),
         'abraza': lambda: dict(manos=_par(v3((.36, .36, 1.12), (.50, .20, .98), sal(s / .3))), incl=.12, cab=(0, -.05, -.3), ojo=.12, boca=.5, sonrisa=.9),
         'empuja': lambda: dict(manos=_par((.50, .16, .98 + .01 * w(s * 25))), pies={'I': (-.38, .11, .02), 'D': (.08, -.11, 0), 'gI': .8}, alto=-.12, incl=.42, cab=(0, -.12, .06 * w(s * 6)), ceja=1, boca=.6, sonrisa=-.6, suda=1),
         'arrodilla': lambda: dict(manos=_par((.34, .16, .62)), pies={'I': (.12, .11, 0), 'D': (-.38, -.11, .02), 'gD': 1.1}, alto=-.27, incl=.14, cab=(0, .22, 0), ceja=-1, boca=.3, sonrisa=-.9),
         'caido': lambda: dict(manos=_par((-.40, .35, .10)), pies={'I': (.50, .13, 0), 'D': (.46, -.12, 0), 'gI': -.6, 'gD': -.7}, alto=-.45, incl=-.50, cab=(0, .20, 0), susto=1, ceja=-1, boca=.9),
         'sentado': lambda: dict(manos=_par((.30, .20, .62)), pies={'I': (.36, .12, 0), 'D': (.34, -.12, 0)}, alto=-.18, incl=-.04, boca=.2),
         'vuela': lambda: dict(manos=_par((.05, .56, 1.12 + .05 * w(s * 6))), pies={'I': (-.42, .08, .26), 'D': (-.50, -.08, .20), 'gI': 1.2, 'gD': 1.2}, incl=.75, alto=.10 + .06 * w(s * 6), cab=(0, -.62, 0), alas=.45 * w(s * 9), boca=.8, sonrisa=1, viento=.9, tela=(-.9, 0)),
         'cae': lambda: dict(manos={'I': (.1 * w(s * 15), .50, 1.45), 'D': (.1 * w(s * 15 + 2), -.50, 1.40)}, pies={'I': (.30, .16, .22 + .06 * w(s * 13)), 'D': (-.10, -.16, .16)}, incl=-.35, cab=(0, .3, .2 * w(s * 9)), susto=1, ceja=-1, boca=1, sonrisa=-.4, viento=1),
         'lucha': lambda: dict(manos={'D': v3((-.10, -.36, 1.50), (.58, -.05, .95), sal((s % .9) / .22)), 'I': (.42, .22, 1.02)}, pies={'I': (.24, .14, 0), 'D': (-.26, -.14, 0)}, alto=-.09, incl=.16 + .10 * sal((s % .9) / .22), ceja=1, boca=.9, viento=.5),
         'rie': lambda: dict(manos=_par((.20, .10, .74)), alto=.02 * abs(w(s * 15)), incl=-.16 + .05 * w(s * 15), cab=(0, -.26 + .05 * w(s * 15), 0), ojo=.10, boca=.95, sonrisa=1),
         'descubre': lambda: dict(manos={'D': v3((.10, -.30, .8), (.25, -.17, 1.55), sal(s / .3)), 'I': (.05, .33, .72)}, incl=mez(0, .22, sal(s / .4)), cab=(0, -.10, .12 * w(s * 2)), susto=.55, boca=.55),
         'suplica': lambda: dict(manos=_par((.42, .035, 1.05 + .02 * w(s * 9))), pies={'I': (.12, .11, 0), 'D': (-.38, -.11, .02), 'gD': 1.1}, alto=-.27, incl=.06, cab=(0, -.34, .06 * w(s * 5)), ceja=-1, boca=.7, sonrisa=-.8, llora=1),
         'llora': lambda: dict(manos=_par((.22, .11, 1.22 + .015 * w(s * 12))), alto=-.04, incl=.16 + .02 * w(s * 12), cab=(0, .30, .04 * w(s * 6)), ceja=-1, ojo=.10, boca=.75, sonrisa=-1, llora=1),
         'tiembla': lambda: dict(manos=_par((.20, .09, .92 + .012 * w(s * 45))), alto=-.07, incl=.08 + .008 * w(s * 50), cab=(0, .02, .02 * w(s * 47)), susto=.9, ceja=-1, boca=.45, sonrisa=-.6, suda=1)}
    if n not in g: raise ValueError(f'gesto «{n}» no existe; hay: {", ".join(g)}')
    r = {'pies': _PIE, **g[n]()}
    if not pies: r.pop('pies'); r.pop('alto', 0)
    return r
def entre(a, b, k):
    """Mezcla dos gestos: k=0 es a; k=1 es b."""
    k = max(0, min(1, k)); a, b = {**BASE, **a}, {**BASE, **b}; r = {}
    for q in BASE:
        x, y = a[q], b[q]
        if isinstance(x, dict) and isinstance(y, dict): r[q] = {l: v3(x[l], y[l], k) if isinstance(x.get(l), tuple) and isinstance(y.get(l), tuple) else mez(x.get(l, 0), y.get(l, 0), k) if isinstance(x.get(l, 0), (int, float)) and isinstance(y.get(l, 0), (int, float)) else y.get(l, x.get(l)) for l in {**x, **y}}
        elif isinstance(x, tuple) and isinstance(y, tuple): r[q] = v3(x, y, k)
        elif isinstance(x, (int, float)) and not isinstance(x, bool) and isinstance(y, (int, float)) and q not in 'xyz' and q != 'giro': r[q] = mez(x, y, k)
        elif q not in ('x', 'y', 'z', 'giro'): r[q] = y if k >= .5 else x
    return {q: v for q, v in r.items() if v is not None}
def ver(x, si):
    if x.visible != si:
        x.visible = si
        for o in x.piezas: o.hide_render = not si
def avisa(m):
    m = f'{RELOJ[0]:.1f} s · {m}'
    if not any(m.split(' · ')[1][:28] == a.split(' · ')[1][:28] for a in AVISOS): AVISOS.append(m)

# ---------- objetos ----------
class Objeto:
    """Lo que cree fn() se mueve junto. .pon() lo muestra en este fotograma; .fijo() lo deja puesto en un lugar."""
    def __init__(s, nombre, fn, vivo=False):
        antes = ONDA[0]; s.onda = ONDA[0] = Onda(); n0 = len(NUEVOS); s.nombre, s.vivo = nombre, vivo; fn(); s.raiz = vacio(nombre); s.piezas = NUEVOS[n0:]; ONDA[0] = antes; s.raiz.rotation_mode = 'QUATERNION'; s.visible = True; s.sitio = None
        for o in s.piezas:
            if not o.parent: o.parent = s.raiz
        OBJETOS.append(s); s.guarda()
    def guarda(s): ver(s, False)
    def fijo(s, lugar, *a, **k): s.sitio = (lugar, a, k); return s
    def pon(s, x=0, y=0, z=0, giro=0, incl=0, lado=0, esc=1):
        from mathutils import Euler
        q = Euler((math.radians(lado), math.radians(incl), math.radians(giro))).to_quaternion(); return s._pon(Vector((x, y, z)), q, esc)
    def _pon(s, p, q, esc):
        ver(s, True); s.raiz.location = p; s.raiz.rotation_quaternion = q; f = 1 + (.10 * math.sin(RELOJ[0] * 23) * math.sin(RELOJ[0] * 9.1) if s.vivo else 0); s.raiz.scale = (esc, esc, esc * f); return s
    def en(s, fig, l='D', giro=(0, 0, 0), esc=1, sube=0):
        """En la mano: el objeto queda vertical respecto al personaje; giro = (lado, adelante, vuelta) en grados."""
        from mathutils import Euler
        return s._pon(fig.mano(l) + Vector((0, 0, sube)), Matrix.Rotation(math.radians(fig.giro), 3, 'Z').to_quaternion() @ Euler([math.radians(x) for x in giro]).to_quaternion(), esc * fig.escala)
    def cara(s): return s.raiz.location + Vector((0, 0, .1))
def malla(fn, color, borde=.016, liso=True, funde=0, plano=False, textura=None):
    """fn(bm) dibuja con bola/caja/torno/mechon; funde = tamaño de vóxel que une las piezas en una sola superficie (.015–.05)."""
    bm = bmesh.new(); fn(bm); return obj('Pieza', bm, mat(color, plano, textura), borde=borde, liso=liso, mods=[('REMESH', dict(mode='VOXEL', use_smooth_shade=True, voxel_size=funde)), ('SMOOTH', dict(iterations=2))] if funde else ())
def rayo(nombre, pts, r, m, borde):
    bm = bmesh.new(); P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); n = Vector((d.z, 0, -d.x)); w = r * (1 - abs(2 * i / (len(P) - 1) - 1)) + .004
        for sy in (-1, 1): bm.verts.new(p + n * w + Vector((0, .35 * r * sy, 0))); bm.verts.new(p - n * w + Vector((0, .35 * r * sy, 0)))
    bm.verts.ensure_lookup_table(); v = bm.verts
    for i in range(len(P) - 1):
        a, b = 4 * i, 4 * i + 4
        for q in ((a, a + 1, b + 1, b), (a + 2, b + 2, b + 3, a + 3), (a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1)): bm.faces.new([v[j] for j in q])
    return obj(nombre, bm, m, borde=borde, liso=False)
def _asta(bm, a, b, r): torno(bm, [(r, a), (r, b)], 14)
def _objeto(n):
    P = '#7b4b33'
    if n == 'rayo': rayo('Rayo', [(0, 0, -.34), (.05, 0, -.12), (-.06, 0, -.08), (.05, 0, .16), (-.05, 0, .19), (.03, 0, .46)], .062, mat('#ffe14a', True), .014)
    elif n == 'rayo_cielo':
        q = random.Random(12); rayo('RayoC', [((0 if i == 0 else (-1) ** i * q.uniform(.12, .5)), 0, mez(0, 9, i / 13)) for i in range(14)], .12, mat('#ffffff', True), 0)
    elif n == 'lanza': malla(lambda b: _asta(b, -.75, .85, .022), P, .01); malla(lambda b: torno(b, [(.02, .83), (.065, .92), (.004, 1.14)], 4), '#dfe3ea', .012, False)
    elif n == 'tridente':
        malla(lambda b: _asta(b, -.75, .72, .024), ORO_, .01)
        malla(lambda b: (mechon(b, [(0, -.15, 1.08), (0, -.17, .62), (0, .17, .62), (0, .15, 1.08)], .026, .026, 26), mechon(b, [(0, 0, .70), (0, 0, 1.18)], .028, .012, 12)), ORO_, .012, funde=.014)
    elif n == 'espada': malla(lambda b: caja(b, (0, 0, .38), (.018, .062, .62)), '#e6ebf2', .012, False); malla(lambda b: (caja(b, (0, 0, .055), (.05, .22, .04)), _asta(b, -.09, .05, .022), bola(b, (0, 0, -.11), .032, 2)), ORO_, .010)
    elif n == 'escudo': malla(lambda b: torno(b, [(.36, 0), (.36, .02), (.30, .06), (.10, .10), (.01, .105)], 40), ORO_, .014); malla(lambda b: torno(b, [(.27, .075), (.25, .092), (.12, .108), (.115, .10)], 40), '#c8322b', .008)
    elif n == 'cofre': malla(lambda b: caja(b, (0, 0, .20), (.46, .66, .40)), P, .016, False); malla(lambda b: ([caja(b, (0, y, .20), (.48, .06, .42)) for y in (-.22, .22)], caja(b, (.235, 0, .34), (.03, .12, .13))), ORO_, .010, False)
    elif n == 'tapa': malla(lambda b: caja(b, (.23, 0, .05), (.46, .66, .10)), P, .016, False); malla(lambda b: [caja(b, (.23, y, .05), (.48, .06, .12)) for y in (-.22, .22)], ORO_, .010, False)
    elif n == 'copa': malla(lambda b: torno(b, [(.075, -.10), (.02, -.07), (.02, 0), (.08, .05), (.095, .15), (.085, .15), (.07, .06)], 28), ORO_, .010)
    elif n == 'antorcha': malla(lambda b: torno(b, [(.022, -.34), (.035, .05), (.055, .12)], 12), P, .010); _llama(.16, .5)
    elif n == 'fuego': malla(lambda b: [mechon(b, [(.22 * math.cos(a), .22 * math.sin(a), .03), (-.22 * math.cos(a), -.22 * math.sin(a), .10)], .05, .05, 8) for a in (0, 1.05, 2.1)], P, .012, funde=.02); _llama(.12, 1.3)
    elif n == 'brasero': malla(lambda b: torno(b, [(.20, 0), (.07, .08), (.05, .62), (.26, .78), (.30, .92), (.26, .92)], 24), '#8a5a34', .016); _llama(.90, 1.1)
    elif n == 'manzana': malla(lambda b: torno(b, [(.01, .03), (.07, 0), (.13, .06), (.145, .15), (.10, .225), (.04, .235), (.01, .20)], 28), '#d5312c', .014); malla(lambda b: (mechon(b, [(0, 0, .2), (.01, 0, .27), (.04, 0, .31)], .013, .011, 6), bola(b, (.075, 0, .29), (.055, .028, .012), 2)), '#4f7a35', .008)
    elif n == 'roca': malla(lambda b: [bola(b, (.34 * math.cos(i * 2.4), .34 * math.sin(i * 2.4), .55 + .30 * math.sin(i * 1.7)), .42, 2) for i in range(8)], '#9a8f8a', .024, funde=.05)
    elif n == 'pedestal': malla(lambda b: torno(b, [(.34, 0), (.34, .1), (.24, .16), (.21, .5), (.24, .84), (.33, .9), (.33, 1.0)], 40), MARMOL, .018)
    elif n == 'anfora': malla(lambda b: torno(b, [(.14, 0), (.12, .06), (.34, .5), (.30, .78), (.12, .95), (.13, 1.08), (.2, 1.14)], 30), ROJO, .018); malla(lambda b: torno(b, [(.345, .46), (.352, .6)], 30), ORO_, .008)
    elif n == 'trono': malla(lambda b: (caja(b, (0, 0, .24), (.72, .86, .48)), caja(b, (-.32, 0, .95), (.14, .90, 1.5)), [caja(b, (.02, y, .60), (.64, .12, .26)) for y in (-.40, .40)]), MARMOL, .02, False); malla(lambda b: (torno(b, [(.20, 1.70), (.20, 1.78)], 24, c=(-.32, 0)), [bola(b, (.34, y, .74), .075, 2) for y in (-.40, .40)], caja(b, (.05, 0, .50), (.60, .62, .05))), ORO_, .012)
    elif n == 'barca': malla(lambda b: [torno_barca(b)], P, .02); malla(lambda b: _asta(b, .1, 2.6, .04), P, .012); malla(lambda b: _vela(b), '#fff0d8', .014)
    elif n == 'lira': malla(lambda b: (mechon(b, [(0, -.16, .46), (0, -.26, .05), (0, .26, .05), (0, .16, .46)], .026, .026, 26), caja(b, (0, 0, .42), (.03, .36, .035))), ORO_, .010); malla(lambda b: [caja(b, (0, y, .28), (.006, .006, .30)) for y in (-.07, 0, .07)], '#fff6d8', 0, False)
    elif n == 'columna': s_columna(0, 0)
    elif n == 'arbol': s_arbol(0, 0)
    elif n == 'pluma': malla(_barba, '#fff7e8', .010); malla(lambda b: mechon(b, [(0, 0, -.36), (.03, 0, 0), (0, 0, .33)], .013, .005, 70), '#cdbb9d', .005)
    elif n == 'gota': malla(lambda b: (bola(b, (0, 0, 0), .07, 4), bola(b, (0, 0, .07), .035), bola(b, (0, 0, .12), .015)), '#ffd873', .010, funde=.01)
    elif n == 'sol': malla(lambda b: bola(b, (0, 0, 0), 5, 4), '#fff0b0', 0, plano=True)
    elif n == 'calavera': _craneo(0, 0)
    elif n == 'pergamino': malla(lambda b: [mechon(b, [(0, -.24, z), (0, .24, z)], .035, .035, 50) for z in (0, .46)], '#e8cf9e', .010); malla(lambda b: caja(b, (.02, 0, .23), (.012, .40, .46)), '#fff0cf', .010); malla(lambda b: [caja(b, (.03, .02 * (i % 3) - .02, .10 + i * .06), (.004, .28 - .05 * (i % 2), .014)) for i in range(5)], '#7a5638', 0, plano=True)
    else: raise ValueError(f'objeto «{n}» no existe; hay: {", ".join(COSAS)}')
COSAS = 'rayo rayo_cielo lanza tridente espada escudo cofre tapa copa antorcha fuego brasero manzana roca pedestal anfora trono barca lira columna arbol pluma gota sol calavera pergamino'.split(); SOLES = []
def _barba(bm):
    g = []
    for i in range(25):
        u = i / 24; an = .115 * math.sin(pi * min(1, u * .86 + .10)) ** .55 * (.80 if i % 7 == 5 else 1); g.append([bm.verts.new((.035 * abs(y) + .03 * math.sin(pi * u), y * an, mez(-.20, .36, u) - .07 * abs(y))) for y in (-1, -.5, 0, .5, 1)])
    for a, b in zip(g, g[1:]):
        for j in range(4): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
def objeto(n):
    o = Objeto(n, lambda: _objeto(n), n in ('antorcha', 'fuego', 'brasero')); n == 'sol' and SOLES.append(o); return o
def _llama(z, e):
    for c, r in (('#ff7a1f', 1), ('#ffc23a', .68), ('#fff3b0', .38)): malla(lambda b: torno(b, [(e * r * (.03 + .11 * math.sin(pi * min(1, q * 1.15) ** .6) * (1 - .3 * q)), z + .46 * e * mez(.55, 1, r) * q) for q in [i / 12 for i in range(12)]] + [(.003, z + .47 * e * mez(.55, 1, r))], 16, lambda a, k: 1 + .12 * math.sin(3 * a + 5 * k)), c, .014 if r == 1 else 0, plano=True)
def torno_barca(bm):
    g = []
    for i in range(17):
        u = i / 16 * 2 - 1; an = .52 * (1 - abs(u) ** 2.4) + .03; z0 = .35 * abs(u) ** 3; g.append([bm.verts.new((1.7 * u, an * math.sin(a), z0 + .46 - .46 * math.cos(a) * (1 - .3 * abs(u)))) for a in [mez(-1.45, 1.45, j / 10) for j in range(11)]])
    for a, b in zip(g, g[1:]):
        for j in range(10): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
        bm.faces.new((a[0], b[0], b[10], a[10]))
def _vela(bm):
    g = [[bm.verts.new((.06 + .28 * math.sin(pi * i / 10) * math.sin(pi * (j + 1) / 12), 1.5 * (i / 10 - .5), 1.1 + 1.4 * j / 10)) for i in range(11)] for j in range(11)]
    for a, b in zip(g, g[1:]):
        for i in range(10): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
def bastidor(fn, *a):                   # varias mallas iguales en un lugar
    for x in a: fn(*x)

# ---------- piezas de los lugares ----------
def _losas(a, b, c):
    def tx(t, sal_):
        g = nodo(t, 'ShaderNodeNewGeometry'); q = nodo(t, 'ShaderNodeTexBrick'); q.offset = .5
        for k, v in (('Scale', 1), ('Mortar Size', .012), ('Brick Width', 1.1), ('Row Height', .8), ('Color1', lin(a)), ('Color2', lin(b)), ('Mortar', lin(c))): q.inputs[k].default_value = v
        t.links.new(g.outputs['Position'], q.inputs['Vector']); return q.outputs[0]
    return tx
def _manchas(cols, esc=.5):
    def tx(t, sal_):
        g = nodo(t, 'ShaderNodeNewGeometry'); n = nodo(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = esc; r = nodo(t, 'ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; e = r.color_ramp.elements; e[0].color = lin(cols[0]); e[1].position = .5; e[1].color = lin(cols[1]); z = e.new(.62); z.color = lin(cols[2]); t.links.new(g.outputs['Position'], n.inputs['Vector']); t.links.new(n.outputs[0], r.inputs[0]); return r.outputs[0]
    return tx
OLAS, TINTE_MAR = [], []
def _mar(cols):
    def tx(t, sal_):
        g = nodo(t, 'ShaderNodeNewGeometry'); mp = nodo(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.10, .55, 1); n = nodo(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.noise_dimensions = '4D'; OLAS.append(n)
        r = nodo(t, 'ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; e = r.color_ramp.elements; e[0].color = lin(cols[0]); e[1].position = .52; e[1].color = lin(cols[1]); z = e.new(.63); z.color = lin(cols[2]); k = t.links.new; k(g.outputs['Position'], mp.inputs[0]); k(mp.outputs[0], n.inputs['Vector']); k(n.outputs[0], r.inputs[0])
        m = nodo(t, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); m.inputs[0].default_value = 1; k(r.outputs[0], m.inputs[1]); TINTE_MAR.append(m); return m.outputs[0]
    return tx
LOSAS = _losas('#f2cf9d', '#e6bd8a', '#9b6a4e'); AGUA = _mar(('#2f7f98', '#4fa3b0', '#ffd9a0')); ESTIGIA = _mar(('#1f6a52', '#35a878', '#b8ffce'))
def bloque(c, t, color, borde=.02, textura=None): return malla(lambda b: caja(b, c, t), color, borde, False, textura=textura)
def s_columna(x, y, z=0, h=4.2, r=.33, m=MARMOL):
    malla(lambda b: torno(b, [(r * 1.08, z + .28), (r, z + .5), (r * .98, z + h * .5), (r * .84, z + h - .3)], 80, lambda a, k: 1 - .055 * abs(math.sin(10 * a)), (0, 0)), m, .022).location = (x, y, 0)
    malla(lambda b: (torno(b, [(r * 1.4, z), (r * 1.42, z + .1), (r * 1.18, z + .14), (r * 1.3, z + .2), (r * 1.12, z + .28)], 40), torno(b, [(r * .86, z + h - .32), (r * 1.3, z + h - .12), (r * 1.3, z + h - .1)], 40), caja(b, (0, 0, z + h), (r * 2.9, r * 2.9, .2))), m, .022, False).location = (x, y, 0)
def pretil(x0, x1, y):
    c, w = (x0 + x1) / 2, x1 - x0; malla(lambda b: (caja(b, (c, y, .95), (w, .4, .16)), caja(b, (c, y, .08), (w, .4, .16))), MARMOL, .02, False)
    malla(lambda b: [torno(b, [(.10, .16), (.06, .28), (.13, .5), (.06, .76), (.10, .87)], 12, c=(x0 + .3 + .55 * i, y)) for i in range(int(w / .55))], MARMOL, .015)
def entablado(x0, x1, y, z, g=1.1):
    c, w = (x0 + x1) / 2, x1 - x0; malla(lambda b: (caja(b, (c, y, z), (w, g, .5)), caja(b, (c, y, z + .8), (w + .6, g + .4, .22))), MARMOL, .025, False); bloque((c, y, z + .48), (w + .1, g + .06, .42), ROJO, .025); malla(lambda b: [caja(b, (x0 + .34 + .68 * i, y + sg * (g / 2 + .05), z + .48), (.2, .1, .42)) for i in range(int(w / .68)) for sg in (-1, 1)], ORO_, .012, False)
def colina(x, y, w, h, color, semilla):
    def f(bm):
        bmesh.ops.create_grid(bm, x_segments=70, y_segments=20, size=1)
        for v in bm.verts: k = max(0, 1 - v.co.x ** 2) ** 1.2 * max(0, 1 - v.co.y ** 2); v.co = Vector((x + v.co.x * w, y + v.co.y * w * .35, -7 + h * k * (1 + .5 * noise.noise(Vector((v.co.x * 3.2 + semilla, v.co.y * 2, semilla))))))
    malla(f, color, 0)
def horizonte(cols=('#b98aa0', '#c79aa6', '#a4788c', '#94708a', '#7f7a62')):
    for x, y, w, h, c, k in ((-75, 175, 70, 34, 0, 1), (70, 210, 95, 46, 1, 5), (10, 150, 45, 19, 2, 9), (118, 140, 50, 28, 3, 3), (-34, 90, 26, 13, 4, 7), (-190, 30, 90, 44, 0, 2), (-60, -190, 90, 40, 1, 4), (60, -170, 80, 30, 2, 6), (210, 20, 90, 46, 0, 8)): colina(x, y, w, h, cols[c], k)
def s_arbol(x, y, esc=1, sem=1, tronco='#7b4b33', hojas='#7f9a45'):
    q = random.Random(sem)
    def tr(b):
        mechon(b, [(0, 0, 0), (.25, 0, .8), (-.25, .1, 1.5), (.1, 0, 2.3)], .24, .13, 16); mechon(b, [(0, 0, 1.3), (-.5, 0, 1.8), (-.9, .1, 2.4)], .12, .06, 12); mechon(b, [(0, 0, 1.5), (.5, 0, 1.9), (1.0, -.1, 2.35)], .12, .06, 12)
        for a in range(5): mechon(b, [(0, 0, .15), (.3 * math.cos(a * 1.26), .3 * math.sin(a * 1.26), .06), (.55 * math.cos(a * 1.26), .55 * math.sin(a * 1.26), -.03)], .13, .05, 7)
    def co(b):
        for cx, cy, cz, r in ((0, 0, 2.8, .85), (-.95, .1, 2.6, .62), (1.05, -.1, 2.55, .66), (.45, .2, 3.3, .6), (-.5, 0, 3.2, .6)):
            for i in range(34): d = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); bola(b, Vector((cx, cy, cz)) + d * r * .82, (.21, .21, .15), 2)
            bola(b, (cx, cy, cz), r * .85, 2)
    for o in (malla(tr, tronco, .02, funde=.045), malla(co, hojas, .02, funde=.05)): o.location = (x, y, 0); o.scale = (esc,) * 3
def cipres(x, y, h, color='#3f6b4a'): malla(lambda b: torno(b, [(.12, 0), (.5, .5), (.62, h * .35), (.42, h * .7), (.05, h)], 26, lambda a, k: 1 + .10 * math.sin(7 * a + 9 * k)), color, .03).location = (x, y, 0)
def penasco(x, y, r, h, color, sem):
    def f(bm):
        bola(bm, (0, 0, 0), 1, 4)
        for v in bm.verts:
            p = v.co.copy(); d = Vector((sem * 1.7, sem * .9, sem * 2.3)); z = max(-.05, p.z * .5 + .42); a = 1 + .55 * noise.noise(p * 1.3 + d) + .22 * noise.noise(p * 3.1 + d) + .10 * abs(noise.noise(p * 7 + d)); q = r * (1.22 - .62 * z) * a; v.co = Vector((x + p.x * q, y + p.y * q, h * z * 1.12 * (1 + .28 * noise.noise(p * 1.9 - d)) - .05))
    malla(f, color, .03, False)
def suelo(x0, x1, y0, y1, color, textura, h=.3): malla(lambda b: caja(b, ((x0 + x1) / 2, (y0 + y1) / 2, -h / 2), (x1 - x0, y1 - y0, h)), color, .02, False, textura=textura)
def mar(color, tx, z=-6.5, y0=None):
    if y0 is None: malla(lambda b: caja(b, (0, 0, z), (900, 900, .1)), color, 0, False, plano=True, textura=tx)
    else: malla(lambda b: caja(b, (0, y0 + 450, z), (900, 900, .1)), color, 0, False, plano=True, textura=tx)
def _templo(x, y, z, esc):
    n = len(NUEVOS); malla(lambda b: ([torno(b, [(.5, 0), (.42, 5)], 10, c=(i * 1.9, 0)) for i in range(6)], caja(b, (4.75, 1, -.3), (12.5, 5, .6)), caja(b, (4.75, 1, 5.4), (12, 5, .9))), '#ffd9b0', .09, False)
    malla(lambda b: (lambda v: [b.faces.new([v[i] for i in f]) for f in ((0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2))])([b.verts.new(p) for p in ((-1.4, -1.6, 5.9), (10.9, -1.6, 5.9), (4.75, -1.6, 8.6), (-1.4, 3.6, 5.9), (10.9, 3.6, 5.9), (4.75, 3.6, 8.6))]), '#ffd9b0', .09, False)
    for o in NUEVOS[n:]: o.location = (x, y, z); o.scale = (esc,) * 3; o.rotation_euler = (0, 0, .25)

# ---------- detalle de los lugares ----------
def _maceta(x, y, c='#7fa34a', flor='#ff8fa3', sem=1):
    q = random.Random(sem); malla(lambda b: torno(b, [(.16, 0), (.24, .30), (.27, .34), (.27, .40), (.22, .40)], 24, c=(x, y)), ROJO, .016); malla(lambda b: [bola(b, (x + q.gauss(0, .13), y + q.gauss(0, .13), .56 + q.uniform(-.1, .22)), .13, 2) for _ in range(16)], c, .014, funde=.03); malla(lambda b: [bola(b, (x + q.gauss(0, .17), y + q.gauss(0, .17), .66 + q.uniform(-.1, .2)), .045, 2) for _ in range(12)], flor, .006)
def _hiedra(x, y, r, h, sem=1):
    q = random.Random(sem); P = [(x + (r + .03) * math.cos(3.2 * k * pi), y + (r + .03) * math.sin(3.2 * k * pi), h * k) for k in [i / 60 for i in range(61)]]
    malla(lambda b: [bola(b, p, .022, 1) for p in P], '#4f6b34', 0); malla(lambda b: [bola(b, (p[0] + q.uniform(-.09, .09), p[1] + q.uniform(-.09, .09), p[2] + q.uniform(-.06, .06)), (.075, .075, .045), 2) for p in P for _ in range(2)], '#6f9a42', .008)
def _estandarte(x, y, z, an=.95, al=2.2, color='#b3242c', giro=0):
    def f(bm):
        g = [[bm.verts.new((an * (i / 8 - .5), -.04 * math.sin(i * 1.6 + j * .5), -al * j / 12 + (.16 * abs(i - 4) / 4 if j == 12 else 0))) for i in range(9)] for j in range(13)]
        for a, b in zip(g, g[1:]):
            for i in range(8): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    n = len(NUEVOS); malla(f, color, .012); malla(lambda b: (caja(b, (0, 0, .02), (an + .2, .06, .06)), [bola(b, (sx * (an / 2 + .1), 0, .02), .06, 2) for sx in (-1, 1)]), ORO_, .010); malla(lambda b: (torno(b, [(.24, -.01), (.24, .01)], 28), torno(b, [(.12, -.03), (.12, .03)], 20)), ORO_, .008).rotation_euler = (pi / 2, 0, 0)
    NUEVOS[-1].location = (0, -.07, -al * .45)
    for o in NUEVOS[n:]: o.rotation_euler = (o.rotation_euler[0], 0, math.radians(giro)); v = Matrix.Rotation(math.radians(giro), 4, 'Z') @ o.location; o.location = (x + v.x, y + v.y, z + v.z)
def _craneo(x, y, giro=0, e=1.):
    n = len(NUEVOS); malla(lambda b: (bola(b, (0, 0, .15), (.13, .115, .12), 3), bola(b, (.075, 0, .06), (.075, .075, .055), 2)), '#efe3cc', .012, funde=.014); malla(lambda b: [bola(b, (.115, y_, .145), (.024, .032, .036), 2) for y_ in (-.045, .045)], '#1d1218', 0, plano=True)
    for o in NUEVOS[n:]: o.location = (x, y, 0); o.rotation_euler = (0, 0, giro); o.scale = (e,) * 3
def _cristal(x, y, sem, c='#59f0b4'):
    q = random.Random(sem)
    for _ in range(4): a = q.uniform(0, 6.28); h = q.uniform(.4, 1.1); o = malla(lambda b: torno(b, [(.07, 0), (.10, h * .7), (.005, h)], 6), c, .014, False, plano=True); o.location = (x + .16 * math.cos(a), y + .16 * math.sin(a), 0); o.rotation_euler = (.45 * math.sin(a), -.45 * math.cos(a) * -1, 0)
def _palmera(x, y, h=3.6, sem=1):
    q = random.Random(sem); dx = q.uniform(-.8, .8); malla(lambda b: mechon(b, [(x, y, 0), (x + dx * .2, y, h * .5), (x + dx, y, h)], .17, .10, 26), '#9a6a45', .02)
    def hojas(b):
        for i in range(9):
            a = i * .70 + q.uniform(-.1, .1); c, s_ = math.cos(a), math.sin(a)
            for j in range(20): u = j / 19; bola(b, (x + dx + c * 1.7 * u, y + s_ * 1.7 * u, h + .5 * math.sin(u * 2.3) - .95 * u * u), (.17 * math.sin(pi * min(1, u * .9 + .1)) + .03,) * 2 + (.03,), 2)
    malla(hojas, '#5f9a4a', .014, funde=.035); malla(lambda b: [bola(b, (x + dx + .14 * math.cos(i * 2.1), y + .14 * math.sin(i * 2.1), h - .08), .10, 2) for i in range(3)], '#6e4527', .012)
def _mosaico(x=0, y=0, e=1.):
    for r0, c in ((2.3, '#a8392c'), (2.12, '#f4dcb0'), (1.62, '#2f6f86'), (1.48, '#f4dcb0'), (.62, ORO_), (.50, '#a8392c')): malla(lambda b: torno(b, [(r0 * e, .004 + .003 * (2.4 - r0)), (r0 * e * .98, .006 + .003 * (2.4 - r0))], 64, c=(x, y)), c, 0, False)
    def pet(b):
        for i in range(12):
            a = i * pi / 6; v = [b.verts.new((x + e * R_ * math.cos(a + d), y + e * R_ * math.sin(a + d), .0145)) for R_, d in ((.70, 0), (1.05, .16), (1.42, 0), (1.05, -.16))]; b.faces.new(v)
    malla(pet, '#c8562f', 0, False)
def _flores(q, n, x0, x1, y0, y1, z=0):
    for c in ('#ff8fa3', '#fff3d6', '#ffc93c', '#b58cff'): P = [(q.uniform(x0, x1), q.uniform(y0, y1)) for _ in range(n)]; malla(lambda b: [bola(b, (x, y, z + .13), (.045, .045, .03), 2) for x, y in P], c, .006); malla(lambda b: [caja(b, (x, y, z + .06), (.012, .012, .12)) for x, y in P], '#5f8040', 0)

# ---------- lugares ----------
def l_terraza():
    suelo(-30, 30, -11.5, 8.3, '#f2cf9d', LOSAS); [s_columna(-13.6 + 3.4 * i, 5.0) for i in range(9)]; entablado(-15, 15, 5.0, 4.5); pretil(-18, 18, 7.9); pretil(-18, 18, -11); mar('#2f7f98', AGUA); horizonte(); _templo(-40, 88, 5.6, 1.25)
    s_arbol(-9.6, 6.6, 1.1, 8); s_arbol(-15, 1, 1.3, 5); [cipres(*a) for a in ((-16, 8.6, 4), (9.5, 7, 4.6), (11, 7.2, 3.8), (-2.6, 9.2, 3.2))]; [s_columna(x, -9.4) for x in (-12, -4.5, 9)]
    for x, y in ((-4.6, 4.0), (3.6, 3.8)): a = _suelto('anfora'); a.location = (x, y, 0)
    _mosaico(); _hiedra(-6.8, 5.0, .34, 3.4, 3); _hiedra(3.4, 5.0, .34, 2.6, 5); [_maceta(*a, sem=i) for i, a in enumerate(((-8.4, 4.1), (-1.7, 4.2), (6.9, 4.0), (-7.5, -8.7), (3, -8.8)))]; [_estandarte(x, 4.38, 4.1) for x in (-8.5, -1.7, 5.1)]
def l_sala():
    suelo(-14, 14, -10, 8, '#d9b48a', _losas('#e9c79a', '#cf9f74', '#7a4a3a')); [bloque(c, t, '#e8b98a', .025) for c, t in (((0, 8, 3), (28, .5, 6)), ((-14, -1, 3), (.5, 18, 6)), ((14, -1, 3), (.5, 18, 6)), ((0, -10, 3), (28, .5, 6)))]
    [bloque(c, t, '#a8392c', .02) for c, t in (((0, 7.72, 1.1), (27.4, .1, 2.2)), ((-13.72, -1, 1.1), (.1, 17.4, 2.2)), ((13.72, -1, 1.1), (.1, 17.4, 2.2)), ((0, -9.72, 1.1), (27.4, .1, 2.2)))]
    [s_columna(x, y, h=5.4, r=.40, m='#c8472f') for x in (-10, -6, 6, 10) for y in (5.6, -7.6)]; entablado(-12.5, 12.5, 5.6, 5.7); [bloque((0, 5.4 + .3 * i, .11 + .22 * i), (5 - .5 * i, 2.8 - .5 * i, .22), MARMOL, .02) for i in range(3)]; bloque((0, 0, .012), (3.0, 9.5, .02), '#a8392c', .012)
    for n, x, y, z, g in (('trono', 0, 5.7, .66, -90), ('brasero', -3.4, 4.4, 0, 0), ('brasero', 3.4, 4.4, 0, 0), ('anfora', -8, 5.4, 0, 0), ('anfora', 8, 5.4, 0, 0)): a = _suelto(n); a.location = (x, y, z); a.rotation_euler = (0, 0, math.radians(g))
    [_estandarte(x, 7.6, 5.0, 1.3, 2.9, '#e0b04a' if abs(x) < 5 else '#2f5f7e') for x in (-8, -2.9, 2.9, 8)]; [_estandarte(sx * 13.6, y, 4.8, 1.2, 2.6, '#2f5f7e', 90) for sx in (-1, 1) for y in (-4, 0, 4)]; _maceta(-1.9, 6.6, sem=2); _maceta(1.9, 6.6, sem=3)
def l_olimpo():
    q = random.Random(5); malla(lambda b: ([bola(b, (q.uniform(-24, 24), q.uniform(-20, 24), -.62), (q.uniform(1.6, 3), q.uniform(1.6, 3), .60), 3) for _ in range(150)], caja(b, (0, 2, -.5), (50, 46, .7))), '#fff6ea', 0, funde=.16)
    malla(lambda b: torno(b, [(7, -.4), (7, 0), (6.9, .02), (.01, .02)], 64), MARMOL, .02, False, textura=_losas('#fff1d6', '#f5dfb8', '#c9a26a'))
    for i in range(9): a = mez(.15, pi - .15, i / 8); s_columna(8.2 * math.cos(a), 8.2 * math.sin(a), h=5)
    malla(lambda b: [[bola(b, (x + q.uniform(-2, 2), y + q.uniform(-1, 1), z + q.uniform(-.6, .6)), q.uniform(.7, 1.5), 2) for _ in range(9)] for x, y, z in ((-14, 15, 2), (13, 18, 4), (-20, 2, 3), (19, 4, 2), (0, 26, 3), (-9, -17, 2), (12, -16, 3))], '#fff6ea', 0, funde=.14)
    a = _suelto('trono'); a.location = (0, 5.2, .02); a.rotation_euler = (0, 0, -pi / 2); a.scale = (1.35,) * 3; _mosaico(e=1.15)
    for i, c in enumerate(('#ff8a7a', '#ffc46b', '#fff0a0', '#a5e6b0', '#9cc8ff')): malla(lambda b: mechon(b, [(-34, 60, -8), (-30, 60, 46 - 1.6 * i), (30, 60, 46 - 1.6 * i), (34, 60, -8)], .95, .95, 120), c, 0, plano=True)
    for x in (-3.4, 3.4): a = _suelto('brasero'); a.location = (x, 4.6, .02)
    horizonte(('#a9b6dc', '#b9c3e4', '#98a8d4', '#a3b0d8', '#8fa3cf'))
def l_cueva():
    q = random.Random(9); suelo(-22, 22, -14, 5, '#4a3f58', _manchas(('#463a54', '#54475f', '#63546b'))); suelo(-22, 22, 9.5, 20, '#4a3f58', _manchas(('#3a3048', '#463a54', '#54475f'))); mar('#1f6a52', ESTIGIA, -.28)
    for i in range(26): a = 2 * pi * i / 26 + q.uniform(-.08, .08); r = q.uniform(13, 17); penasco(r * math.cos(a), r * math.sin(a) * .95 + 1, q.uniform(1.6, 2.8), q.uniform(5, 10), q.choice(('#3b3150', '#4a3d5e', '#332a47')), i)
    for i in range(12): x, y = q.uniform(-11, 11), q.choice((q.uniform(-10, -6), q.uniform(10, 13))); malla(lambda b: torno(b, [(.42, 0), (.26, .5), (.10, 1.3), (.01, q.uniform(1.8, 2.8))], 12, lambda a, k: 1 + .12 * math.sin(4 * a + i)), '#5a4c6e', .022).location = (x, y, 0)
    for x, y in ((-5.5, 3.6), (5.5, 3.6), (-8, -5)): a = _suelto('brasero'); a.location = (x, y, 0)
    [_craneo(*a) for a in ((-3.2, 3.9, -1.2), (-3.5, 3.6, -2), (6.6, 2.6, -2.4), (8, -3, 2.6), (-7, -4, .3), (2.8, 4.2, -1.6))]; [_cristal(x, y, i) for i, (x, y) in enumerate(((-6.8, 4.2), (4.2, 4.4), (8.6, 1), (-9, .5), (7, -5.5), (-5.6, -6.5), (0, 10.4), (-4, 11)))]
def l_costa():
    q = random.Random(4); malla(lambda b: (lambda: ([setattr(v, 'co', Vector((v.co.x, v.co.y - 14, .10 * noise.noise(v.co * .35) + (-.05 if v.co.y < 18 else -.05 - .10 * (v.co.y - 18)))) ) for v in (bmesh.ops.create_grid(b, x_segments=90, y_segments=60, size=24), b.verts)[1]]))(), '#f3d49a', 0, textura=_manchas(('#eecb8c', '#f5d9a4', '#fbe6bb'), .8))
    mar('#2f7f98', AGUA, -.22, 3); horizonte()
    for x, y, r, h in ((-9, 5.5, 1.3, 2.4), (-11.5, 3, 1.8, 3.6), (8.5, 6.5, 1.0, 1.7), (12, 1, 2.0, 3.2), (-14, -7, 2.2, 4), (13, -9, 2.4, 4.4), (5.5, 17, 1.6, 3)): penasco(x, y, r, h, q.choice(('#a07a72', '#8f6d70')), int(x * 3))
    _palmera(-6.4, 1.6, 3.8, 2); _palmera(8.2, 2.4, 4.2, 5); _palmera(9.4, -3.5, 3.6, 8)
    malla(lambda b: [bola(b, (-16 + .22 * i, 3.55 + .22 * math.sin(i * .35) + .12 * math.sin(i * .9), -.06), (.17, .09 + .04 * math.sin(i * 1.7), .035), 2) for i in range(150)], '#fffaf0', 0, plano=True)
    malla(lambda b: [mechon(b, [(cx, cy, .03), (cx + .16 * math.cos(a), cy + .16 * math.sin(a), .025)], .045, .018, 7) for cx, cy in ((2.4, 1.9), (-3.4, -1.6)) for a in [i * 1.257 for i in range(5)]], '#ff9a5c', .008)
    malla(lambda b: [bola(b, (q.uniform(-7, 7), q.uniform(-5, 2.8), .02), (.06, .05, .035), 2) for _ in range(22)], '#fff1e0', .008); a = _suelto('barca'); a.location = (-3.5, 11, -.30); a.rotation_euler = (0, 0, .5); a = _suelto('anfora'); a.location = (4.6, 1.4, -.12); a.rotation_euler = (.5, .9, 0)
def l_bosque():
    q = random.Random(6); suelo(-30, 30, -26, 30, '#7f9a4f', _manchas(('#738f46', '#86a254', '#9ab765'), .7)); horizonte(('#7d9a86', '#8fa892', '#6f8c7c', '#7a9384', '#5f7d62'))
    for i in range(15): a = 2 * pi * i / 15; r = q.uniform(7.5, 13); s_arbol(r * math.cos(a), r * math.sin(a), q.uniform(.95, 1.5), i, hojas=q.choice(('#6f8f4a', '#5f8446', '#86a04c')))
    for i in range(9): a = q.uniform(0, 6.28); r = q.uniform(5, 7); penasco(r * math.cos(a), r * math.sin(a), .32, .4, '#9a948c', i)
    malla(lambda b: [mechon(b, [(x, y, 0), (x + .02, y, .12), (x + q.uniform(-.08, .08), y, .24)], .022, .008, 10) for x, y in [(q.uniform(-7, 7), q.uniform(-7, 7)) for _ in range(160)]], '#5f8040', 0); _flores(q, 26, -8, 8, -7, 8)
    H_ = [(q.uniform(-6.5, 6.5), q.uniform(-6, 7), q.uniform(.7, 1.5)) for _ in range(16)]; malla(lambda b: [torno(b, [(.035 * e, 0), (.028 * e, .13 * e)], 10, c=(x, y)) for x, y, e in H_], '#fff1dc', .008); malla(lambda b: [torno(b, [(.11 * e, .12 * e), (.09 * e, .17 * e), (.01, .21 * e)], 14, c=(x, y)) for x, y, e in H_], '#e2533f', .010)
    malla(lambda b: mechon(b, [(3.4, 3.6, .24), (5.4, 4.6, .24)], .24, .21, 24), '#7b4b33', .02)
def l_laberinto():
    suelo(-30, 30, -20, 20, '#c9a884', _losas('#cfae8a', '#bd9a78', '#6e5046')); W = '#c08a68'
    for sx in (-1, 1):
        for sy in (-1, 1): bloque((sx * 9.6, sy * 2.3, 1.7), (16, .6, 3.4), W, .025); bloque((sx * 1.9, sy * 8.6, 1.7), (.6, 12, 3.4), W, .025); bloque((sx * 9.6, sy * 2.3, 3.45), (16.1, .72, .16), MARMOL, .02); bloque((sx * 1.9, sy * 8.6, 3.45), (.72, 12.1, .16), MARMOL, .02); bloque((sx * 9.6, sy * 2.3, .9), (16.02, .64, .22), ROJO, .015)
    [bloque((sx * 17.8, 0, 1.7), (.6, 5, 3.4), W, .025) for sx in (-1, 1)]; [bloque((0, sy * 14.8, 1.7), (4.4, .6, 3.4), W, .025) for sy in (-1, 1)]
    for x, y in ((-2.5, 1.7), (2.5, -1.7)): a = _suelto('brasero'); a.location = (x, y, 0); a.scale = (.8,) * 3
    [_craneo(*a) for a in ((-1.45, -2.9, .6), (3.6, 1.6, -2), (-5, -1.6, 1), (1.2, 7, -1.5))]; [_hiedra(sx * 1.9, sy * 2.6, .34, 3.3, i) for i, (sx, sy) in enumerate(((-1, 1), (1, -1)))]; [_estandarte(x, sy * 1.96, 3.1, .8, 1.7, '#7e2a3a', 0 if sy > 0 else 180) for x in (-6, 6) for sy in (-1, 1)]
    horizonte()
def _suelto(n):
    k = len(NUEVOS); _objeto(n); r = vacio(n)
    for o in NUEVOS[k:]:
        if not o.parent: o.parent = r
    return r
LUGARES = {}; SUELOS = {}
def _lugar(n):
    if n not in LUGARES:
        f = globals().get('l_' + n)
        if not f: raise ValueError(f'lugar «{n}» no existe; hay: {", ".join(k[2:] for k in globals() if k.startswith("l_"))}')
        c = bpy.data.collections.new(n); COL.children.link(c); antes = DESTINO[0], ONDA[0]; DESTINO[0] = c; ONDA[0] = SUELOS[n] = Onda(); k = len(NUEVOS); f(); DESTINO[0], ONDA[0] = antes; LUGARES[n] = c; c['x'] = 1
        for o in NUEVOS[k:]: o['decorado'] = 1
    return LUGARES[n]

# ---------- luz y cielo ----------
_d = bpy.data.lights.new('Sol', 'SUN'); _d.energy = 3.4; _d.angle = .03; SOL = bpy.data.objects.new('Sol', _d); COL.objects.link(SOL)
_d = bpy.data.lights.new('Lumbre', 'POINT'); _d.shadow_soft_size = .15; LUMBRE = bpy.data.objects.new('Lumbre', _d); COL.objects.link(LUMBRE)
CIELOS = {   # cinco colores de abajo arriba · nube clara, nube oscura, umbral · sombra y luz de los objetos · mar · sol, estrellas, fuerza de la luz
    'ocaso': (('#ffdf9e', '#ffc07a', '#f39a78', '#c7809a', '#6f6aa6'), ('#fff0cf', '#f7b89a', .60), '#8f6a96', '#fff2dc', (1, 1, 1), (1, 0, 3.4)),
    'dia': (('#e2f4f2', '#b4e0ec', '#7cc6e6', '#4a9fd8', '#2f74b8'), ('#ffffff', '#d3e6f2', .55), '#8a8fc4', '#fffaf0', (.85, 1.05, 1.15), (.6, 0, 3.4)),
    'noche': (('#4d5f9c', '#38488a', '#26326c', '#181f4e', '#0c1034'), ('#53629e', '#36427a', .63), '#36427c', '#b4c6f4', (.28, .36, .70), (.75, 1, 3.0)),
    'tormenta': (('#6d7fa0', '#4f6088', '#3d4a74', '#2c3560', '#161a38'), ('#59648f', '#39416e', .47), '#4d5790', '#cdd9f5', (.20, .24, .42), (0, 0, 3.2)),
    'inframundo': (('#7a3658', '#54264e', '#38193f', '#20112e', '#0e0819'), ('#6e3a5c', '#45264a', .52), '#4a3672', '#dcc8f6', (1, 1, 1), (0, 0, 3.0)),
    'sangre': (('#ffb066', '#f0663f', '#b82e34', '#701c34', '#2c1024'), ('#ff8450', '#942636', .52), '#74284a', '#ffd8bc', (.95, .45, .40), (1, 0, 3.3))}
w = bpy.data.worlds.new('Cielo'); S.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); k = t.links.new; tc = nodo(t, 'ShaderNodeTexCoord'); sx = nodo(t, 'ShaderNodeSeparateXYZ'); k(tc.outputs['Generated'], sx.inputs[0])
GR = nodo(t, 'ShaderNodeValToRGB'); _e = GR.color_ramp.elements; _e[0].position = 0; _e[1].position = .6; [_e.new(p) for p in (.07, .17, .32)]; k(sx.outputs[2], GR.inputs[0])
ds = nodo(t, 'ShaderNodeVectorMath', operation='DISTANCE'); ds.inputs[1].default_value = Vector((-.10, 1, .15)).normalized(); k(tc.outputs['Generated'], ds.inputs[0]); sr = nodo(t, 'ShaderNodeValToRGB'); sr.color_ramp.interpolation = 'CONSTANT'; e = sr.color_ramp.elements; e[0].color = (1, 1, 1, 1); e[1].position = .062; e[1].color = (.35, .35, .35, 1); z = e.new(.095); z.color = (.15, .15, .15, 1); z = e.new(.14); z.color = (0, 0, 0, 1); k(ds.outputs['Value'], sr.inputs[0])
vo = nodo(t, 'ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 46; k(tc.outputs['Generated'], vo.inputs['Vector']); es = nodo(t, 'ShaderNodeMath', operation='LESS_THAN'); es.inputs[1].default_value = .055; k(vo.outputs['Distance'], es.inputs[0]); ESTR = nodo(t, 'ShaderNodeMath', operation='MULTIPLY'); k(es.outputs[0], ESTR.inputs[0]); me = nodo(t, 'ShaderNodeMixRGB'); me.inputs[2].default_value = (.9, .93, 1, 1); k(ESTR.outputs[0], me.inputs[0]); k(GR.outputs[0], me.inputs[1])
DISCO = nodo(t, 'ShaderNodeMath', operation='MULTIPLY'); k(sr.outputs[0], DISCO.inputs[0]); so = nodo(t, 'ShaderNodeMixRGB'); so.inputs[2].default_value = lin('#fff3c9'); k(DISCO.outputs[0], so.inputs[0]); k(me.outputs[0], so.inputs[1])
NUBE = nodo(t, 'ShaderNodeMapping'); NUBE.inputs['Scale'].default_value = (1, 1, 4.2); k(tc.outputs['Generated'], NUBE.inputs[0]); n = nodo(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 5; k(NUBE.outputs[0], n.inputs['Vector'])
UM = [nodo(t, 'ShaderNodeMath', operation='GREATER_THAN') for _ in 'ab']; [k(n.outputs[0], x.inputs[0]) for x in UM]; NC = nodo(t, 'ShaderNodeMixRGB'); k(UM[1].outputs[0], NC.inputs[0]); m = nodo(t, 'ShaderNodeMixRGB'); k(UM[0].outputs[0], m.inputs[0]); k(so.outputs[0], m.inputs[1]); k(NC.outputs[0], m.inputs[2])
bg = nodo(t, 'ShaderNodeBackground'); lp = nodo(t, 'ShaderNodeLightPath'); k(m.outputs[0], bg.inputs[0]); k(lp.outputs['Is Camera Ray'], bg.inputs[1]); ow = nodo(t, 'ShaderNodeOutputWorld'); k(bg.outputs[0], ow.inputs[0])
def ambiente(c, sol):
    """c = 'ocaso' o ('ocaso', 'tormenta', .4): mezcla de dos cielos."""
    a, b, q = c if isinstance(c, tuple) else (c, c, 0)
    for x in (a, b):
        if x not in CIELOS: raise ValueError(f'cielo «{x}» no existe; hay: {", ".join(CIELOS)}')
    a, b = CIELOS[a], CIELOS[b]; q = max(0, min(1, q)); co = lambda x, y: tuple(mez(i, j, q) for i, j in zip(lin(x), lin(y)))
    for e, x, y in zip(GR.color_ramp.elements, a[0], b[0]): e.color = co(x, y)
    NC.inputs[2].default_value = co(a[1][0], b[1][0]); NC.inputs[1].default_value = co(a[1][1], b[1][1]); um = mez(a[1][2], b[1][2], q); UM[0].inputs[1].default_value = um; UM[1].inputs[1].default_value = um + .055; NUBE.inputs['Location'].default_value = (.012 * RELOJ[0], 0, 0)
    tinte(co(a[2], b[2]), co(a[3], b[3]))
    for m_ in TINTE_MAR: m_.inputs[2].default_value = (*v3(a[4], b[4], q), 1)
    for x in OLAS: x.inputs['W'].default_value = RELOJ[0] * .12
    DISCO.inputs[1].default_value, ESTR.inputs[1].default_value, SOL.data.energy = v3(a[5], b[5], q); any(x.visible for x in SOLES) and setattr(DISCO.inputs[1], 'default_value', 0); SOL.rotation_euler = (math.radians(52), 0, math.radians(sol))
def lumbre(p, fuerza=60):
    """Luz de fuego cerca de un punto; tiembla sola."""
    LUMBRE.location = p; LUMBRE.data.energy = fuerza * (1 + .18 * math.sin(RELOJ[0] * 19) * math.sin(RELOJ[0] * 7.7))

# ---------- partículas ----------
def _ave(bm):
    v = [bm.verts.new(p) for p in ((0, .16, 0), (0, -.14, 0), (.55, .06, .22), (.55, -.10, .22), (1.05, -.16, .10), (-.55, .06, .22), (-.55, -.10, .22), (-1.05, -.16, .10))]
    for f in ((0, 1, 3, 2), (2, 3, 4), (1, 0, 5, 6), (6, 5, 7)): bm.faces.new([v[i] for i in f])
class _Nube:
    def __init__(s, n, fn, colores):
        q = random.Random(n); s.p = []; s.visible = True; k = len(NUEVOS)
        base = fn(); s.m = base.data.materials[0]
        for i in range(n): o = base if i == 0 else bpy.data.objects.new('P', base.data); i and (COL.objects.link(o), NUEVOS.append(o)); s.p.append((o, q.random(), q.random(), q.random(), q.uniform(.6, 1.5)))
        s.piezas = NUEVOS[k:]; s.visible = False; [setattr(o, 'hide_render', True) for o in s.piezas]; s.usadas = 0
    def nueva(s):
        for o, *_ in s.p[:s.usadas]: o.hide_render = True
        s.usadas = 0
    def toma(s, n): r = s.p[s.usadas:s.usadas + n]; s.usadas = min(len(s.p), s.usadas + n); return r
_NUBES = {}
def _nube(tipo, color):
    c = (tipo, color)
    if c not in _NUBES:
        antes = ONDA[0]; ONDA[0] = SIN; d = DESTINO[0]; DESTINO[0] = COL
        fn = {'mota': lambda: malla(lambda b: bola(b, (0, 0, 0), .018, 1), color, 0, plano=True), 'moneda': lambda: malla(lambda b: torno(b, [(.075, 0), (.075, .018)], 18), color, 0), 'polvo': lambda: malla(lambda b: bola(b, (0, 0, 0), .075, 2), color, .008), 'ave': lambda: malla(_ave, color, 0, False, plano=True), 'gota': lambda: malla(lambda b: caja(b, (0, 0, 0), (.008, .008, .34)), color, 0, plano=True)}[tipo]
        _NUBES[c] = _Nube(90 if tipo != 'gota' else 260, fn, color); ONDA[0] = antes; DESTINO[0] = d
    return _NUBES[c]
def motas(modo, c, s, n=60, color='#ffe27a', amplio=1.):
    """Chispas alrededor del punto c. modo: 'salta' (estallan), 'helice' (suben girando), 'flota' (ambiente), 'sube' (brasas, almas), 'cae' (ceniza, nieve)."""
    modo == 'salta' and suena(('motas', tuple(c)), s >= 0, 'chispas', .22, True)
    for i, (o, a, b, d, e) in enumerate(_nube('mota', color).toma(n)):
        if modo == 'helice': k = (b + s * .55) % 1; an = 2 * pi * (a + s * 1.1 + k * 1.5); r = mez(1.0, .42, k); p = (r * math.cos(an), r * math.sin(an), 2.1 * k)
        elif modo == 'salta': k = sal(s * 1.1) * (.5 + d); an = 2 * pi * a; p = (k * .9 * math.cos(an), k * .9 * math.sin(an), k * (b * 1.2 - .2) - 1.1 * s * s)
        elif modo in ('flota', 'sube', 'cae'): k = (b + s * {'flota': .10, 'sube': .30, 'cae': -.22}[modo]) % 1; p = ((a - .5) * 6 + .2 * math.sin(s * 2 + a * 9), (d - .5) * 5, 3.2 * k)
        else: raise ValueError(f'motas: modo «{modo}» no existe')
        o.hide_render = s < 0; o.location = Vector(c) + Vector(p) * amplio; o.scale = (e * (.5 + .9 * abs(math.sin(9 * a + s * 7))) * (max(.05, 1 - s / 1.6) if modo == 'salta' else 1),) * 3
def monedas(c, s, n=60, color=ORO_):
    """Lluvia de monedas sobre el punto c (en el suelo)."""
    suena('monedas', math.floor(s * 3.4), 'kenney-rpg-handle-coins2', .30, True)
    for o, a, b, d, e in _nube('moneda', color).toma(n): z = 4.2 - ((s * 2.6 + d * 4.2) % 4.2); o.hide_render = False; o.location = Vector(c) + Vector(((a - .5) * 3.8, (b - .5) * 3.8, z)); o.rotation_euler = (e * 4 + s * 9, e * 8 + s * 5, 0)
def _polvo(c, q, esc=1, color='#f0dfc4'):
    if 0 <= q < 1:
        for i, (o, a, b, d, e) in enumerate(_nube('polvo', color).toma(4)): k = sal(q); an = 6.28 * (i / 4 + a * .2); o.hide_render = False; o.location = Vector(c) + Vector((.22 * k * math.cos(an), .22 * k * math.sin(an), .10 * k * (.6 + b))) * esc; o.scale = (esc * (.4 + k) * (1 - q ** 2) * e,) * 3
def _vida(lugar):
    """Aire con partículas alrededor de la cámara y pájaros a lo lejos: ningún plano queda muerto."""
    t = RELOJ[0]; col, vel = AIRE.get(lugar, ('#ffe6b8', (.12, .05, .05))); L_ = 6.; ob = CAM.location; fr = CAM.rotation_quaternion @ Vector((0, 0, -3.4)); c = ob + fr
    for o, a, b, d, e in _nube('mota', col).toma(30):
        p = Vector([((x * 40 + v * t * (.6 + e * .5) + .25 * math.sin(t * .9 + x * 30) - q + L_ / 2) % L_) + q - L_ / 2 for x, v, q in zip((a, b, d), vel, c)]); o.location = p; o.hide_render = (p - ob).length < 1.3 or p.z < .05; o.scale = (e * (.35 + .35 * abs(math.sin(t * 1.4 + a * 20))),) * 3
    if lugar in ('terraza', 'costa', 'olimpo', 'bosque'):
        for i, (o, a, b, d, e) in enumerate(_nube('ave', '#40344c').toma(7)): an = 6.28 * a + t * .09 * (1 if b > .4 else -1); R_ = 24 + 16 * d; o.hide_render = False; o.location = (R_ * math.cos(an), R_ * math.sin(an), 9 + 7 * b + math.sin(t + a * 9)); o.rotation_euler = (0, 0, an + (0 if b > .4 else pi)); o.scale = (.8, .8, .9 * math.sin(t * (6 + 2 * d) + a * 9) + .2)
AIRE = {'terraza': ('#ffd0d4', (.35, .10, -.16)), 'costa': ('#fffdf2', (.30, -.12, .10)), 'bosque': ('#fff0a6', (.12, .06, .07)), 'cueva': ('#9dffcb', (.05, .04, .22)), 'sala': ('#ffdfae', (.06, .04, .06)), 'olimpo': ('#fff6c8', (.10, .05, .14)), 'laberinto': ('#ffe0bd', (.12, .05, .05))}
def lluvia(c, s, n=240, color='#bcd3ea'):
    for o, a, b, d, e in _nube('gota', color).toma(n): z = 5 - ((s * 11 * e + d * 5) % 5); o.hide_render = False; o.location = Vector(c) + Vector(((a - .5) * 9 - .12 * z, (b - .5) * 9, z)); o.rotation_euler = (0, .12, 0)

# ---------- cámara ----------
CAM = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); COL.objects.link(CAM); S.camera = CAM; CAM.rotation_mode = 'QUATERNION'; CAM.data.clip_end = 900; CAM.data.clip_start = .03; PUESTA = [False]; SUJETO = [None]
def camara(de, a, lente=26, roll=0, tiembla=0):
    """Desde un punto mirando a otro; lente 18 = muy abierto, 50 = cerrado. Siempre respira un poco: nunca queda congelada."""
    f = RELOJ[0] * 24; de, a = Vector(de), Vector(a); n = lambda k, v: Vector((noise.noise((f * v, k, 0)), noise.noise((k, f * v, 3)), noise.noise((5, k, f * v))))
    de = de + n(1, .05) * .035 + n(2, .8) * tiembla; a = a + n(7, .05) * .03 + n(9, .8) * tiembla * .7; de.z = max(.07, de.z)
    CAM.location = de; CAM.rotation_quaternion = (a - de).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(roll)); CAM.data.lens = lente; CAM.data.dof.use_dof = False; PUESTA[0] = True; CAM['az'] = math.degrees(math.atan2(a.y - de.y, a.x - de.x))
def enfoca(p, cuanto=.014):
    """Nitidez en el punto p y fondo suave, como una cámara de cine (después de camara). cuanto: .006 poco · .025 mucho."""
    d = CAM.data.dof; L_ = max(.2, (Vector(p) - CAM.location).length); d.use_dof = True; d.focus_distance = L_; d.aperture_fstop = max(.02, CAM.data.lens / 1000 / (cuanto * 36 / CAM.data.lens * L_))
def lento(s, a, b, v=.3):
    """Cámara lenta: entre a y b (segundos del plano) el tiempo corre a velocidad v."""
    return s if s < a else a + (s - a) * v if s < b else a + (b - a) * v + (s - b)
def orbita(c, ang, r, z): a = math.radians(ang); return (c[0] + r * math.cos(a), c[1] + r * math.sin(a), z)
TOMAS = 'rostro empuje orbita contra cenital rasante seguir grua vertigo hombro dos detalle general ojos lateral revela subjetiva picado arco nadir'.split()
_FOCO = {'rostro': .014, 'ojos': .020, 'detalle': .022, 'empuje': .009, 'revela': .008, 'dos': .005, 'picado': .006, 'arco': .008, 'lateral': .006}
def toma(tipo, a, u, s=9, lado=1, cerca=1., mira=None, tiembla=0):
    if GRABA[0]: TOMADAS.setdefault(GRABA[0] - 1, tipo)
    """Movimiento de cámara hecho. a = Figura (ya colocada en este fotograma) o punto; lado = 1 | -1; cerca < 1 acerca. Ver kit.py."""
    if isinstance(a, Figura): b, e, g, ca = Vector(a.raiz.location), a.escala, a.giro, a.cara()
    else: ca = Vector(a.cara() if isinstance(a, Objeto) else a); b, e, g = ca - Vector((0, 0, 1.0)), 1, -90
    SUJETO[0] = (a, ca) if tipo not in ('hombro', 'dos', 'general', 'grua', 'subjetiva', 'revela') else None; suena('toma', tipo, {'rostro': 'artisticdude-swishes-swish-3', 'arco': 'latigo', 'ojos': 'golpe_suave'}.get(tipo, ''), .28, True)
    k = suave(-.12, 1.05, u); V = cerca * (.80 if VERTICAL and tipo not in ('rostro', 'vertigo', 'detalle', 'dos') else 1); P = lambda ang, r, z: orbita(b, g + ang * lado, r * e * V, b.z + z * e); H = lambda z: (b.x, b.y, b.z + z * e); dz = ca.z - b.z - 1.42 * e; L = lambda z: (mez(b.x, ca.x, z / 1.42), mez(b.y, ca.y, z / 1.42), b.z + z * e + dz * min(1, z / 1.42)); R = lambda x, y, q=k: mez(x, y, q) * lado
    if tipo == 'rostro': q = sal(s / .35); camara(Vector(orbita(ca, g + mez(42, 14, q) * lado, mez(4.2, 1.38, q) * e * cerca, ca.z + mez(-.35, .02, q) * e)), ca + Vector((0, 0, -.02)), mez(24, 28, q) + 3 * u, R(20, -6, q), max(.008, tiembla))
    elif tipo == 'empuje': camara(P(mez(40, 18, k), mez(2.9, 1.75, k), 1.2 + dz), L(mez(1.0, 1.22, k)), 28, R(-4, 3), tiembla)
    elif tipo == 'orbita': camara(P(mez(-75, 55, k), mez(3.1, 2.3, k), mez(.45, 1.6, k)), L(1.02), 24, R(-9, 7), tiembla)
    elif tipo == 'contra': camara(P(mez(34, 14, k), mez(1.7, 2.7, sal(u)), mez(.14, .36, k)), L(mez(1.42, 1.18, k)), 22, R(-14, -3), tiembla)
    elif tipo == 'cenital': camara(P(35, mez(1.3, .8, k), mez(4.0, 3.1, k)), H(.75), 24, R(-24, 18), tiembla)
    elif tipo == 'rasante': camara(P(mez(66, 36, k), mez(1.5, 2.2, k), mez(.15, .34, k)), H(mez(.40, .95, k)), 20, R(13, -6), max(.012, tiembla))
    elif tipo == 'seguir': camara(P(mez(26, 12, k), mez(2.5, 1.7, k), mez(.7, 1.0, k)), L(1.08), 22, R(-6, 5), max(.022, tiembla))
    elif tipo == 'grua': camara(P(mez(45, 62, k), mez(2.2, 8.0, k), mez(1.0, 4.6, k)), H(mez(1.05, .8, k)), 26, R(-3, 0), tiembla)
    elif tipo == 'vertigo': d = mez(1.05, 3.9, k); camara(Vector(orbita(ca, g + 8 * lado, d * e, ca.z + .01)), ca, 17.5 * d, R(-3, 5), max(.010, tiembla))
    elif tipo == 'ojos': camara(Vector(orbita(ca, g + mez(17, -7, k) * lado, mez(1.02, .74, k) * e * cerca, ca.z + .07 * e)), ca + Vector((0, 0, .045 * e)), 34, R(6, -5), max(.006, tiembla))
    elif tipo == 'lateral': f = Vector((math.cos(math.radians(g)), math.sin(math.radians(g)), 0)) * e; camara(Vector(P(80, 2.7, .72)) + f * mez(1.5, -.9, k), Vector(L(1.02)) + f * mez(.5, -.1, k), 26, R(-3, 3), max(.008, tiembla))
    elif tipo == 'revela': camara(P(mez(6, 40, k), mez(1.05, 4.8, k), mez(1.42, 2.2, k) + dz * (1 - k)), L(mez(1.42, .95, k)), 24, R(7, -3), tiembla)
    elif tipo == 'picado': camara(P(mez(24, -8, k), mez(2.3, 1.7, k), mez(3.1, 2.5, k)), L(.95), 26, R(-8, 6), tiembla)
    elif tipo == 'arco': q = sal(s / .75); camara(P(mez(-125, 18, q) + 14 * u, mez(3.1, 1.9, q), mez(.45, 1.22, q)), L(1.12), 24, R(-14, 2, q), tiembla)
    elif tipo == 'nadir': camara(P(mez(20, 115, k), mez(1.15, .8, k), .06 if b.z < .5 else -1.5), ca + Vector((0, 0, .25 * e)), 18, R(-30, 35), tiembla)
    elif tipo in ('hombro', 'dos', 'subjetiva'):
        if mira is None: raise ValueError(f'toma «{tipo}» necesita mira= (la otra Figura o un punto)')
        o = mira.cara() if isinstance(mira, (Figura, Objeto)) else Vector(mira); d = Vector((o.x - b.x, o.y - b.y, 0)); D = d.length; d.normalize(); p = Vector((-d.y, d.x, 0)) * lado
        if tipo == 'subjetiva': camara(ca + d * .38 * e, o, mez(24, 27, k), R(-4, 4), max(.022, tiembla))
        elif tipo == 'hombro': camara(ca - d * mez(2.1, 1.7, k) * e * cerca + p * mez(1.35, 1.12, k) * e + Vector((0, 0, mez(.32, .10, k) * e)), o + Vector((0, 0, -.15)), 28 if not VERTICAL else 22, R(-7, 3), tiembla)
        else: q = (ca + o) / 2; r = (D / 2 + .75 * e) / (.36 if VERTICAL else .62) * cerca; camara(q + p * mez(r * 1.18, r * .92, k) + d * mez(-.6, .4, k) + Vector((0, 0, mez(-.55, -.05, k))), q + Vector((0, 0, -.28)), 28, R(-6, 3), tiembla)
    elif tipo == 'detalle': camara(Vector(orbita(ca, g + mez(35, -10, k) * lado, mez(1.25, .85, k) * cerca, ca.z + mez(.30, .12, k))), ca, 32, R(9, -4), tiembla)
    elif tipo == 'general': camara(P(mez(48, 26, k), mez(8.5, 6.2, k), mez(2.6, 1.3, k)), H(1.1), 24, R(-3, 1), tiembla)
    else: raise ValueError(f'toma «{tipo}» no existe; hay: {", ".join(TOMAS)}')
    if tipo in _FOCO: enfoca(ca, _FOCO[tipo])
    elif tipo == 'hombro': enfoca(o, .012)

# ---------- montaje ----------
EXTRA = ('destello', 'negro', 'lineas', 'golpe', 'gris')
ENTRADAS = ('corte', 'latigo', 'zoom', 'destello', 'negro')
class Plano:
    """Plano(inicio, fn, lugar, cielo='ocaso', entra='corte', sol=None): fn(s, u) coloca todo; s = segundos desde el corte, u = 0…1."""
    def __init__(p, inicio, fn, lugar='terraza', cielo='ocaso', entra='corte', sol=None, vida=True):
        if entra not in ENTRADAS: raise ValueError(f'entra=«{entra}» no existe; hay: {", ".join(ENTRADAS)}')
        p.inicio, p.fn, p.lugar, p.cielo, p.entra, p.sol, p.auto, p.vuelve = max(0, inicio), fn, lugar, cielo, entra, sol, None, None; p.vida = vida; p.congela = False
def Congela(inicio):
    """La imagen se para en seco (un clic de cámara): para presentar a alguien con un rótulo 'ficha' o frenar antes del golpe. Dura .8–1.5 s."""
    p = Plano(inicio, None); p.vuelve = (inicio - .06, inicio - .06); p.congela = True; return p
def Rebobina(inicio, desde, hasta=0.):
    """Repite marcha atrás, muy rápido y con aspecto de cinta, lo que se vio entre «hasta» y «desde»."""
    p = Plano(inicio, None); p.vuelve = (desde, hasta); return p
class Montaje:
    def __init__(m, planos, fps):
        m.P = sorted(planos, key=lambda p: p.inicio); m.fps = fps; m.dur = T.duracion
        if not m.P or m.P[0].inicio > .05: raise ValueError('PLANOS: el primer plano debe empezar en 0')
        m.P[0].inicio = 0
        for a, b in zip(m.P, m.P[1:] + [None]):
            a.fin = b.inicio if b else m.dur
            if a.fin - a.inicio < .2: raise ValueError(f'PLANOS: el plano que empieza en {a.inicio:.2f} s dura {a.fin - a.inicio:.2f} s (mínimo 0,2; el vídeo dura {m.dur:.1f} s)')
        for p in m.P:
            if p.fn: _lugar(p.lugar)
    def cual(m, t): return max((p for p in m.P if t >= p.inicio - 1e-4), key=lambda p: p.inicio)
    def dibujar(m, n):
        """Coloca el fotograma n y devuelve lo que hay que añadirle después (destello, latigazo, cinta…)."""
        t = n / m.fps; p = m.cual(t); post = {}; s = t - p.inicio
        if p.vuelve: u = s / (p.fin - p.inicio); c = p.congela; k_ = s; t = max(0, mez(*p.vuelve, u)); p = m.cual(t); post['congela' if c else 'cinta'] = 1 + k_ if c else 1; s = t - p.inicio
        elif p.entra == 'latigo' and s < .13: post['latigo'] = 1 - s / .16
        elif p.entra == 'zoom' and s < .13: post['zoom'] = 1 - s / .16
        elif p.entra == 'destello' and s < .25: post['destello'] = .75 * (1 - s / .25)
        elif p.entra == 'negro' and s < .35: post['negro'] = 1 - s / .35
        q = m.cual(t + .07)
        if not post and q is not p and q.entra == 'latigo': post['latigo'] = .7
        if p.auto is None: m._escena(p, (p.fin - p.inicio) / 2); p.auto = CAM['az'] - 90 + 34      # luz siempre de cara, fija durante el plano
        r = m._escena(p, s, t); ambiente(r.get('cielo', p.cielo), r.get('sol', p.sol if p.sol is not None else p.auto))
        for k in EXTRA: post[k] = max(post.get(k, 0), r.get(k, 0))
        malos = set(r) - {'cielo', 'sol', *EXTRA}
        if malos: raise ValueError(f'el plano devuelve {sorted(malos)}; solo vale cielo, sol, {", ".join(EXTRA)}')
        return {k: round(v, 3) for k, v in post.items() if v > .01}
    def _escena(m, p, s, t=None):
        RELOJ[0] = p.inicio + s if t is None else t; PUESTA[0] = False; SUJETO[0] = None; LUGAR[0] = p.lugar; LUMBRE.data.energy = 0
        for c in LUGARES.values(): c.hide_render = c is not LUGARES[p.lugar]
        for x in FIGURAS + OBJETOS: x.guarda(); x.onda.pon()
        for x in SUELOS.values(): x.pon()
        for x in _NUBES.values(): x.nueva()
        for x in OBJETOS:
            if x.sitio and x.sitio[0] == p.lugar: x.pon(*x.sitio[1], **x.sitio[2])
        r = p.fn(s, max(0, min(1, s / (p.fin - p.inicio)))) or {}
        if not PUESTA[0]: raise ValueError(f'{p.fn.__name__}: falta la cámara (toma o camara)')
        if p.vida: _vida(p.lugar)
        return r
    def sonido(m):
        """Pasada sin dibujar: apunta pasos, alas, transformaciones… en el instante exacto en que se ven."""
        for i, p in enumerate(m.P):
            if p.vuelve: continue
            GRABA[0] = i + 1
            for n in range(math.ceil(p.inicio * m.fps), math.ceil(p.fin * m.fps)): r = m._escena(p, n / m.fps - p.inicio, n / m.fps)
            c = r.get('cielo', p.cielo); CIELO_DE[i] = c if isinstance(c, str) else c[1] if c[2] > .5 else c[0]
        GRABA[0] = False; m.tomas = TOMADAS; return [x for x in FOLEY if x[1]]
    def revisar(m, p, n):
        """Avisa si no se ve a nadie o si el decorado lo tapa."""
        from bpy_extras.object_utils import world_to_camera_view as wv
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ob = CAM.matrix_world.translation; vis = [c for x in FIGURAS + OBJETOS if x.visible for c in ([x.cara(), x.mundo((0, 0, .85))] if isinstance(x, Figura) else [x.cara()])]
        def dentro(c): q = wv(S, CAM, c); return q.z > 0 and -.05 < q.x < 1.05 and -.05 < q.y < 1.05
        if SUJETO[0]:                                        # otro personaje delante de quien se mira
            yo, c = SUJETO[0]; d = c - ob
            for x in FIGURAS:
                if x.visible and x is not yo: q = max(0, min(1, (x.cara() - ob).dot(d) / d.length_squared)); (0 < q < .93 and (ob + d * q - x.cara()).length < .36 * x.escala) and avisa(f'{p.fn.__name__}: {x.nombre} se pone delante de la cámara y tapa; usa lado=, otra toma u otro giro')
        vis = [c for c in vis if dentro(c)]
        if not vis: return avisa(f'{p.fn.__name__}: no hay ningún personaje ni objeto dentro del cuadro')
        def tapado(c):
            o = ob.copy(); d = c - o; L_ = d.length; d.normalize()
            for _ in range(12):
                ok, h, _, _, x, _ = S.ray_cast(dg, o, d, distance=max(.001, L_ - .05 - (o - ob).length))
                if not ok: return False
                if x.get('decorado') and not x.hide_render and any(c.name == p.lugar for c in x.users_collection): return True
                o = h + d * .02
            return False
        if all(tapado(c) for c in vis): avisa(f'{p.fn.__name__}: el decorado de «{p.lugar}» tapa al personaje: mueve la cámara (otro lado=, cerca= menor) o al personaje')
SONIDO_DE = {'costa': ('amb_mar', -33), 'terraza': ('amb_viento', -37), 'olimpo': ('amb_viento', -35), 'cueva': ('amb_cueva', -33), 'laberinto': ('amb_cueva', -35), 'sala': ('antum-fire-fire-1', -40), 'bosque': ('isaiah-birds-birds-isaiah658-0', -36)}
def ambiente_sonoro(m):
    """[(desde, hasta, id, LUFS)]: el sonido de cada lugar y, si hay tormenta, el viento; los planos seguidos se unen."""
    r = []
    for capa in (lambda i, p: SONIDO_DE.get(p.lugar), lambda i, p: ('amb_tormenta', -32) if CIELO_DE.get(i) == 'tormenta' else None):
        antes = None
        for i, p in enumerate(m.P):
            q = capa(i, p) if p.fn else antes and tuple(antes[2:])
            if q and antes and tuple(antes[2:]) == q: antes[1] = p.fin
            elif q: antes = [p.inicio, p.fin, *q]; r.append(antes)
            else: antes = None
    return [x for x in r if x[1] - x[0] > .5]
