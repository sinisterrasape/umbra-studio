"""
Faunatomía · rig y animación de un animal con Blender (gratis, sin interfaz).

Uso (Blender instalado en el PC, fuera del proyecto):
    blender --background --factory-startup --python blender/rig_animal.py -- <entrada.glb> <rig.json> <salida.glb>
También funciona con el módulo `bpy` de pip:  python blender/rig_animal.py -- <entrada.glb> <rig.json> <salida.glb>

Qué hace:
  1. Importa el GLB y lo lleva al espacio normalizado del estilo (cabeza hacia +X, suelo en z, largo fijo).
  2. Crea el esqueleto descrito en <rig.json> y pesa la malla con pesos automáticos (calor de Blender).
  3. Genera clips con fotogramas clave por código, según el tipo de cuerpo (por ahora «insecto»):
       reposo (respira, mira, balancea las raptoras) · andar (trípode alterno) · zarpazo (arma → lanza → vuelve)
  4. Exporta un GLB con esqueleto + clips; Remotion los reproduce con AnimationMixer.setTime(t) (determinista).
El rig.json de cada modelo se mide una vez (ver README): huesos «de → a», padres y grupos de patas.
"""
import json
import math
import sys

import bpy
import mathutils
from mathutils import Matrix, Quaternion, Vector

FPS = 30

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[-3:]
ENTRADA, SPEC, SALIDA = argv[0], argv[1], argv[2]
spec = json.load(open(SPEC, encoding="utf-8"))

# ---------------------------------------------------------------- 1. importar y normalizar
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = FPS
bpy.ops.import_scene.gltf(filepath=ENTRADA)
mallas = [o for o in bpy.data.objects if o.type == "MESH"]
R = Matrix.Rotation(spec["normalizar"]["rotacion_z"], 4, "Z")
puntos = [R @ o.matrix_world @ v.co for o in mallas for v in o.data.vertices]
mn = Vector((min(p.x for p in puntos), min(p.y for p in puntos), min(p.z for p in puntos)))
mx = Vector((max(p.x for p in puntos), max(p.y for p in puntos), max(p.z for p in puntos)))
esc = spec["normalizar"]["largo"] / (mx.x - mn.x)
centro = (mn + mx) / 2
T = Matrix.Translation((0, 0, spec["normalizar"]["suelo"])) @ Matrix.Scale(esc, 4) @ Matrix.Translation((-centro.x, -centro.y, -mn.z)) @ R
for o in mallas:
    m = T @ o.matrix_world
    o.parent = None
    o.data.transform(m)
    o.matrix_world = Matrix.Identity(4)
for o in list(bpy.data.objects):
    if o.type == "EMPTY":
        bpy.data.objects.remove(o)
# una sola malla: los pesos automáticos y el material de rayos X van mejor así
bpy.ops.object.select_all(action="DESELECT")
for o in mallas:
    o.select_set(True)
bpy.context.view_layer.objects.active = mallas[-1]
if len(mallas) > 1:
    bpy.ops.object.join()
malla = bpy.context.view_layer.objects.active
malla.name = "animal"

# ---------------------------------------------------------------- 2. esqueleto + pesos
def pesar(malla, arm):
    """
    Pesos propios (el «calor» de Blender falla en mallas con agujeros, típicas de Sketchfab):
      1. semillas: vértices claramente cerca de un solo hueso (dentro de su radio y sin otro hueso cerca);
      2. el resto se reparte por camino sobre la superficie (Dijkstra multi-fuente): una pata no «roba» el abdomen;
      3. piezas sueltas sin semilla (garras, antenas) → hueso más cercano;
      4. suavizado por vecinos para que las articulaciones doblen sin cortes; máximo 4 huesos por vértice.
    """
    import heapq
    import numpy as np

    nombres = list(spec["huesos"].keys())
    co = np.array([v.co[:] for v in malla.data.vertices])
    A = np.array([spec["huesos"][n]["de"] for n in nombres])
    B = np.array([spec["huesos"][n]["a"] for n in nombres])
    radio = np.array([spec["huesos"][n].get("radio", 0.06) for n in nombres])
    AB = B - A
    t = np.clip(np.einsum("vbk,bk->vb", co[:, None, :] - A[None], AB) / np.einsum("bk,bk->b", AB, AB)[None], 0, 1)
    D = np.linalg.norm(co[:, None, :] - (A[None] + t[..., None] * AB[None]), axis=2)  # distancia vértice-hueso
    Dn = D / radio[None]
    orden = np.argsort(Dn, axis=1)
    mejor, segundo = orden[:, 0], orden[:, 1]
    r1 = Dn[np.arange(len(co)), mejor]
    r2 = Dn[np.arange(len(co)), segundo]
    semilla = (r1 < 1.0) & (r2 > r1 * 1.6)
    n = len(co)
    vecinos = [[] for _ in range(n)]
    for e in malla.data.edges:
        a, b = e.vertices
        d = float(np.linalg.norm(co[a] - co[b]))
        vecinos[a].append((b, d))
        vecinos[b].append((a, d))
    etiqueta = np.full(n, -1)
    dist = np.full(n, np.inf)
    h = []
    for i in np.nonzero(semilla)[0]:
        etiqueta[i] = mejor[i]
        dist[i] = 0.0
        h.append((0.0, int(i)))
    heapq.heapify(h)
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]:
            continue
        for v, w in vecinos[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                etiqueta[v] = etiqueta[u]
                heapq.heappush(h, (d + w, v))
    sueltos = etiqueta < 0
    if sueltos.any():
        # cada pieza suelta (antena, garra, ojo) va ENTERA al hueso del vértice etiquetado más cercano a ella:
        # por distancia al hueso, la punta de una antena caía en una raptora levantada y se separaba de la cabeza
        from mathutils.kdtree import KDTree

        arbol = KDTree(int((~sueltos).sum()))
        idx_ok = np.nonzero(~sueltos)[0]
        for k, i in enumerate(idx_ok):
            arbol.insert(co[i], k)
        arbol.balance()
        pieza = np.full(n, -1)
        for i in np.nonzero(sueltos)[0]:
            if pieza[i] >= 0:
                continue
            pila, miembros = [int(i)], []
            pieza[i] = i
            while pila:
                u = pila.pop()
                miembros.append(u)
                for v, _ in vecinos[u]:
                    if pieza[v] < 0:
                        pieza[v] = i
                        pila.append(v)
            mejor_d, mejor_l = 1e9, 0
            for u in miembros:
                _, k, d = arbol.find(co[u])
                if d < mejor_d:
                    mejor_d, mejor_l = d, etiqueta[idx_ok[k]]
            etiqueta[miembros] = mejor_l
    W = np.zeros((n, len(nombres)))
    W[np.arange(n), etiqueta] = 1.0
    for _ in range(spec.get("suavizado", 8)):
        W2 = W.copy()
        for u in range(n):
            if vecinos[u]:
                W2[u] = 0.5 * W[u] + 0.5 * np.mean([W[v] for v, _ in vecinos[u]], axis=0)
        W = W2
    print(f"[rig] pesos: {int(semilla.sum())} semillas · {int(sueltos.sum())} vértices sueltos")
    grupos = {nm: malla.vertex_groups.new(name=nm) for nm in nombres}
    for u in range(n):
        top = np.argsort(W[u])[::-1][:4]
        s = W[u, top].sum()
        for b in top:
            if W[u, b] > 0.01:
                grupos[nombres[b]].add([u], float(W[u, b] / s), "REPLACE")
    malla.parent = arm
    mod = malla.modifiers.new("esqueleto", "ARMATURE")
    mod.object = arm



arm_data = bpy.data.armatures.new("esqueleto")
arm = bpy.data.objects.new("esqueleto", arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for nombre, h in spec["huesos"].items():
    b = arm_data.edit_bones.new(nombre)
    b.head, b.tail = Vector(h["de"]), Vector(h["a"])
    b.roll = 0
for nombre, h in spec["huesos"].items():
    if h["padre"]:
        b = arm_data.edit_bones[nombre]
        b.parent = arm_data.edit_bones[h["padre"]]
        b.use_connect = Vector(h["de"]) == Vector(spec["huesos"][h["padre"]]["a"])
bpy.ops.object.mode_set(mode="OBJECT")

pesar(malla, arm)

# ---------------------------------------------------------------- 3. clips
pb = arm.pose.bones
reposo_m = {}
dirs = {}


def leer_reposo():
    for b in arm.data.bones:
        reposo_m[b.name] = b.matrix_local.to_3x3()
        dirs[b.name] = (b.tail_local - b.head_local).normalized()


leer_reposo()


def dir_mundo(nombre):
    return dirs[nombre]


def giro(nombre, hacia, grados):
    """Cuaternión local que gira el hueso `grados` hacia el vector `hacia` (en espacio del mundo, pose de reposo)."""
    if abs(grados) < 1e-6:
        return Quaternion()
    eje = dir_mundo(nombre).cross(Vector(hacia))
    if eje.length < 1e-6:
        eje = Vector((0, 0, 1)).cross(dir_mundo(nombre))
    eje_local = (reposo_m[nombre].inverted() @ eje.normalized()).normalized()
    return Quaternion(eje_local, math.radians(grados))


def girar_z(nombre, grados):
    """Giro alrededor del eje vertical del mundo (cabeza que mira a un lado, pata que barre adelante/atrás)."""
    eje_local = (reposo_m[nombre].inverted() @ Vector((0, 0, 1))).normalized()
    return Quaternion(eje_local, math.radians(grados))


# ---- pose base: corrige la pose del modelo (p. ej. una raptora estirada, patas que no tocan el suelo) y la
# convierte en la nueva pose de reposo (malla + esqueleto), para que los clips partan de una pose natural.
pose_base = spec.get("pose_base", {})
if pose_base:
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for b in pb:
        b.rotation_mode = "QUATERNION"
        q = Quaternion()
        for paso in pose_base.get(b.name, []):
            q = q @ giro(b.name, paso["hacia"], paso["grados"])
        b.rotation_quaternion = q
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = malla
    bpy.ops.object.modifier_apply(modifier="esqueleto")
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mod = malla.modifiers.new("esqueleto", "ARMATURE")
    mod.object = arm
    leer_reposo()

# ---- apoyar en el suelo: las puntas de las patas de apoyo tocan z = suelo
apoyo = [c[-1] for c in spec["patas"]["grupo_a"] + spec["patas"]["grupo_b"]]
z_min = min(arm.data.bones[n].tail_local.z for n in apoyo)
dz = spec["normalizar"]["suelo"] - z_min + spec.get("hundir", 0.0)
print(f"[rig] puntas de apoyo: z mínima {z_min:.3f} → se baja {-dz:.3f}")
malla.data.transform(Matrix.Translation((0, 0, dz)))
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for b in arm.data.edit_bones:
    b.head.z += dz
    b.tail.z += dz
bpy.ops.object.mode_set(mode="OBJECT")
leer_reposo()


def suave(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


ADELANTE, ARRIBA, ABAJO = (1, 0, 0), (0, 0, 1), (0, 0, -1)

def pose_comun(t, q):
    """Respiración, mirada y balanceo: lo que hace el animal siempre."""
    resp = math.sin(t * 2 * math.pi / 2.0)
    for i, n in enumerate(spec["abdomen"]):
        q[n] = q.get(n, Quaternion()) @ giro(n, ARRIBA, (1.0 + 0.6 * i) * resp)
    q[spec["cabeza"]] = q.get(spec["cabeza"], Quaternion()) @ girar_z(spec["cabeza"], 9 * math.sin(t * 2 * math.pi / 4.0))
    q[spec["cuello"]] = q.get(spec["cuello"], Quaternion()) @ giro(spec["cuello"], ADELANTE, 2.5 * math.sin(t * 2 * math.pi / 3.0))
    for coxa, femur, tibia in spec["patas"]["raptoras"]:
        q[femur] = q.get(femur, Quaternion()) @ giro(femur, ARRIBA, 2.5 * math.sin(t * 1.7) + 1.2 * math.sin(t * 4.1))


def pata_paso(q, cadena, s):
    """s ∈ [0,1): 0–0.5 la pata vuela hacia delante y sube; 0.5–1 apoya y empuja hacia atrás."""
    fe, ti, ta = cadena
    if s < 0.5:
        u = s / 0.5
        barrido = -1 + 2 * suave(u)
        alza = math.sin(math.pi * u)
    else:
        u = (s - 0.5) / 0.5
        barrido = 1 - 2 * u
        alza = 0.0
    q[fe] = q.get(fe, Quaternion()) @ giro(fe, ADELANTE, 13 * barrido) @ giro(fe, ARRIBA, 22 * alza)
    q[ti] = q.get(ti, Quaternion()) @ giro(ti, ARRIBA, 10 * alza)
    q[ta] = q.get(ta, Quaternion()) @ giro(ta, ARRIBA, 12 * alza)


def clip_reposo(t):
    q = {}
    pose_comun(t, q)
    return q


def clip_andar(t, ciclo=1.0):
    q = {}
    pose_comun(t, q)
    s = (t / ciclo) % 1.0
    for cadena in spec["patas"]["grupo_a"]:
        pata_paso(q, cadena, s)
    for cadena in spec["patas"]["grupo_b"]:
        pata_paso(q, cadena, (s + 0.5) % 1.0)
    for coxa, femur, tibia in spec["patas"]["raptoras"]:  # las raptoras se mecen al andar
        q[coxa] = q.get(coxa, Quaternion()) @ giro(coxa, ADELANTE, 4 * math.sin(2 * math.pi * s))
    return q


def curva_zarpazo(t):
    """(armado, lanzado): armado 0.15→0.45 s; lanzado 0.45→0.70 s; aguanta; vuelve 0.90→1.50 s."""
    if t < 0.15:
        return 0.0, 0.0
    if t < 0.45:
        return suave((t - 0.15) / 0.3), 0.0
    if t < 0.7:
        u = 1 - (1 - (t - 0.45) / 0.25) ** 2  # sale rápido y frena al llegar (8 fotogramas)
        return 1 - u, u
    if t < 0.9:
        return 0.0, 1.0
    return 0.0, 1 - suave((t - 0.9) / 0.6)


def clip_zarpazo(t):
    q = {}
    pose_comun(t, q)
    arma, lanza = curva_zarpazo(t)
    for coxa, femur, tibia in spec["patas"]["raptoras"]:
        q[coxa] = q.get(coxa, Quaternion()) @ giro(coxa, ARRIBA, 18 * arma) @ giro(coxa, ADELANTE, 25 * lanza)
        q[femur] = q.get(femur, Quaternion()) @ giro(femur, ARRIBA, 22 * arma) @ giro(femur, ADELANTE, 32 * lanza)
        q[tibia] = q.get(tibia, Quaternion()) @ giro(tibia, ABAJO, 35 * arma) @ giro(tibia, ADELANTE, 28 * lanza)
    c = spec["cuello"]
    q[c] = q.get(c, Quaternion()) @ giro(c, ADELANTE, -6 * arma + 14 * lanza)
    return q


def clip_comer(t):
    """Sujeta la presa junto a la boca y mordisquea (la presa la pinta Remotion entre las raptoras)."""
    q = {}
    pose_comun(t, q)
    for coxa, femur, tibia in spec["patas"]["raptoras"]:
        q[coxa] = q.get(coxa, Quaternion()) @ giro(coxa, ADELANTE, 12)
        q[tibia] = q.get(tibia, Quaternion()) @ giro(tibia, ABAJO, 12 + 6 * math.sin(t * 2 * math.pi * 1.5))
    cab = spec["cabeza"]
    q[cab] = q.get(cab, Quaternion()) @ giro(cab, ABAJO, 10 + 7 * max(0.0, math.sin(t * 2 * math.pi * 3.0)))
    return q


def clip_saltar(t):
    """Se agacha (0–0.4 s), se impulsa (0.4–0.55 s) y en el aire abre las patas; la trayectoria la pone Remotion."""
    q = {}
    pose_comun(t, q)
    agacha = suave(t / 0.4) * (1 - suave((t - 0.4) / 0.15))
    estira = suave((t - 0.4) / 0.15)
    for cadena in spec["patas"]["grupo_a"] + spec["patas"]["grupo_b"]:
        fe, ti, ta = cadena
        q[fe] = q.get(fe, Quaternion()) @ giro(fe, ARRIBA, 18 * agacha) @ giro(fe, (-1, 0, 0), 25 * estira)
        q[ti] = q.get(ti, Quaternion()) @ giro(ti, (-1, 0, 0), 20 * estira)
    for coxa, femur, tibia in spec["patas"]["raptoras"]:
        q[coxa] = q.get(coxa, Quaternion()) @ giro(coxa, ADELANTE, 30 * estira)
        q[femur] = q.get(femur, Quaternion()) @ giro(femur, ADELANTE, 20 * estira)
    return q


def clip_flotar(t):
    """Flota agotada sobre el agua: patas abiertas y planas, pequeños espasmos."""
    q = {}
    pose_comun(t * 0.4, q)
    for cadena in spec["patas"]["grupo_a"] + spec["patas"]["grupo_b"]:
        fe, ti, ta = cadena
        lado = 1 if dir_mundo(fe).y > 0 else -1
        q[fe] = q.get(fe, Quaternion()) @ giro(fe, ARRIBA, 14 + 3 * math.sin(t * 5 + lado))
        q[ti] = q.get(ti, Quaternion()) @ giro(ti, ARRIBA, 30)
    for coxa, femur, tibia in spec["patas"]["raptoras"]:
        q[coxa] = q.get(coxa, Quaternion()) @ giro(coxa, ADELANTE, 35)
        q[tibia] = q.get(tibia, Quaternion()) @ giro(tibia, ADELANTE, 25)
    q[spec["cuello"]] = q.get(spec["cuello"], Quaternion()) @ giro(spec["cuello"], ADELANTE, 30)
    return q


CLIPS = {"reposo": (clip_reposo, 4.0), "andar": (clip_andar, 2.0), "zarpazo": (clip_zarpazo, 1.6), "comer": (clip_comer, 2.0), "saltar": (clip_saltar, 1.2), "flotar": (clip_flotar, 4.0)}

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="POSE")
for b in pb:
    b.rotation_mode = "QUATERNION"
arm.animation_data_create()
for nombre, (fn, dur) in CLIPS.items():
    accion = bpy.data.actions.new(nombre)
    accion.use_fake_user = True
    arm.animation_data.action = accion
    n = int(round(dur * FPS))
    for f in range(n + 1):
        q = fn(f / FPS)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion())
            b.keyframe_insert("rotation_quaternion", frame=f + 1)
    # una pista NLA por clip para que el exportador los guarde todos con su nombre
    pista = arm.animation_data.nla_tracks.new()
    pista.name = nombre
    pista.strips.new(nombre, 1, accion)
    pista.mute = True
    arm.animation_data.action = None
    print(f"[rig] clip {nombre}: {n + 1} fotogramas")
bpy.ops.object.mode_set(mode="OBJECT")
for b in pb:
    b.rotation_quaternion = Quaternion()

# ---------------------------------------------------------------- 4. exportar
bpy.ops.export_scene.gltf(
    filepath=SALIDA,
    export_format="GLB",
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_skins=True,
    export_yup=True,
    export_apply=False,
)
print(f"[rig] GLB animado → {SALIDA}")
