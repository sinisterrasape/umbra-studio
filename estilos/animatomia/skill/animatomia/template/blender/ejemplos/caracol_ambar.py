"""
Caracol ámbar (Succinea putris) fiel a la referencia, a partir del caracol rigado (caracol_anim.glb, «Snail» de misfit410).

Cambia la concha redonda de caracol de jardín por una concha de Succinea hecha por código: espiral logarítmica que
se expande muy deprisa (última vuelta enorme, ovalada y alargada, espira pequeña hacia atrás), fina, brillante y
translúcida, con bandas de crecimiento. La concha sigue a los mismos huesos que la original (mismos pesos), así que
los clips (reposo, andar, comer, retraer_tentaculo) siguen valiendo.

Uso (desde la carpeta del vídeo):
  blender -b --factory-startup --python blender/caracol_ambar.py -- public/modelos/caracol_anim.glb public/modelos/caracol_ambar_anim.glb
Opcional: --vista out/caracol_ambar.png  (render de comprobación de perfil 3/4)
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
ENTRADA, SALIDA = args[0], args[1]
VISTA = args[args.index("--vista") + 1] if "--vista" in args else None

# forma (medida a ojo sobre los fotogramas de la referencia, 0:26 y 0:32)
VUELTAS = 3.1          # vueltas de la espiral
EXPANSION = 3.3        # cuánto crece cada vuelta (Succinea: muchísimo → última vuelta enorme)
TRASLACION = 1.7      # cuánto avanza la espiral a lo largo de su eje (alarga la concha)
APERTURA = (1.0, 1.55) # semiejes de la boca (radial, axial): boca ovalada y alta
LARGO = 1.4           # largo final de la concha (unidades del modelo; el caracol mide 2,3)
CENTRO = Vector((-0.32, 0.0, -0.02))  # dónde queda la concha sobre el cuerpo
GIRO_EJE = math.radians(-72)          # el eje de la espira apunta hacia atrás y arriba

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=ENTRADA)
animal = bpy.data.objects["animal"]
arm = bpy.data.objects["esqueleto"]
me = animal.data

# 1) pesos medios de la concha original (para que la nueva siga a los mismos huesos)
i_shell = next(i for i, m in enumerate(me.materials) if "shell" in m.name.lower())
vs_shell = {v for p in me.polygons if p.material_index == i_shell for v in p.vertices}
pesos = {}
for i in vs_shell:
    for g in me.vertices[i].groups:
        nombre = animal.vertex_groups[g.group].name
        pesos[nombre] = pesos.get(nombre, 0) + g.weight
total = sum(pesos.values()) or 1
pesos = {k: v / total for k, v in pesos.items() if v / total > 0.02}
print("pesos concha", {k: round(v, 2) for k, v in pesos.items()})

# 2) quitar la concha original
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == i_shell], context="FACES")
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
bm.to_mesh(me)
bm.free()

# 3) concha de Succinea por código: helicoespiral logarítmica
b = math.log(EXPANSION) / (2 * math.pi)
tmax = VUELTAS * 2 * math.pi
NT, NP = 170, 36
A, B = APERTURA
verts, uvs = [], []
for i in range(NT + 1):
    t = tmax * i / NT
    s = math.exp(b * (t - tmax))  # escala: 1 en la boca
    c = Vector((math.cos(t), math.sin(t), 0))
    for j in range(NP):
        f = 2 * math.pi * j / NP
        # el óvalo de la boca toca el eje (ombligo cerrado) y avanza a lo largo de él
        r = s * A * (1 + math.cos(f)) * 0.97
        z = -s * TRASLACION * B * 1.0 + s * B * math.sin(f)
        verts.append(c * r + Vector((0, 0, z)))
        uvs.append((i / NT, j / NP))
caras = []
for i in range(NT):
    for j in range(NP):
        a = i * NP + j
        bb = i * NP + (j + 1) % NP
        caras.append((a, bb, bb + NP, a + NP))
cm = bpy.data.meshes.new("ConchaAmbar")
cm.from_pydata([tuple(v) for v in verts], [], caras)
cm.update()
uv = cm.uv_layers.new(name="UVMap")
for p in cm.polygons:
    for li in p.loop_indices:
        uv.data[li].uv = uvs[cm.loops[li].vertex_index]
for p in cm.polygons:
    p.use_smooth = True
concha = bpy.data.objects.new("ConchaAmbar", cm)
bpy.context.collection.objects.link(concha)

# encajar: largo LARGO, eje hacia atrás y arriba, boca abajo sobre el cuerpo
bpy.context.view_layer.update()
co = [v.co for v in cm.vertices]
mn = Vector([min(c[k] for c in co) for k in range(3)])
mx = Vector([max(c[k] for c in co) for k in range(3)])
largo_local = max(mx - mn)
centro_local = (mn + mx) / 2
m = (
    Matrix.Translation(CENTRO)
    @ Matrix.Rotation(GIRO_EJE, 4, "Y")
    @ Matrix.Rotation(math.radians(90), 4, "Z")
    @ Matrix.Scale(LARGO / largo_local, 4)
    @ Matrix.Translation(-centro_local)
)
cm.transform(m)
sol = concha.modifiers.new("Grosor", "SOLIDIFY")
sol.thickness = 0.012
sol.offset = -1
sub = concha.modifiers.new("Suave", "SUBSURF")
sub.levels = sub.render_levels = 1

# material: ámbar oliva brillante y translúcido con bandas de crecimiento (siguen la espiral: coordenada U)
mat = bpy.data.materials.new("ConchaAmbar")
mat.use_nodes = True
nt = mat.node_tree
p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
uvn = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
nt.links.new(uvn.outputs["UV"], sep.inputs[0])
onda = nt.nodes.new("ShaderNodeTexWave")
onda.wave_type = "BANDS"
onda.bands_direction = "X"
onda.inputs["Scale"].default_value = 30
onda.inputs["Distortion"].default_value = 2.2
onda.inputs["Detail"].default_value = 3
nt.links.new(uvn.outputs["UV"], onda.inputs["Vector"])
rampa = nt.nodes.new("ShaderNodeValToRGB")
rampa.color_ramp.elements[0].color = (0.16, 0.085, 0.022, 1)   # banda oscura
rampa.color_ramp.elements[1].color = (0.30, 0.17, 0.05, 1)   # ámbar
rampa.color_ramp.elements[0].position = 0.25
rampa.color_ramp.elements[1].position = 0.75
nt.links.new(onda.outputs["Fac"], rampa.inputs["Fac"])
nt.links.new(rampa.outputs["Color"], p.inputs["Base Color"])
p.inputs["Roughness"].default_value = 0.18
p.inputs["Coat Weight"].default_value = 1.0
p.inputs["Coat Roughness"].default_value = 0.05
p.inputs["Transmission Weight"].default_value = 0.35
p.inputs["Subsurface Weight"].default_value = 0.3
p.inputs["Subsurface Radius"].default_value = (1.0, 0.6, 0.25)
p.inputs["Subsurface Scale"].default_value = 0.05
bump = nt.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.15
nt.links.new(onda.outputs["Fac"], bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])
concha.data.materials.append(mat)

# pesos y unión con el cuerpo
for nombre, w in pesos.items():
    g = concha.vertex_groups.new(name=nombre)
    g.add(list(range(len(cm.vertices))), w, "REPLACE")
bpy.context.view_layer.objects.active = concha
for o in bpy.context.selected_objects:
    o.select_set(False)
concha.select_set(True)
for mod in list(concha.modifiers):
    bpy.ops.object.modifier_apply(modifier=mod.name)
animal.select_set(True)
bpy.context.view_layer.objects.active = animal
bpy.ops.object.join()
print("caracol ámbar:", len(animal.data.vertices), "vértices")

if VISTA:
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    w = bpy.data.worlds.new("M")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.02, 0.07, 0.09, 1)
    sc.world = w
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    sc.collection.objects.link(cam)
    cam.location = (0.9, -3.6, 0.7)
    cam.rotation_euler = (math.radians(83), 0, math.radians(14))
    cam.data.lens = 50
    sc.camera = cam
    for nombre, loc, e in (("Clave", (-1.5, -2, 3), 600), ("Contra", (1, 3, 2), 500), ("Relleno", (3, -3, 0.5), 150)):
        l = bpy.data.objects.new(nombre, bpy.data.lights.new(nombre, "AREA"))
        l.data.energy, l.data.size = e, 2
        l.location = loc
        l.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(l)
    sc.render.filepath = __import__("os").path.abspath(VISTA)
    bpy.ops.render.render(write_still=True)

bpy.ops.export_scene.gltf(filepath=SALIDA, export_format="GLB", export_animation_mode="ACTIONS", export_apply=False)
print("OK", SALIDA)
