"""
Piezas comunes de los planos de Animatomía renderizados con Blender (bpy).

Cada plano es un script que se lanza así:
  blender -b --factory-startup --python blender/planos/<plano>.py -- --motor cycles --res 960x540 --muestras 64
Opciones: --motor eevee|cycles · --res ANCHOxALTO · --muestras N · --salida DIR · --desde F --hasta F (rango de prueba)
          --solo-fotogramas 10,60,120 (renderiza solo esos y no monta vídeo)

Aquí vive lo que se repite en cualquier vídeo del estilo: estudio azul petróleo con viñeta, polvo en suspensión,
luz principal cálida + contorno frío, cámara con keyframes suavizados y foco real, motion blur, AgX, cuerpos
segmentados (larvas, gusanos) y la salida PNG → mp4 con grano y viñeta (ffmpeg).
"""
import math
import os
import random
import shutil
import subprocess
import sys
import time

import bpy
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
TEMP = os.path.normpath(os.path.join(AQUI, "..", "temp"))  # descargas (Poly Haven, Natural Earth): fuera de git
FPS = 30


# ---------------------------------------------------------------- argumentos y escena
def argumentos(defecto_salida):
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def op(nombre, defecto):
        return a[a.index(f"--{nombre}") + 1] if f"--{nombre}" in a else defecto

    ancho, alto = (int(x) for x in op("res", "960x540").lower().split("x"))
    solo = op("solo-fotogramas", "")
    return {
        "motor": op("motor", "cycles"),
        "ancho": ancho,
        "alto": alto,
        "muestras": int(op("muestras", "64")),
        "salida": op("salida", os.path.join(AQUI, "..", "..", "out", "blender", defecto_salida)),
        "desde": op("desde", None),
        "hasta": op("hasta", None),
        "solo": [int(x) for x in solo.split(",") if x] if solo else [],
    }


def escena_nueva(segundos, semilla=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(semilla)
    s = bpy.context.scene
    s.render.fps = FPS
    s.frame_start = 1
    s.frame_end = int(round(segundos * FPS))
    return s


def configurar_render(s, args, motion_blur=True):
    r = s.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = args["ancho"], args["alto"], 100
    r.film_transparent = False
    r.use_motion_blur = motion_blur
    r.motion_blur_shutter = 0.5
    if args["motor"] == "eevee":
        r.engine = "BLENDER_EEVEE"
        e = s.eevee
        e.taa_render_samples = args["muestras"]
        for prop, val in (("use_raytracing", True), ("use_shadows", True), ("volumetric_tile_size", "4"),
                          ("use_volumetric_shadows", True)):
            if hasattr(e, prop):
                setattr(e, prop, val)
    else:
        r.engine = "CYCLES"
        c = s.cycles
        pref = bpy.context.preferences.addons["cycles"].preferences
        for tipo in ("OPTIX", "CUDA", "NONE"):
            try:
                pref.compute_device_type = tipo
                break
            except TypeError:
                continue
        pref.get_devices()
        gpu = False
        for d in pref.devices:
            d.use = d.type == pref.compute_device_type
            gpu = gpu or d.use
        c.device = "GPU" if gpu else "CPU"
        usados = [d.name for d in pref.devices if d.use]
        print(f"[animatomia] Cycles: {c.device} · {pref.compute_device_type} · {', '.join(usados) or 'sin GPU'}"
              + ("" if gpu else " ⚠ renderiza la CPU (más lento): revisa el driver de NVIDIA"), flush=True)
        c.samples = args["muestras"]
        c.use_adaptive_sampling = True
        c.use_denoising = True
        try:
            c.denoiser = "OPTIX" if pref.compute_device_type == "OPTIX" else "OPENIMAGEDENOISE"
        except TypeError:
            pass
        c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 2, 3
        c.transmission_bounces, c.volume_bounces, c.transparent_max_bounces = 6, 0, 8
        c.caustics_reflective = c.caustics_refractive = False
        c.blur_glossy = 1.0
    v = s.view_settings
    v.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            v.look = look
            break
        except TypeError:
            continue
    v.exposure = 0.0


# ---------------------------------------------------------------- keyframes con easing
def clave(obj, ruta, fotograma, valor=None, interp="BEZIER", indice=-1):
    """Inserta un keyframe. BEZIER = acelera y frena suave (easing); LINEAR = velocidad constante."""
    pref = bpy.context.preferences.edit
    pref.keyframe_new_interpolation_type = interp
    pref.keyframe_new_handle_type = "AUTO_CLAMPED"
    if valor is not None:
        if indice >= 0:
            getattr(obj, ruta)[indice] = valor
        else:
            setattr(obj, ruta, valor)
    obj.keyframe_insert(data_path=ruta, frame=fotograma, index=indice)


def suavizar(t):
    """easeInOutCubic para valores calculados a mano (0..1)."""
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


# ---------------------------------------------------------------- materiales
def hex_a_lineal(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(nombre, color, rugosidad=0.5, metal=0.0, sss=0.0, radio_sss=(1.0, 0.3, 0.15), escala_sss=0.05,
             capa=0.0, transmision=0.0, emision=None, fuerza_emision=0.0, alfa=1.0):
    m = bpy.data.materials.new(nombre)
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    if isinstance(color, str):
        color = hex_a_lineal(color)
    p.inputs["Base Color"].default_value = (*color[:3], 1)
    p.inputs["Roughness"].default_value = rugosidad
    p.inputs["Metallic"].default_value = metal
    p.inputs["Subsurface Weight"].default_value = sss
    p.inputs["Subsurface Radius"].default_value = radio_sss
    p.inputs["Subsurface Scale"].default_value = escala_sss
    p.inputs["Coat Weight"].default_value = capa
    p.inputs["Coat Roughness"].default_value = 0.08
    p.inputs["Transmission Weight"].default_value = transmision
    p.inputs["Alpha"].default_value = alfa
    if emision is not None:
        if isinstance(emision, str):
            emision = hex_a_lineal(emision)
        p.inputs["Emission Color"].default_value = (*emision[:3], 1)
        p.inputs["Emission Strength"].default_value = fuerza_emision
    m.diffuse_color = (*color[:3], 1)
    return m


def material_emision(nombre, color, fuerza=1.0):
    m = bpy.data.materials.new(nombre)
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*(hex_a_lineal(color) if isinstance(color, str) else color)[:3], 1)
    em.inputs["Strength"].default_value = fuerza
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def material_pbr_imagenes(nombre, carpeta, prefijo, escala=1.0, tono=None, caja=False):
    """Material con texturas Poly Haven (diff / nor_gl / rough). caja=True: proyección triplanar en coordenadas
    de objeto (para mallas sin UV útiles, como las piedras hechas por código)."""
    m = bpy.data.materials.new(nombre)
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (escala, escala, escala)
    nt.links.new(tc.outputs["Object" if caja else "UV"], mp.inputs["Vector"])

    def img(sufijo, no_color):
        ruta = os.path.join(carpeta, f"{prefijo}_{sufijo}_1k.jpg")
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(ruta, check_existing=True)
        if no_color:
            t.image.colorspace_settings.name = "Non-Color"
        if caja:
            t.projection = "BOX"
            t.projection_blend = 0.35
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    dif = img("diff", False)
    if tono:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1.0
        nt.links.new(dif.outputs["Color"], mix.inputs[6])
        mix.inputs[7].default_value = (*tono, 1)
        nt.links.new(mix.outputs[2], p.inputs["Base Color"])
    else:
        nt.links.new(dif.outputs["Color"], p.inputs["Base Color"])
    rug = img("rough", True)
    nt.links.new(rug.outputs["Color"], p.inputs["Roughness"])
    nor = img("nor_gl", True)
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(nor.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], p.inputs["Normal"])
    return m


def asignar(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


# ---------------------------------------------------------------- estudio, polvo y luces
def estudio(camara, centro="#1B4A5A", borde="#000C14", distancia=40.0, fuerza=1.6, mundo=0.15):
    """Fondo de estudio: plano emisivo pegado a la cámara con degradado radial (centro claro → bordes oscuros)."""
    s = bpy.context.scene
    w = bpy.data.worlds.new("Mundo")
    s.world = w
    if hasattr(w, "use_nodes"):
        w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*hex_a_lineal(borde), 1)
    bg.inputs["Strength"].default_value = mundo

    bpy.ops.mesh.primitive_plane_add(size=1)
    fondo = bpy.context.object
    fondo.name = "Fondo estudio"
    ang = camara.data.angle
    lado = 2.6 * distancia * math.tan(ang / 2)
    fondo.scale = (lado, lado, 1)
    fondo.parent = camara
    fondo.location = (0, 0, -distancia)
    m = bpy.data.materials.new("Fondo degradado")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    gr = nt.nodes.new("ShaderNodeTexGradient")
    gr.gradient_type = "SPHERICAL"
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.6, 2.4, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
    rampa = nt.nodes.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].color = (*hex_a_lineal(borde), 1)
    rampa.color_ramp.elements[1].color = (*hex_a_lineal(centro), 1)
    rampa.color_ramp.interpolation = "EASE"
    nt.links.new(gr.outputs["Fac"], rampa.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = fuerza
    nt.links.new(rampa.outputs["Color"], em.inputs["Color"])
    # que no ilumine ni salga en reflejos: solo lo ve la cámara
    lp = nt.nodes.new("ShaderNodeLightPath")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(mx.outputs[0], out.inputs[0])
    asignar(fondo, m)
    fondo.visible_shadow = False
    return fondo


def polvo(centro, tam, cantidad=60, radio=0.03, fuerza=0.35, color=(0.45, 0.75, 0.8), deriva=(0.15, 0.0, 0.08)):
    """Motas en suspensión (se desenfocan con el DOF). Una sola malla que deriva despacio."""
    import bmesh
    bm = bmesh.new()
    for _ in range(cantidad):
        p = Vector(centro) + Vector([random.uniform(-t / 2, t / 2) for t in tam])
        r = radio * random.uniform(0.5, 1.6)
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(p))
    me = bpy.data.meshes.new("Polvo")
    bm.to_mesh(me)
    ob = bpy.data.objects.new("Polvo", me)
    bpy.context.collection.objects.link(ob)
    asignar(ob, material_emision("Polvo", color, fuerza))
    ob.visible_shadow = False
    s = bpy.context.scene
    clave(ob, "location", s.frame_start, Vector((0, 0, 0)), "LINEAR")
    clave(ob, "location", s.frame_end, Vector(deriva) * (s.frame_end / FPS), "LINEAR")
    return ob


def luz_area(nombre, pos, mirar, color, energia, tam=2.0):
    d = bpy.data.lights.new(nombre, "AREA")
    d.energy = energia
    d.color = color
    d.shape = "DISK"  # reflejos redondos y suaves, no rectángulos
    d.size = tam
    ob = bpy.data.objects.new(nombre, d)
    bpy.context.collection.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(mirar) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    return ob


def luces_estudio(centro=(0, 0, 0), escala=1.0, clave_e=900, contorno_e=700, relleno_e=120):
    """Principal cálida arriba-izquierda, contorno azul frío desde atrás y un relleno muy suave."""
    c = Vector(centro)
    k = luz_area("Principal", c + Vector((-3.5, -3.0, 4.5)) * escala, c, (1.0, 0.86, 0.7), clave_e * escala ** 2, 3 * escala)
    r = luz_area("Contorno", c + Vector((2.5, 4.5, 2.5)) * escala, c, (0.45, 0.7, 1.0), contorno_e * escala ** 2, 2 * escala)
    f = luz_area("Relleno", c + Vector((4.0, -3.5, 0.8)) * escala, c, (0.6, 0.75, 0.9), relleno_e * escala ** 2, 4 * escala)
    return k, r, f


# ---------------------------------------------------------------- cámara
def camara(lente=50, fstop=2.8, sensor=36):
    cd = bpy.data.cameras.new("Cámara")
    cd.lens = lente
    cd.sensor_width = sensor
    cd.clip_start, cd.clip_end = 0.01, 500
    cam = bpy.data.objects.new("Cámara", cd)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    obj = bpy.data.objects.new("Mira", None)
    bpy.context.collection.objects.link(obj)
    t = cam.constraints.new("TRACK_TO")
    t.target = obj
    t.track_axis, t.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    foco = bpy.data.objects.new("Foco", None)
    bpy.context.collection.objects.link(foco)
    cd.dof.focus_object = foco
    return cam, obj, foco


def mover_camara(cam, mira, foco, claves):
    """claves: lista de (fotograma, pos_cámara, punto_mirado, punto_enfocado|None, interp). Easing bezier por defecto."""
    for c in claves:
        f, pos, mir = c[0], c[1], c[2]
        enf = c[3] if len(c) > 3 and c[3] is not None else mir
        interp = c[4] if len(c) > 4 else "BEZIER"
        clave(cam, "location", f, Vector(pos), interp)
        clave(mira, "location", f, Vector(mir), interp)
        clave(foco, "location", f, Vector(enf), interp)


def temblor_suave(cam, amplitud=0.004, frecuencia=0.35):
    """Respiración de cámara (no cámara al hombro): ruido muy lento en rotación."""
    cam.rotation_mode = "XYZ"
    for eje in range(3):
        fc = cam.driver_add("delta_rotation_euler", eje)
        fc.driver.expression = f"{amplitud}*sin(frame*{frecuencia * 2 * math.pi / FPS:.5f}+{eje * 1.7})"


# ---------------------------------------------------------------- cuerpos segmentados (larvas, gusanos, orugas…)
def cuerpo_segmentado(nombre, segmentos=12, largo=3.0, radio=0.13, surco=0.16, punta_cola=0.55, punta_cabeza=0.8,
                      anillos_por_segmento=8, lados=20, achatar=1.0, variacion=0.0, pliegues=0.0, semilla=5):
    """Malla de cuerpo a lo largo de +X (cola en 0, cabeza en `largo`) con segmentos en barril separados por surcos."""
    import bmesh
    rnd = random.Random(semilla)
    tam_seg = [1.0 + rnd.uniform(-variacion, variacion) for _ in range(segmentos)]
    bm = bmesh.new()
    n = segmentos * anillos_por_segmento
    anillos = []
    for i in range(n + 1):
        u = i / n
        x = u * largo
        fs = (u * segmentos) % 1.0
        barril = 1.0 - surco * (1.0 - math.sin(math.pi * fs) ** 0.5)
        barril *= tam_seg[min(segmentos - 1, int(u * segmentos))]
        barril *= 1.0 - pliegues * math.sin(math.pi * fs * 4) ** 8  # arrugas finas dentro de cada segmento
        # afinar extremos
        ext = min(1.0, (u / 0.08)) ** 0.5 * punta_cola + (1 - punta_cola) if u < 0.08 else 1.0
        if u > 0.92:
            ext = (1 - punta_cabeza) + punta_cabeza * min(1.0, ((1 - u) / 0.08)) ** 0.35
        r = radio * barril * max(ext, 0.15)
        anillo = [bm.verts.new((x, r * math.cos(2 * math.pi * k / lados), r * achatar * math.sin(2 * math.pi * k / lados)))
                  for k in range(lados)]
        anillos.append(anillo)
    for i in range(n):
        a, b = anillos[i], anillos[i + 1]
        for k in range(lados):
            bm.faces.new((a[k], a[(k + 1) % lados], b[(k + 1) % lados], b[k]))
    bm.faces.new(list(reversed(anillos[0])))
    bm.faces.new(anillos[-1])
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(ob)
    return ob


def cono(nombre, base, punta, r0, r1=0.0, lados=8):
    """Cono/cilindro fino de `base` a `punta` (cerdas, ganchos, pseudopatas)."""
    base, punta = Vector(base), Vector(punta)
    d = punta - base
    bpy.ops.mesh.primitive_cone_add(vertices=lados, radius1=r0, radius2=r1, depth=d.length, location=(base + punta) / 2)
    ob = bpy.context.object
    ob.name = nombre
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return ob


def unir(objs, nombre):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.join()
    objs[0].name = nombre
    return objs[0]


def suavizar_malla(ob, niveles=1):
    m = ob.modifiers.new("Subdiv", "SUBSURF")
    m.levels = m.render_levels = niveles
    return m


# ---------------------------------------------------------------- recursos descargados
def cargar_gltf(ruta):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=ruta)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    return [o for o in nuevos if o.type == "MESH"]


def altura_en(x, y, objetos, desde=50.0):
    """Altura de la superficie de `objetos` en (x, y) lanzando un rayo desde arriba."""
    dg = bpy.context.evaluated_depsgraph_get()
    mejor = None
    for ob in objetos:
        inv = ob.matrix_world.inverted()
        o = inv @ Vector((x, y, desde))
        d = (inv.to_3x3() @ Vector((0, 0, -1))).normalized()
        ok, loc, *_ = ob.evaluated_get(dg).ray_cast(o, d)
        if ok:
            z = (ob.matrix_world @ loc).z
            mejor = z if mejor is None else max(mejor, z)
    return mejor


# ---------------------------------------------------------------- render y montaje
def render(args, nombre):
    s = bpy.context.scene
    carpeta = os.path.normpath(os.path.join(args["salida"], "png"))
    os.makedirs(carpeta, exist_ok=True)
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_depth = "8"
    t0 = time.time()
    if args["solo"]:
        for f in args["solo"]:
            s.frame_set(f)
            s.render.filepath = os.path.join(carpeta, f"{nombre}_{f:04d}.png")
            bpy.ops.render.render(write_still=True)
        dt = time.time() - t0
        print(f"[plano] {nombre}: {len(args['solo'])} fotogramas en {dt:.1f} s ({dt / len(args['solo']):.2f} s/fotograma)")
        return
    if args["desde"]:
        s.frame_start = int(args["desde"])
    if args["hasta"]:
        s.frame_end = int(args["hasta"])
    s.render.filepath = os.path.join(carpeta, f"{nombre}_")
    bpy.ops.render.render(animation=True)
    n = s.frame_end - s.frame_start + 1
    dt = time.time() - t0
    print(f"[plano] {nombre}: {n} fotogramas en {dt:.1f} s ({dt / n:.2f} s/fotograma)")
    ffmpeg = shutil.which("ffmpeg") or "ffmpeg"
    mp4 = os.path.normpath(os.path.join(args["salida"], f"{nombre}.mp4"))
    # viñeta + grano leve, como el canal
    # viñeta + grano leve, como el canal (en los planos del vídeo la viñeta la pone Remotion: post="grano")
    filtro = "noise=alls=4:allf=t,format=yuv420p" if args.get("post") == "grano" else "vignette=angle=PI/5,noise=alls=5:allf=t,format=yuv420p"
    subprocess.run([ffmpeg, "-v", "error", "-y", "-framerate", str(FPS), "-start_number", str(s.frame_start),
                    "-i", os.path.join(carpeta, f"{nombre}_%04d.png"),
                    "-vf", filtro,
                    "-c:v", "libx264", "-crf", "18", "-preset", "medium", mp4], check=True)
    print(f"[plano] vídeo: {mp4}")


# ---------------------------------------------------------------- ondulación en S (onda viajera)
def ondular_curva(ob, largo, amplitud=0.06, onda=1.2, periodo=1.0, lateral=0.25, cada=2, puntos=40, margen=0.6):
    """Dobla `ob` (a lo largo de +X, cola en 0) sobre una curva cuyos puntos se animan con una onda que viaja
    de la cabeza a la cola: así el cuerpo hace una S clara que parece empujarlo hacia delante.
    Devuelve la curva (mueve/rota la curva para mover al animal)."""
    s = bpy.context.scene
    cu = bpy.data.curves.new(f"{ob.name} columna", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(puntos - 1)
    xs = [-margen + i / (puntos - 1) * (largo + 2 * margen) for i in range(puntos)]
    for p, x in zip(sp.points, xs):
        p.co = (x, 0, 0, 1)
    curva = bpy.data.objects.new(f"{ob.name} columna", cu)
    bpy.context.collection.objects.link(curva)
    curva.location = ob.location.copy()
    curva.rotation_euler = ob.rotation_euler.copy()
    ob.location = (0, 0, 0)
    ob.rotation_euler = (0, 0, 0)
    ob.parent = curva
    m = ob.modifiers.new("Columna", "CURVE")
    m.object = curva
    m.deform_axis = "POS_X"
    pref = bpy.context.preferences.edit
    pref.keyframe_new_interpolation_type = "BEZIER"
    for f in range(s.frame_start, s.frame_end + 2, cada):
        t = (f - 1) / FPS
        for p, x in zip(sp.points, xs):
            # envolvente: la cabeza se mueve menos que el cuerpo y la cola
            env = 0.35 + 0.65 * min(1.0, max(0.0, (largo - x) / (largo * 0.5)))
            fase = 2 * math.pi * (x / onda + t / periodo)
            p.co = (x, lateral * amplitud * env * math.cos(fase), amplitud * env * math.sin(fase), 1)
            p.keyframe_insert("co", frame=f)
    return curva


def color_por_segmento(ob, segmentos, largo, variacion=0.18, nombre="tono", semilla=3):
    """Atributo de color por vértice: tono distinto en cada segmento y más oscuro en los surcos."""
    rnd = random.Random(semilla)
    tonos = [1.0 + rnd.uniform(-variacion, variacion) for _ in range(segmentos)]
    me = ob.data
    at = me.color_attributes.new(nombre, "FLOAT_COLOR", "POINT")
    for i, v in enumerate(me.vertices):
        x = v.co.x
        u = max(0.0, min(0.9999, x / largo))
        k = int(u * segmentos)
        fs = (u * segmentos) % 1.0
        surco = 0.6 + 0.4 * math.sin(math.pi * fs) ** 0.35
        t = tonos[k] * surco
        at.data[i].color = (t, t, t, 1)
    return at


def multiplicar_por_atributo(mat, nombre="tono"):
    nt = mat.node_tree
    p = nt.nodes["Principled BSDF"]
    base = p.inputs["Base Color"].default_value[:]
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = nombre
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    mx.inputs[0].default_value = 1.0
    mx.inputs[6].default_value = base
    nt.links.new(at.outputs["Color"], mx.inputs[7])
    nt.links.new(mx.outputs[2], p.inputs["Base Color"])


def ajustar_materiales(objetos, oscurecer=0.6, rugosidad=None):
    """Oscurece (y moja) los materiales importados: multiplica el color base y baja la rugosidad."""
    hechos = set()
    for o in objetos:
        for slot in o.material_slots:
            m = slot.material
            if not m or m.name in hechos or not m.node_tree:
                continue
            hechos.add(m.name)
            nt = m.node_tree
            p = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if not p:
                continue
            ent = p.inputs["Base Color"]
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            mx.blend_type = "MULTIPLY"
            mx.inputs[0].default_value = 1.0
            mx.inputs[7].default_value = (oscurecer, oscurecer, oscurecer, 1)
            if ent.is_linked:
                nt.links.new(ent.links[0].from_socket, mx.inputs[6])
            else:
                mx.inputs[6].default_value = ent.default_value[:]
            nt.links.new(mx.outputs[2], ent)
            if rugosidad is not None:
                r = p.inputs["Roughness"]
                if r.is_linked:
                    mr = nt.nodes.new("ShaderNodeMath")
                    mr.operation = "MULTIPLY"
                    nt.links.new(r.links[0].from_socket, mr.inputs[0])
                    mr.inputs[1].default_value = rugosidad
                    nt.links.new(mr.outputs[0], r)
                else:
                    r.default_value = rugosidad
