"""
Vídeo completo de Animatomía renderizado en Blender, plano a plano (un «beat» del guion = un plano).

Lee out/escena.json (scripts/exportar_escena.ts: cámara, mantis y actores fotograma a fotograma, calculados con
las mismas funciones que anclan las etiquetas de Remotion) y monta cada plano: escenario, mantis con su esqueleto
y clips, rayos X con órganos, actores (larvas, huevos, gusano, mosquito, trucha). Remotion pone encima el HUD,
la voz y los cortes.

  blender -b --factory-startup --python blender/planos/video.py -- --beat e05 --res 960x540 --muestras 48
Opciones: --beat eNN (obligatorio) · --solo-fotogramas 1,60 · --desde/--hasta · --muestras N · --res AxB · --escena out/escena_short.json (Short)
Salida: out/blender/video/<beat>/<beat>.mp4 y copia en public/blender/<beat>.mp4 (fuera de git).
"""
import json
import math
import os
import random
import shutil
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun as C  # noqa: E402
import larva_quironomido as LQ  # noqa: E402

RAIZ = os.path.normpath(os.path.join(C.AQUI, "..", ".."))
MODELOS = os.path.join(RAIZ, "public", "modelos")
ESTILO = {"rayosX": "#7DFF9A", "intestino": "#EF5B24", "gusano": "#E3CB93", "fondoCentro": "#1B4A5A", "fondoBorde": "#000C14"}
B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three.js (Y arriba) → Blender (Z arriba)
B_INV = B.inverted()


def op(nombre, defecto):
    a = sys.argv
    return a[a.index(f"--{nombre}") + 1] if f"--{nombre}" in a else defecto


def p3(v):
    return Vector((v[0], -v[2], v[1]))


def m3(e):
    """Matriz de three.js (16 valores por columnas) → matriz del mundo en Blender."""
    m = Matrix([[e[c * 4 + r] for c in range(4)] for r in range(4)])
    return B @ m @ B_INV


# ---------------------------------------------------------------- canales de animación (API de acciones por capas)
INTERP = {"CONSTANT": 0, "LINEAR": 1}


def fcurves_de(accion):
    return {(fc.data_path, fc.array_index): fc for capa in accion.layers for tira in capa.strips
            for cb in tira.channelbags for fc in cb.fcurves}


def escribir(idb, canales, nombre, id_type="OBJECT", interp="LINEAR"):
    """canales: {(ruta, índice): [valor en el fotograma 1, 2, …]} → acción nueva asignada a `idb`."""
    act = bpy.data.actions.new(nombre)
    slot = act.slots.new(id_type=id_type, name=nombre)
    tira = act.layers.new("Capa").strips.new(type="KEYFRAME")
    cb = tira.channelbag(slot, ensure=True)
    for (ruta, i), vals in canales.items():
        modo = INTERP["CONSTANT" if isinstance(vals[0], bool) else interp]
        fc = cb.fcurves.new(ruta, index=i)
        fc.keyframe_points.add(len(vals))
        co = []
        for k, v in enumerate(vals):
            co += [k + 1, float(v)]
        fc.keyframe_points.foreach_set("co", co)
        fc.keyframe_points.foreach_set("interpolation", [modo] * len(vals))
        fc.update()
    if not idb.animation_data:
        idb.animation_data_create()
    idb.animation_data.action = act
    idb.animation_data.action_slot = slot
    return act


def canales_matriz(matrices, visibles=None):
    """Matrices del mundo por fotograma → canales de posición, cuaternión (continuo), escala y visibilidad."""
    can = {(r, i): [] for r, n in (("location", 3), ("rotation_quaternion", 4), ("scale", 3)) for i in range(n)}
    previo = None
    for m in matrices:
        loc, q, esc = m.decompose()
        if previo is not None and previo.dot(q) < 0:
            q = -q
        previo = q
        for i in range(3):
            can[("location", i)].append(loc[i])
            can[("scale", i)].append(esc[i])
        for i in range(4):
            can[("rotation_quaternion", i)].append(q[i])
    if visibles is not None:
        can[("hide_render", 0)] = [not v for v in visibles]
    return can


def animar_objeto(ob, matrices, visibles=None):
    ob.rotation_mode = "QUATERNION"
    escribir(ob, canales_matriz(matrices, visibles), f"{ob.name} plano")


def hornear_esqueleto(arm, acciones, por_fotograma, extra=None):
    """por_fotograma: lista de (nombre_clip, segundo). Evalúa el clip en ese segundo y lo hornea en una acción
    nueva (los clips van a 30 fps desde el fotograma 1). extra(f, canales) permite retocar huesos."""
    curvas = {n: fcurves_de(a) for n, a in acciones.items()}
    claves = sorted({k for c in curvas.values() for k in c})
    can = {k: [] for k in claves}
    for f, (clip, t) in enumerate(por_fotograma):
        a = acciones.get(clip) or next(iter(acciones.values()))
        cs = curvas[a.name if a.name in curvas else clip]
        ini, fin = a.frame_range
        x = min(max(1 + t * C.FPS, ini), fin)
        for k in claves:
            fc = cs.get(k)
            if fc is not None:
                v = fc.evaluate(x)
            else:
                ruta, i = k
                v = (1.0 if i == 0 else 0.0) if ruta.endswith("rotation_quaternion") else (1.0 if ruta.endswith("scale") else 0.0)
            can[k].append(v)
        if extra:
            extra(f, can)
    if arm.animation_data:
        for t in list(arm.animation_data.nla_tracks):
            arm.animation_data.nla_tracks.remove(t)
    escribir(arm, can, f"{arm.name} horneado")


def importar_glb(ruta):
    antes = set(bpy.data.objects)
    acciones_antes = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=ruta)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    acciones = {a.name: a for a in bpy.data.actions if a not in acciones_antes}
    return nuevos, acciones


def normalizar(nuevos, largo, giro_z=0.0, nombre="Modelo"):
    """Mete el modelo importado en un vacío, lo gira, lo escala a `largo` en X y lo centra (como ModelosTemp.tsx)."""
    interior = bpy.data.objects.new(f"{nombre} interior", None)
    bpy.context.collection.objects.link(interior)
    for o in nuevos:
        if o.parent is None:
            o.parent = interior
    interior.rotation_euler = (0, 0, giro_z)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in nuevos if o.type == "MESH" for c in o.bound_box]
    xs = [p.x for p in pts]
    esc = largo / max(max(xs) - min(xs), 1e-4)
    interior.scale = (esc, esc, esc)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in nuevos if o.type == "MESH" for c in o.bound_box]
    centro = sum(pts, Vector()) / len(pts)
    caja_c = Vector(((min(p.x for p in pts) + max(p.x for p in pts)) / 2, (min(p.y for p in pts) + max(p.y for p in pts)) / 2,
                     (min(p.z for p in pts) + max(p.z for p in pts)) / 2))
    del centro
    interior.location = -caja_c
    raiz = bpy.data.objects.new(nombre, None)
    bpy.context.collection.objects.link(raiz)
    interior.parent = raiz
    return raiz


def tintar(objetos, color, rugosidad_max=None, sss=0.0):
    hechos = set()
    for o in objetos:
        for sl in getattr(o, "material_slots", []):
            m = sl.material
            if not m or m.name in hechos or not m.node_tree:
                continue
            hechos.add(m.name)
            nt = m.node_tree
            p = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if not p:
                continue
            p.inputs["Metallic"].default_value = 0.0
            if rugosidad_max is not None and not p.inputs["Roughness"].is_linked:
                p.inputs["Roughness"].default_value = min(p.inputs["Roughness"].default_value, rugosidad_max)
            if sss:
                p.inputs["Subsurface Weight"].default_value = sss
                p.inputs["Subsurface Scale"].default_value = 0.03
            ent = p.inputs["Base Color"]
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
            mx.inputs[0].default_value = 1.0
            mx.inputs[7].default_value = (*C.hex_a_lineal(color), 1)
            if ent.is_linked:
                nt.links.new(ent.links[0].from_socket, mx.inputs[6])
            else:
                mx.inputs[6].default_value = ent.default_value[:]
            nt.links.new(mx.outputs[2], ent)


def material_rayos_x(color):
    """Carcasa en rayos X: translúcida con el borde brillante (Fresnel), como rayosx.ts."""
    m = bpy.data.materials.new("Rayos X")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    pot = nt.nodes.new("ShaderNodeMath")
    pot.operation = "POWER"
    pot.inputs[1].default_value = 2.6
    nt.links.new(lw.outputs["Facing"], pot.inputs[0])
    fuerza = nt.nodes.new("ShaderNodeMath")
    fuerza.operation = "MULTIPLY_ADD"
    fuerza.inputs[1].default_value = 3.0
    fuerza.inputs[2].default_value = 0.025
    nt.links.new(pot.outputs[0], fuerza.inputs[0])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*C.hex_a_lineal(color), 1)
    nt.links.new(fuerza.outputs[0], em.inputs["Strength"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    su = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(tr.outputs[0], su.inputs[0])
    nt.links.new(em.outputs[0], su.inputs[1])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(su.outputs[0], out.inputs["Surface"])
    return m


def curva(nombre, puntos, radio, mat, res=3, poly=True):
    cu = bpy.data.curves.new(nombre, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radio
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    cu.resolution_u = 2
    sp = cu.splines.new("POLY" if poly else "NURBS")
    sp.points.add(len(puntos) - 1)
    for p, v in zip(sp.points, puntos):
        p.co = (*v, 1)
    ob = bpy.data.objects.new(nombre, cu)
    bpy.context.collection.objects.link(ob)
    if mat:
        cu.materials.append(mat)
    return ob


# ---------------------------------------------------------------- piedras por código
def piedra(nombre, escala, semilla, techo=None, sub=5, mat=None):
    """Canto rodado irregular. techo: altura (local) a la que se aplana la cara de arriba (para apoyar a la mantis)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((semilla * 3.1, semilla * 1.7, semilla * 2.3))
    for v in bm.verts:
        d = v.co.normalized()
        r = 1.0 + 0.3 * noise.fractal(d * 1.4 + off, 0.6, 2.0, 4) + 0.04 * noise.noise(d * 7 + off)
        p = Vector((d.x * escala[0], d.y * escala[1], d.z * escala[2])) * r
        if techo is not None and p.z > techo:
            # cima comprimida, no cortada: queda redondeada y casi plana donde se apoya la mantis
            h = 0.22
            p.z = techo + h * math.tanh((p.z - techo) / h) + 0.02 * noise.noise(p * 5 + off)
        v.co = p
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    for pl in me.polygons:
        pl.use_smooth = True
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        C.asignar(ob, mat)
    return ob


def material_roca(nombre="Roca mojada", oscurecer=0.55, escala=1.2):
    m = C.material_pbr_imagenes(nombre, os.path.join(C.TEMP, "mossy_rock"), "mossy_rock", escala=escala,
                                tono=(oscurecer * 0.95, oscurecer, oscurecer * 0.92), caja=True)
    return m


# ---------------------------------------------------------------- escenarios
def mundo_estudio(centro, borde, fuerza=1.3, ambiente=0.12):
    """Fondo de estudio en el mundo (coordenadas de pantalla): degradado radial que solo ve la cámara.
    Al estar en el mundo, el suelo «atrapa sombras» deja ver el degradado con la sombra de contacto encima."""
    s = bpy.context.scene
    w = bpy.data.worlds.new("Estudio")
    s.world = w
    if hasattr(w, "use_nodes"):
        w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (-0.5 * 1.6, -0.45 * 1.25, 0)
    mp.inputs["Scale"].default_value = (1.6, 1.25, 1)
    nt.links.new(tc.outputs["Window"], mp.inputs["Vector"])
    gr = nt.nodes.new("ShaderNodeTexGradient")
    gr.gradient_type = "SPHERICAL"
    nt.links.new(mp.outputs[0], gr.inputs["Vector"])
    rampa = nt.nodes.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].color = (*C.hex_a_lineal(borde), 1)
    rampa.color_ramp.elements[1].color = (*C.hex_a_lineal(centro), 1)
    rampa.color_ramp.interpolation = "EASE"
    nt.links.new(gr.outputs["Fac"], rampa.inputs["Fac"])
    lp = nt.nodes.new("ShaderNodeLightPath")
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs[6].default_value = (*[c * ambiente / fuerza for c in C.hex_a_lineal(centro)], 1)
    nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
    nt.links.new(rampa.outputs["Color"], mx.inputs[7])
    nt.links.new(mx.outputs[2], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = fuerza


def escenario_estudio(cam, centro=(-0.3, 0.0, 0.25)):
    mundo_estudio(ESTILO["fondoCentro"], ESTILO["fondoBorde"])
    bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 0, -0.4))
    suelo = bpy.context.object
    suelo.name = "Sombra"
    suelo.is_shadow_catcher = True
    C.luces_estudio(centro, escala=1.0, clave_e=700, contorno_e=900, relleno_e=40)
    C.polvo((0, 1.0, 0.4), (9, 6, 4), cantidad=70, radio=0.018, fuerza=0.5, color=(0.5, 0.85, 0.95), deriva=(0.04, 0, 0.02))


def mundo_degradado(arriba, horizonte, fuerza=1.0):
    s = bpy.context.scene
    w = bpy.data.worlds.new("Cielo")
    s.world = w
    if hasattr(w, "use_nodes"):
        w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    rampa = nt.nodes.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position = 0.0
    rampa.color_ramp.elements[0].color = (*C.hex_a_lineal(horizonte), 1)
    rampa.color_ramp.elements[1].position = 0.45
    rampa.color_ramp.elements[1].color = (*C.hex_a_lineal(arriba), 1)
    nt.links.new(sep.outputs["Z"], rampa.inputs[0])
    nt.links.new(rampa.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = fuerza
    return w


def sol(direccion, color, fuerza, angulo=3.0):
    d = bpy.data.lights.new("Sol", "SUN")
    d.energy = fuerza
    d.color = C.hex_a_lineal(color)
    d.angle = math.radians(angulo)
    ob = bpy.data.objects.new("Sol", d)
    bpy.context.collection.objects.link(ob)
    ob.rotation_euler = (-Vector(direccion)).to_track_quat("-Z", "Y").to_euler()
    return ob


def material_agua_superficie(color, rugosidad=0.04, desde_abajo=False):
    m = bpy.data.materials.new("Superficie del agua")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*C.hex_a_lineal(color), 1)
    p.inputs["Roughness"].default_value = rugosidad
    p.inputs["IOR"].default_value = 1.33
    p.inputs["Transmission Weight"].default_value = 1.0 if desde_abajo else 0.0
    # olas: ruido 4D animado (W = tiempo) como relieve
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.3, 2.2, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    ru = nt.nodes.new("ShaderNodeTexNoise")
    ru.noise_dimensions = "4D"
    ru.inputs["Scale"].default_value = 1.6
    ru.inputs["Detail"].default_value = 4
    nt.links.new(mp.outputs[0], ru.inputs["Vector"])
    fc = ru.inputs["W"].driver_add("default_value")
    fc.driver.expression = "frame/45"
    bu = nt.nodes.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.35
    bu.inputs["Distance"].default_value = 0.05
    nt.links.new(ru.outputs["Fac"], bu.inputs["Height"])
    nt.links.new(bu.outputs["Normal"], p.inputs["Normal"])
    if desde_abajo:
        # las sombras atraviesan la superficie (si no, el sol no entra en el agua sin cáusticas)
        lp = nt.nodes.new("ShaderNodeLightPath")
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mx = nt.nodes.new("ShaderNodeMixShader")
        out = nt.nodes["Material Output"]
        nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs[0])
        nt.links.new(p.outputs[0], mx.inputs[1])
        nt.links.new(tr.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs["Surface"])
    return m


def volumen(nombre, centro, tam, color, densidad, anisotropia=0.5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centro)
    vol = bpy.context.object
    vol.name = nombre
    vol.scale = tam
    m = bpy.data.materials.new(nombre)
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    pv = nt.nodes.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (*color, 1)
    pv.inputs["Density"].default_value = densidad
    pv.inputs["Anisotropy"].default_value = anisotropia
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(pv.outputs[0], out.inputs["Volume"])
    C.asignar(vol, m)
    vol.visible_shadow = False
    return vol


def arbol(semilla, conifera):
    rnd = random.Random(semilla)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.07, radius2=0.04, depth=0.35,
                          matrix=Matrix.Translation((0, 0, 0.175)))
    if conifera:
        for i in range(5):
            u = i / 5
            r = 0.5 * (1 - u * 0.75) * (0.85 + rnd.random() * 0.3)
            bmesh.ops.create_cone(bm, cap_ends=False, segments=11, radius1=r, radius2=0.0, depth=0.42,
                                  matrix=Matrix.Translation((0, 0, 0.42 + u * 0.62)))
    else:
        for _ in range(4):
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.22 + rnd.random() * 0.12,
                                       matrix=Matrix.Translation(((rnd.random() - 0.5) * 0.45, (rnd.random() - 0.5) * 0.45, 0.55 + rnd.random() * 0.45)))
    me = bpy.data.meshes.new("Árbol")
    bm.to_mesh(me)
    return me


def escenario_orilla(luz):
    L = {
        "atardecer": dict(arriba="#1f3354", horizonte="#f0a466", sol=(-0.55, 0.8, 0.22), color_sol="#ffc38a", fuerza=3.2, agua="#0a2630", bruma=(0.95, 0.72, 0.55)),
        "mediodia": dict(arriba="#2f6fb8", horizonte="#cfe5f2", sol=(0.25, 0.3, 0.92), color_sol="#ffffff", fuerza=4.0, agua="#0b3440", bruma=(0.8, 0.9, 1.0)),
    }[luz]
    mundo_degradado(L["arriba"], L["horizonte"], 1.0)
    s_ob = sol(L["sol"], L["color_sol"], L["fuerza"] * 0.8, angulo=6.0)
    s_ob.visible_glossy = False  # sin destello blanco del sol en el agua: refleja solo el cielo
    roca = material_roca(oscurecer=0.6, escala=0.9)
    # la piedra de la mantis: cima plana en z = -0.4 (el suelo del escenario), base bajo el agua
    piedra("Piedra grande", (1.8, 1.5, 1.9), 3, techo=-0.2, mat=roca).location = (0, 0, -0.38)
    # relleno cálido desde el lado de la cámara: la mantis no queda en silueta pura a contraluz
    C.luz_area("Relleno orilla", (1.5, -5.0, 1.5), (0.5, 0, 0.0), (1.0, 0.8, 0.62), 450, 3.0)
    rnd = random.Random(11)
    for i in range(16):
        ang, d = rnd.random() * 2 * math.pi, 2.4 + rnd.random() * 4
        s = 0.25 + rnd.random() * 0.5
        x, y = math.cos(ang) * d, math.sin(ang) * d
        if y < -1.8 and abs(x) < 3:  # deja libre el lado de la cámara
            continue
        piedra(f"Canto {i}", (s * 1.3, s, s * 0.6), 10 + i, sub=3, mat=roca).location = (x, y, -1.6 + s * 0.1)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -1.6))
    agua = bpy.context.object
    agua.name = "Agua"
    C.asignar(agua, material_agua_superficie(L["agua"], 0.09))
    # otra orilla en la bruma: lomas oscuras y árboles
    m_orilla = C.material("Otra orilla", "#1c2a22", rugosidad=1.0)
    m_arbol = C.material("Árboles", "#24331f", rugosidad=0.95)
    mallas = [arbol(k, k % 2 == 0) for k in range(5)]
    for i in range(14):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(-30 + rnd.random() * 60, 26 + rnd.random() * 10, -1.6))
        o = bpy.context.object
        o.scale = (4 + rnd.random() * 6, 3, 1.2 + rnd.random() * 2)
        C.asignar(o, m_orilla)
    for i in range(70):
        x, y = -30 + rnd.random() * 60, 24 + rnd.random() * 10
        o = bpy.data.objects.new("Árbol", mallas[i % 5])
        bpy.context.collection.objects.link(o)
        o.location = (x, y, -1.2 + rnd.random() * 0.8)
        e = 1.9 + rnd.random() * 2.4
        o.scale = (e, e, e)
        o.rotation_euler[2] = rnd.random() * 6.28
        if not o.data.materials:
            o.data.materials.append(m_arbol)
    volumen("Bruma", (0, 22, 4), (120, 36, 14), L["bruma"], 0.005, 0.6)


def lecho_rio(z, tam=40):
    bpy.ops.mesh.primitive_plane_add(size=tam, location=(0, 0, z))
    suelo = bpy.context.object
    suelo.name = "Lecho"
    C.asignar(suelo, C.material_pbr_imagenes("Lecho", os.path.join(C.TEMP, "river_small_rocks"), "river_small_rocks",
                                             escala=tam / 0.9, tono=(0.42, 0.5, 0.42)))
    return suelo


def cantos_rio(z, cantidad=26):
    """Cantos rodados (Poly Haven) alrededor, con el centro y el lado de la cámara libres."""
    sueltas = C.cargar_gltf(os.path.join(C.TEMP, "rock_moss_set_01", "rock_moss_set_01.gltf"))
    grandes = C.cargar_gltf(os.path.join(C.TEMP, "boulder_01", "boulder_01.gltf"))
    for o in grandes + sueltas:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    bpy.context.view_layer.update()
    rnd = random.Random(7)

    def poner(o, x, y, tam, giro):
        f = tam / max(max(o.dimensions), 1e-4)
        o.scale = (o.scale[0] * f, o.scale[1] * f, o.scale[2] * f)
        o.rotation_euler[2] = giro
        bpy.context.view_layer.update()
        zmin = min((o.matrix_world @ Vector(v)).z for v in o.bound_box)
        o.location = (x, y, o.location.z - zmin + z - tam * 0.1)

    poner(grandes[0], 2.6, 3.2, 2.2, 0.6)
    otra = grandes[0].copy()
    bpy.context.collection.objects.link(otra)
    poner(otra, -3.4, 4.5, 2.8, 2.2)
    puestas = 0
    while puestas < cantidad:
        x, y = -7 + rnd.random() * 14, -2 + rnd.random() * 9
        if math.hypot(x, y) < 1.6 or (y < 0.8 and abs(x) < 4):
            continue
        o = sueltas[rnd.randrange(len(sueltas))].copy()
        bpy.context.collection.objects.link(o)
        poner(o, x, y, 0.15 + rnd.random() * 0.5, rnd.random() * 6.28)
        puestas += 1
    for _ in range(90):  # grava fina por todo el lecho (también cerca, sin tapar el centro)
        x, y = -5 + rnd.random() * 10, -1.5 + rnd.random() * 7
        if math.hypot(x, y) < 1.1:
            continue
        o = sueltas[rnd.randrange(len(sueltas))].copy()
        bpy.context.collection.objects.link(o)
        poner(o, x, y, 0.03 + rnd.random() * 0.08, rnd.random() * 6.28)
    for o in sueltas:
        o.hide_render = o.hide_viewport = True
    C.ajustar_materiales(grandes + sueltas, oscurecer=0.5, rugosidad=0.55)


def rayos_luz(z_sup, n=6, energia=900):
    rnd = random.Random(21)
    for i in range(n):
        d = bpy.data.lights.new(f"Rayo {i}", "SPOT")
        d.energy = energia * (0.7 + rnd.random() * 0.6)
        d.color = (0.75, 0.95, 0.9)
        d.spot_size = math.radians(8 + rnd.random() * 8)
        d.spot_blend = 0.6
        d.shadow_soft_size = 0.2
        ob = bpy.data.objects.new(f"Rayo {i}", d)
        bpy.context.collection.objects.link(ob)
        ob.location = (-3 + i * 1.3 + rnd.uniform(-0.3, 0.3), 1.0 + rnd.random() * 3, z_sup)
        ob.rotation_euler = (math.radians(rnd.uniform(6, 14)), math.radians(rnd.uniform(-12, 6)), 0)


def escenario_fondo_rio(z=-0.4, densidad=0.06, luz_arriba=5.0):
    LQ.mundo_agua(bpy.context.scene)
    lecho_rio(z)
    cantos_rio(z)
    volumen("Agua", (0, 4, z + 3.5), (40, 40, 9), (0.3, 0.65, 0.6), densidad, 0.55)
    rayos_luz(z + 4.5)
    C.luz_area("Superficie", (0, 1.5, z + 4.6), (0, 1.5, z), (0.8, 1.0, 0.95), 600 * luz_arriba / 5, 8)
    C.polvo((0, 1.5, z + 1.0), (6, 5, 2.4), cantidad=90, radio=0.008, fuerza=0.6, color=(0.7, 0.9, 0.85), deriva=(0.03, 0.01, 0.02))


def agua_turquesa():
    """Agua turquesa densa: absorbe más de lo que dispersa (no lechosa) y esconde el horizonte del fondo."""
    vol = volumen("Agua", (0, 0, -6.003), (200, 200, 12), (0.06, 0.42, 0.42), 0.11, 0.55)
    pv = next(n for n in vol.active_material.node_tree.nodes if n.type == "PRINCIPLED_VOLUME")
    pv.inputs["Absorption Color"].default_value = (0.35, 0.85, 0.8, 1)
    return vol


def escenario_bajo_superficie():
    mundo_degradado("#3f7fb0", "#a9cfd8", 0.7)
    s_ob = sol((-0.3, 0.4, 0.86), "#fff2da", 3.0, angulo=18.0)
    # el sol no se ve como disco a través de la superficie: queda la mancha difusa de la ventana de Snell
    s_ob.visible_transmission = False
    s_ob.visible_glossy = False
    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, 0))
    sup = bpy.context.object
    sup.name = "Superficie"
    C.asignar(sup, material_agua_superficie("#ffffff", 0.02, desde_abajo=True))
    agua_turquesa()
    lecho_rio(-6.0, tam=240)
    rayos_luz(-0.05, n=7, energia=1500)
    # contorno frío desde abajo: la mantis que flota se lee contra la superficie
    C.luz_area("Contorno mantis", (0.6, 2.4, -0.5), (0, 0, 0.3), (0.6, 0.9, 1.0), 120, 3.0)
    # bajo el agua la superficie hace de espejo (reflexión total): las lámparas no deben verse reflejadas
    for o in bpy.context.scene.objects:
        if o.type == "LIGHT" and o.data.type != "SUN":
            o.visible_camera = o.visible_glossy = o.visible_transmission = False
    C.polvo((0, 0.5, -1.2), (7, 5, 2.4), cantidad=110, radio=0.009, fuerza=0.6, color=(0.75, 0.92, 0.88), deriva=(0.03, 0.01, 0.0))


# ---------------------------------------------------------------- mantis
def mantis(beat, datos, fotos):
    nuevos, acciones = importar_glb(os.path.join(MODELOS, datos["modelo"]))
    arm = next(o for o in nuevos if o.type == "ARMATURE")
    malla = next(o for o in nuevos if o.type == "MESH" and o.parent == arm)
    for o in nuevos:
        if o not in (arm, malla) and o.parent is None:
            bpy.data.objects.remove(o)
    raiz = bpy.data.objects.new("Mantis", None)
    bpy.context.collection.objects.link(raiz)
    arm.parent = raiz
    tintar([malla], "#cfe6bf", rugosidad_max=0.45, sss=0.08)
    if beat["rayosX"]:
        C.asignar(malla, material_rayos_x(ESTILO["rayosX"]))
        malla.visible_shadow = False
    # giro extra de la cabeza (mirar a cámara) sobre la vertical
    cab = arm.data.bones.get("cabeza")
    eje = (cab.matrix_local.to_3x3().inverted() @ Vector((0, 0, 1))).normalized() if cab else None
    ruta_q = 'pose.bones["cabeza"].rotation_quaternion'

    def girar_cabeza(f, can):
        ang = fotos[f]["mantis"]["cabeza"]
        if not ang or eje is None or (ruta_q, 0) not in can:
            return
        q = Quaternion([can[(ruta_q, i)][-1] for i in range(4)])
        q = Quaternion(eje, ang) @ q
        for i in range(4):
            can[(ruta_q, i)][-1] = q[i]

    hornear_esqueleto(arm, acciones, [(f["mantis"]["clip"], f["mantis"]["t"]) for f in fotos], girar_cabeza)
    animar_objeto(raiz, [m3(f["mantis"]["m"]) for f in fotos], [f["mantis"]["visible"] for f in fotos])
    if beat["rayosX"]:
        organos(arm, datos["anatomia"], fotos)
    # si desaparece (se la come la trucha): burbujas y un remolino donde estaba
    vis = [f["mantis"]["visible"] for f in fotos]
    corte = next((k for k in range(1, len(vis)) if vis[k - 1] and not vis[k]), None)
    if corte is not None:
        c = m3(fotos[corte]["mantis"]["m"]).translation
        burbujas(Vector((c.x, c.y, -0.3)), corte + 1, len(fotos))
    return raiz


def burbujas(centro, f0, f_fin, n=45, dura=50):
    rnd = random.Random(4)
    m = C.material("Burbuja", (1, 1, 1), rugosidad=0.0, transmision=1.0)
    m.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 0.75  # aire dentro del agua
    for i in range(n):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=rnd.uniform(0.008, 0.04), segments=16, ring_count=8)
        b = bpy.context.object
        b.name = f"Burbuja {i}"
        bpy.ops.object.shade_smooth()
        C.asignar(b, m)
        r0, a0, v = rnd.uniform(0.05, 0.5), rnd.uniform(0, 6.28), rnd.uniform(0.6, 1.6)
        ini = f0 + rnd.randrange(0, 12)
        for f in range(ini, min(ini + dura, f_fin) + 1, 3):
            u = (f - ini) / dura
            ang = a0 + u * 5.0  # remolino
            r = r0 * (1 - 0.6 * u)
            b.location = centro + Vector((math.cos(ang) * r, math.sin(ang) * r, min(u * v * 0.3, 0.27)))
            b.keyframe_insert("location", frame=f)
        b.hide_render = True
        b.keyframe_insert("hide_render", frame=1)
        b.keyframe_insert("hide_render", frame=min(ini + dura, f_fin) + 1)
        b.hide_render = False
        b.keyframe_insert("hide_render", frame=ini)


def organos(arm, an, fotos):
    """Intestino, esófago y gusano (o cápsula/larva) dentro del abdomen; siguen al hueso abdomen_2."""
    hueso = arm.data.bones["abdomen_2"]
    ancla = bpy.data.objects.new("Órganos", None)
    bpy.context.collection.objects.link(ancla)
    ancla.parent = arm
    ancla.parent_type = "BONE"
    ancla.parent_bone = "abdomen_2"
    ancla.matrix_parent_inverse = (hueso.matrix_local @ Matrix.Translation((0, hueso.length, 0))).inverted()
    m_int = C.material("Intestino", ESTILO["intestino"], rugosidad=0.5, emision=ESTILO["intestino"], fuerza_emision=0.6)
    m_eso = C.material("Esófago", ESTILO["intestino"], rugosidad=0.6, emision=ESTILO["intestino"], fuerza_emision=0.3, alfa=0.35)
    m_gus = C.material("Gusano dentro", ESTILO["gusano"], rugosidad=0.4, emision="#FFE7A8", fuerza_emision=2.2, sss=0.3)
    pts = lambda k: [p3(v) for v in an[k]]  # noqa: E731
    objs = [curva("Esófago", pts("esofago"), 0.012, m_eso), curva("Intestino", pts("intestino"), 0.026, m_int)]
    fase = fotos[0]["dentro"]["fase"]
    if fase == "enrollado":
        g = curva("Gusano enrollado", pts("gusano"), 0.02, m_gus, res=2)
        escribir(g.data, {("bevel_factor_end", 0): [max(f["dentro"]["fraccion"], 0.004) for f in fotos]}, "crece", "CURVE")
        objs.append(g)
    elif fase == "larva":
        g = curva("Larva atravesando", pts("larva"), 0.008, m_gus)
        escribir(g.data, {("bevel_factor_end", 0): [max(f["dentro"]["larva"], 0.01) for f in fotos]}, "atraviesa", "CURVE")
        objs.append(g)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03)
        cap = bpy.context.object
        cap.name = "Cápsula"
        bpy.ops.object.shade_smooth()
        C.asignar(cap, C.material("Cápsula", "#fff2c8", rugosidad=0.3, emision="#ffd27a", fuerza_emision=3.0))
        can = {("location", i): [p3(f["dentro"]["capsula"])[i] for f in fotos] for i in range(3)}
        escribir(cap, can, "cápsula")
        objs.append(cap)
    for o in objs:
        o.parent = ancla
        o.visible_shadow = False


# ---------------------------------------------------------------- actores
def material_gusano():
    return C.material("Gusano", ESTILO["gusano"], rugosidad=0.38, sss=0.35, radio_sss=(1.0, 0.7, 0.4), escala_sss=0.01, capa=0.2)


def actor_huevos(raiz):
    rnd = random.Random(17)
    ctrl, p, ang = [], Vector((-0.9, 0, -0.2)), 0.0
    for i in range(26):
        ang += (rnd.random() - 0.5) * 1.6
        p = Vector((p.x + math.cos(ang) * 0.16, 0.012 * math.sin(i * 1.3), p.z + math.sin(ang) * 0.16))
        if math.hypot(p.x, p.z) > 0.9:
            ang += math.pi * 0.7
        ctrl.append(p3(p))
    gel = C.material("Gel", (0.93, 0.98, 0.94), rugosidad=0.04, transmision=1.0)
    gel.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.33
    cord = curva("Cordón", ctrl, 0.06, gel, res=4, poly=False)
    cord.data.splines[0].order_u = 4
    cord.data.splines[0].use_endpoint_u = True
    cord.data.resolution_u = 12
    cord.location = (0, 0, 0.055)
    # huevos diminutos dentro del cordón, a lo largo de la curva evaluada
    dg = bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    ev = cord.evaluated_get(dg).to_mesh()
    vs = [cord.matrix_world @ v.co for v in ev.vertices]
    cord.evaluated_get(dg).to_mesh_clear()
    centro = [sum((vs[i] for i in range(k, min(k + 1, len(vs)))), Vector()) for k in range(0, len(vs))]
    del centro
    # el eje: los puntos de control interpolados (suficiente para repartir los huevos)
    eje = []
    for a, b in zip(ctrl[:-1], ctrl[1:]):
        for k in range(8):
            eje.append(a.lerp(b, k / 8) + Vector((0, 0, 0.055)))
    bm = bmesh.new()
    for _ in range(700):
        c = eje[rnd.randrange(len(eje))]
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized() * (math.sqrt(rnd.random()) * 0.042)
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0105 * (0.75 + rnd.random() * 0.5), matrix=Matrix.Translation(c + d))
    me = bpy.data.meshes.new("Huevos")
    bm.to_mesh(me)
    hv = bpy.data.objects.new("Huevos", me)
    bpy.context.collection.objects.link(hv)
    C.asignar(hv, C.material("Huevo", "#FBF6E8", rugosidad=0.3, sss=0.3, escala_sss=0.004, emision="#FFF8E6", fuerza_emision=0.35))
    for o in (cord, hv):
        o.parent = raiz


def actor_larva_quironomido(raiz):
    lv = LQ.larva("Quironómido", segmentos=12, largo=0.95, radio=0.045, color="#8E0A06", color_cabeza="#4A220E", sss=0.35)
    lv.location = (-0.95, 0, 0)
    col = C.ondular_curva(lv, 0.95 + 0.045 * 2, amplitud=0.03, onda=0.5, periodo=0.9, lateral=0.6, cada=2, puntos=30, margen=0.25)
    col.parent = raiz


def actor_larva_gordiano(raiz):
    ps = LQ.pasajero(brillo=0.8)
    # el pasajero mide 0,42 y la larva del guion 0,36 (con ganchos delante): se encoge y se adelanta la cabeza
    ps.scale = (0.8, 0.65, 0.65)
    ps.location = (-0.3, 0, 0)
    ps.parent = raiz


def actor_mosquito(raiz, fotos, i):
    ruta = os.path.join(MODELOS, "temp", "mosquito.glb")
    if not os.path.exists(ruta):
        return
    nuevos, _ = importar_glb(ruta)
    m = normalizar(nuevos, 0.45, 0.0, "Mosquito modelo")
    m.parent = raiz
    tintar([o for o in nuevos if o.type == "MESH"], "#ffffff", rugosidad_max=0.5)
    # alas que baten (el modelo trae las alas fundidas y se quitaron)
    ala = bpy.data.meshes.new("Ala")
    bm = bmesh.new()
    contorno = []
    for k in range(16):
        u = k / 15
        contorno.append((0.24 * u, 0.035 * math.sin(math.pi * u) ** 0.8 * (1.0 - 0.3 * u), 0))
    for k in range(15, -1, -1):
        u = k / 15
        contorno.append((0.24 * u, -0.015 * math.sin(math.pi * u), 0))
    vs = [bm.verts.new(c) for c in contorno[:-1]]
    bm.faces.new(vs)
    bm.to_mesh(ala)
    m_ala = C.material("Ala", (0.88, 0.94, 1.0), rugosidad=0.1, transmision=0.9, alfa=0.45)
    alas = []
    for lado in (-1, 1):
        o = bpy.data.objects.new("Ala", ala)
        bpy.context.collection.objects.link(o)
        if not ala.materials:
            ala.materials.append(m_ala)
        o.parent = raiz
        o.location = (0.02 * 1.1, 0, 0.04 * 1.1)
        o.scale = (-1.1, 1.1 * lado, 1.1)
        o.rotation_mode = "XYZ"
        alas.append((o, lado))
    for o, lado in alas:
        vals = {("rotation_euler", k): [] for k in range(3)}
        for f in fotos:
            tl = f["actores"][i]["tl"]
            a = math.sin(tl * 2 * math.pi * 9.3)
            vals[("rotation_euler", 0)].append(lado * (0.3 + a * 0.9))
            vals[("rotation_euler", 1)].append(0.0)
            vals[("rotation_euler", 2)].append(lado * 0.25)
        escribir(o, vals, f"aleteo {lado}")


def actor_trucha(raiz, fotos, i, dura):
    ruta = os.path.join(MODELOS, "temp", "trucha.glb")
    if not os.path.exists(ruta):
        return
    nuevos, acciones = importar_glb(ruta)
    m = normalizar(nuevos, 3.2, -math.pi / 2, "Trucha modelo")
    m.parent = raiz
    tintar([o for o in nuevos if o.type == "MESH"], "#ffffff", rugosidad_max=0.4)
    arm = next((o for o in nuevos if o.type == "ARMATURE"), None)
    if arm and acciones:
        nadar = next((a for n, a in acciones.items() if "Casual_Swim" in n), next(iter(acciones.values())))
        atacar = next((a for n, a in acciones.items() if "Surge_Swim" in n), nadar)
        por = []
        for f in fotos:
            tl = f["actores"][i]["tl"]
            a = atacar if dura is not None and tl > dura - 1.2 else nadar
            largo = (a.frame_range[1] - a.frame_range[0]) / C.FPS
            por.append((a.name, (max(tl, 0) % largo) if largo > 0 else 0))
        hornear_esqueleto(arm, {a.name: a for a in acciones.values()}, por)


def actor_gusano(raiz, fotos, i, a):
    """Gusano libre (GusanoLibre de Animales.tsx): sale por la punta del abdomen o nada, puntos por fotograma."""
    N = 120
    L = 6.2
    nadando = a["nadando"]
    pts_f = []
    for f in fotos:
        ac = f["actores"][i]
        t, vis = ac["tl"], (1.0 if nadando else ac["sale"])
        largo = max(vis, 0.02) * L
        pts = []
        for k in range(N + 1):
            s = k / N * largo
            if nadando:
                v = (-s, 0.16 * math.sin(s * 2.6 - t * 5.5), 0.22 * math.sin(s * 1.7 - t * 4.1))
            else:
                kk = s - largo
                giro = s * 1.9 + t * 1.6
                r = 0.12 + 0.05 * s
                v = (-0.12 * s + r * math.sin(giro), -0.42 * s + 0.08 * math.sin(kk * 3 + t * 4), r * math.cos(giro))
            pts.append(p3(v))
        pts_f.append(pts)
    g = curva("Gusano", pts_f[0], a["grosor"], material_gusano(), res=3)
    can = {}
    for k in range(N + 1):
        for j in range(3):
            can[(f"splines[0].points[{k}].co", j)] = [pts_f[n][k][j] for n in range(len(fotos))]
    escribir(g.data, can, "gusano", "CURVE")
    g.parent = raiz


def actores(beat, fotos):
    for i, a in enumerate(beat["actores"]):
        raiz = bpy.data.objects.new(f"Actor {i} {a['tipo']}", None)
        bpy.context.collection.objects.link(raiz)
        tipo = a["tipo"]
        if tipo == "huevos":
            actor_huevos(raiz)
        elif tipo == "larva_quironomido":
            actor_larva_quironomido(raiz)
        elif tipo == "larva_gordiano":
            actor_larva_gordiano(raiz)
        elif tipo == "mosquito":
            actor_mosquito(raiz, fotos, i)
        elif tipo == "trucha":
            actor_trucha(raiz, fotos, i, a["dura"])
        elif tipo == "gusano":
            actor_gusano(raiz, fotos, i, a)
        if a["luz"]:
            d = bpy.data.lights.new(f"Luz actor {i}", "POINT")
            d.energy = 12 * a["luz"]
            d.color = C.hex_a_lineal("#e8f4ff")
            d.shadow_soft_size = 0.3
            lz = bpy.data.objects.new(f"Luz actor {i}", d)
            bpy.context.collection.objects.link(lz)
            lz.parent = raiz
            lz.location = p3((0.3, 0.8, 0.9))
            lz.visible_camera = lz.visible_glossy = lz.visible_transmission = False
        animar_objeto(raiz, [m3(f["actores"][i]["m"]) for f in fotos], [f["actores"][i]["visible"] for f in fotos])


# ---------------------------------------------------------------- cámara
def camara_plano(fotos, apertura=0.12):
    cd = bpy.data.cameras.new("Cámara")
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 24
    cd.clip_start, cd.clip_end = 0.01, 400
    cam = bpy.data.objects.new("Cámara", cd)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    mats, lentes, focos = [], [], []
    for f in fotos:
        c = f["cam"]
        pos, mira = p3(c["pos"]), p3(c["mira"])
        q = (mira - pos).to_track_quat("-Z", "Y")
        mats.append(Matrix.LocRotScale(pos, q, None))
        lentes.append(12 / math.tan(math.radians(c["fov"]) / 2))
        focos.append((mira - pos).length)
    animar_objeto(cam, mats)
    cd.dof.use_dof = True
    # apertura fija en unidades de escena (≈ macro): f = lente / diámetro
    cd.dof.aperture_fstop = (sum(lentes) / len(lentes)) / 1000 / apertura
    escribir(cd, {("lens", 0): lentes, ("dof.focus_distance", 0): focos}, "óptica", "CAMERA")
    cd.angle = cd.angle  # fuerza el cálculo
    return cam


# ---------------------------------------------------------------- principal
def main():
    args = C.argumentos("video")
    id_beat = op("beat", None)
    if not id_beat:
        raise SystemExit("Falta --beat eNN")
    # --escena out/escena_short.json para los planos del Short (vertical)
    datos = json.load(open(os.path.join(RAIZ, op("escena", os.path.join("out", "escena.json"))), encoding="utf-8"))
    beat = next(t for t in datos["tramos"] if t["id"] == id_beat)
    fotos = beat["fotogramas"]
    args["salida"] = op("salida", os.path.join(RAIZ, "out", "blender", "video", id_beat))
    args["post"] = "grano"
    s = C.escena_nueva(len(fotos) / C.FPS, semilla=5)
    s.frame_end = len(fotos)
    C.configurar_render(s, args)
    s.cycles.volume_step_rate = 4.0
    s.cycles.volume_bounces = 0
    cam = camara_plano(fotos)
    esc = beat["escenario"]
    if esc == "orilla":
        escenario_orilla(beat["luz"])
    elif esc == "fondo_rio":
        escenario_fondo_rio()
    elif esc == "bajo_superficie":
        escenario_bajo_superficie()
    else:
        s.frame_set(1)
        escenario_estudio(cam)
    if any(f["mantis"]["visible"] for f in fotos):
        mantis(beat, datos, fotos)
    actores(beat, fotos)
    C.render(args, id_beat)
    if not args["solo"]:
        dest = os.path.join(RAIZ, "public", "blender")
        os.makedirs(dest, exist_ok=True)
        shutil.copy(os.path.join(args["salida"], f"{id_beat}.mp4"), os.path.join(dest, f"{id_beat}.mp4"))
        print(f"[plano] copiado a public/blender/{id_beat}.mp4")


main()
