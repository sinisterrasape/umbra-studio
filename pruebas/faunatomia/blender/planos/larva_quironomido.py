"""
Plano «larva en el fondo del río»: larva segmentada (por código) que avanza ondulando por el lecho de un río,
con rocas y grava texturizadas (Poly Haven), agua con niebla y rayos de luz, y un segundo organismo esperando
sobre una roca. Travelling lateral bajo con foco en la cabeza de la larva.

  blender -b --factory-startup --python blender/planos/larva_quironomido.py -- --motor cycles --res 960x540 --muestras 64
Parámetros del plano: --segmentos 12 --color #B3120C --color-cabeza #5A2A12 --sin-pasajero
Necesita en blender/temp/: boulder_01/, rock_moss_set_01/ (modelos) y river_small_rocks/ (textura) de Poly Haven (CC0).
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun as C  # noqa: E402


def op(nombre, defecto):
    a = sys.argv
    return a[a.index(f"--{nombre}") + 1] if f"--{nombre}" in a else defecto


def aplicar_modificadores(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def larva(nombre, segmentos=12, largo=2.4, radio=0.13, color="#7E0804", color_cabeza="#4A220E",
          ojos=True, pseudopatas=True, cerdas=True, cola=True, ganchos=0, sss=0.15, transmision=0.0):
    """Organismo segmentado genérico (larvas de insecto, gusanos, orugas). Cola en x=0, cabeza hacia +X."""
    piezas = []
    cuerpo = C.cuerpo_segmentado(f"{nombre} cuerpo", segmentos, largo, radio, surco=0.22, achatar=0.92)
    C.suavizar_malla(cuerpo, 1)
    aplicar_modificadores(cuerpo)
    m_cuerpo = C.material(f"{nombre} piel", color, rugosidad=0.42, sss=sss, radio_sss=(1.0, 0.2, 0.1),
                          escala_sss=radio * 0.25, capa=0.2, transmision=transmision)
    C.asignar(cuerpo, m_cuerpo)
    piezas.append(cuerpo)

    m_cab = C.material(f"{nombre} cabeza", color_cabeza, rugosidad=0.25, capa=0.6, sss=0.1)
    cab = C.cono(f"{nombre} cabeza", (largo - 0.03, 0, 0), (largo + radio * 1.5, 0, -radio * 0.1), radio * 0.8, radio * 0.35, 24)
    C.asignar(cab, m_cab)
    for p in cab.data.polygons:
        p.use_smooth = True
    piezas.append(cab)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radio * 0.36, location=(largo + radio * 1.5, 0, -radio * 0.1))
    punta = bpy.context.object
    bpy.ops.object.shade_smooth()
    C.asignar(punta, m_cab)
    piezas.append(punta)

    if ojos:
        m_ojo = C.material(f"{nombre} ojo", (0.005, 0.005, 0.005), rugosidad=0.1, capa=1.0)
        for lado in (-1, 1):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=radio * 0.13, location=(largo + radio * 0.9, lado * radio * 0.55, radio * 0.25))
            o = bpy.context.object
            bpy.ops.object.shade_smooth()
            C.asignar(o, m_ojo)
            piezas.append(o)
        for lado in (-1, 1):
            a = C.cono(f"{nombre} antena", (largo + radio * 1.6, lado * radio * 0.2, radio * 0.1),
                       (largo + radio * 2.3, lado * radio * 0.45, radio * 0.35), radio * 0.05, 0.0, 6)
            C.asignar(a, m_cab)
            piezas.append(a)

    m_patas = C.material(f"{nombre} apéndices", color, rugosidad=0.35, sss=sss * 0.6, capa=0.3)
    if pseudopatas:
        for lado in (-1, 1):
            for base, punta_p in (((largo - radio * 1.0, lado * radio * 0.35, -radio * 0.6), (largo - radio * 0.4, lado * radio * 0.45, -radio * 1.45)),
                                  ((radio * 1.2, lado * radio * 0.35, -radio * 0.55), (radio * 0.2, lado * radio * 0.45, -radio * 1.4))):
                pp = C.cono(f"{nombre} pseudopata", base, punta_p, radio * 0.22, radio * 0.12, 10)
                C.asignar(pp, m_patas)
                piezas.append(pp)
    if cerdas:
        m_cerda = C.material(f"{nombre} cerda", (0.45, 0.2, 0.12), rugosidad=0.4, transmision=0.2)
        for i in range(segmentos):
            xc = (i + 0.5) / segmentos * largo
            for k in range(6):
                ang = k / 6 * 2 * math.pi + i * 0.4
                d = Vector((-0.45, math.cos(ang), math.sin(ang))).normalized()
                base = Vector((xc, math.cos(ang) * radio * 0.92, math.sin(ang) * radio * 0.85))
                lg = radio * random.uniform(0.5, 0.9)
                cz = C.cono(f"{nombre} cerda", base, base + d * lg, radio * 0.014, 0.0, 5)
                C.asignar(cz, m_cerda)
                piezas.append(cz)
    if cola:
        for k in range(5):
            ang = math.radians(-34 + k * 17)
            d = Vector((-math.cos(ang), 0.25 * math.sin(ang * 2), math.sin(ang))).normalized()
            base = Vector((radio * 0.3, 0, radio * 0.05))
            t = C.cono(f"{nombre} cola", base, base + d * radio * 2.0, radio * 0.07, 0.0, 6)
            C.asignar(t, m_patas)
            piezas.append(t)
    if ganchos:
        m_gancho = C.material(f"{nombre} gancho", "#C4321E", rugosidad=0.3, capa=0.5)
        for k in range(ganchos):
            ang = k / ganchos * 2 * math.pi
            base = Vector((largo + radio * 1.5, math.cos(ang) * radio * 0.55, math.sin(ang) * radio * 0.55))
            d = Vector((0.35, math.cos(ang), math.sin(ang))).normalized()
            g = C.cono(f"{nombre} gancho", base, base + d * radio * 1.3, radio * 0.12, 0.0, 6)
            C.asignar(g, m_gancho)
            piezas.append(g)
    return C.unir(piezas, nombre)


def ondular(ob, alto=0.06, ancho=1.1, velocidad=0.02, eje_y=False):
    w = ob.modifiers.new("Ondula", "WAVE")
    w.use_x, w.use_y = True, False
    w.use_normal = False
    w.height, w.width, w.narrowness, w.speed = alto, ancho, 1.4, velocidad
    w.time_offset = -400
    if hasattr(w, "use_cyclic"):
        w.use_cyclic = True
    return w


def lecho(tam=60):
    bpy.ops.mesh.primitive_plane_add(size=tam)
    suelo = bpy.context.object
    suelo.name = "Lecho"
    carpeta = os.path.join(C.TEMP, "river_small_rocks")
    C.asignar(suelo, C.material_pbr_imagenes("Lecho", carpeta, "river_small_rocks", escala=tam / 2.2, tono=(0.55, 0.7, 0.55)))
    return suelo


def rocas():
    grandes = C.cargar_gltf(os.path.join(C.TEMP, "boulder_01", "boulder_01.gltf"))
    sueltas = C.cargar_gltf(os.path.join(C.TEMP, "rock_moss_set_01", "rock_moss_set_01.gltf"))
    for o in grandes + sueltas:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    bpy.context.view_layer.update()

    def tam(o):
        return max(o.dimensions)

    def poner(o, x, y, escala_max, giro=None):
        f = escala_max / max(tam(o), 1e-4)
        o.scale = (o.scale[0] * f, o.scale[1] * f, o.scale[2] * f)
        o.rotation_euler[2] = giro if giro is not None else random.uniform(0, 2 * math.pi)
        bpy.context.view_layer.update()
        zmin = min((o.matrix_world @ Vector(v)).z for v in o.bound_box)
        o.location = (x, y, o.location.z - zmin - escala_max * 0.08)
        bpy.context.view_layer.update()

    principal = grandes[0]
    poner(principal, 2.9, 0.9, 2.3, giro=0.6)
    fondo = principal.copy()
    fondo.data = principal.data
    bpy.context.collection.objects.link(fondo)
    poner(fondo, -3.4, 4.5, 3.2, giro=2.2)
    colocadas = [principal, fondo]
    # piedras medianas y grava: copias enlazadas (no gastan memoria)
    sitios = [(0.6, 2.8, 0.9), (5.2, 3.8, 1.4), (-1.8, 1.6, 0.5), (4.2, -0.6, 0.35), (-5.5, 1.6, 1.1), (7.5, 6.0, 2.0)]
    for i, (x, y, e) in enumerate(sitios):
        o = sueltas[i % len(sueltas)].copy()
        bpy.context.collection.objects.link(o)
        poner(o, x, y, e)
        colocadas.append(o)
    for _ in range(140):
        o = sueltas[random.randrange(len(sueltas))].copy()
        bpy.context.collection.objects.link(o)
        x, y = random.uniform(-7, 9), random.uniform(-0.9, 9)
        if abs(y - 0.0) < 0.5 and -3.8 < x < 2.2:  # deja libre el camino de la larva
            continue
        poner(o, x, y, random.uniform(0.05, 0.22))
    for o in sueltas:
        o.hide_render = o.hide_viewport = True
    return principal, colocadas


def agua(niebla=0.042, color=(0.3, 0.65, 0.6)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4, 4))
    vol = bpy.context.object
    vol.name = "Agua"
    vol.scale = (60, 60, 8)
    m = bpy.data.materials.new("Agua turbia")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    pv = nt.nodes.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (*color, 1)
    pv.inputs["Density"].default_value = niebla
    pv.inputs["Anisotropy"].default_value = 0.55
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(pv.outputs[0], out.inputs["Volume"])
    C.asignar(vol, m)
    vol.visible_shadow = False
    return vol


def rayos(n=5):
    """Focos estrechos desde la superficie: con la niebla del agua dibujan haces de luz."""
    for i in range(n):
        d = bpy.data.lights.new(f"Rayo {i}", "SPOT")
        d.energy = random.uniform(2500, 4500)
        d.color = (0.75, 0.95, 0.9)
        d.spot_size = math.radians(random.uniform(9, 16))
        d.spot_blend = 0.6
        d.shadow_soft_size = 0.3
        ob = bpy.data.objects.new(f"Rayo {i}", d)
        bpy.context.collection.objects.link(ob)
        x = -4 + i * 2.6 + random.uniform(-0.5, 0.5)
        ob.location = (x, random.uniform(1.5, 5.0), 7.6)
        ob.rotation_euler = (math.radians(random.uniform(8, 16)), math.radians(random.uniform(-14, 6)), 0)


def main():
    args = C.argumentos("larva_quironomido")
    s = C.escena_nueva(5.0, semilla=11)
    C.configurar_render(s, args)
    w = bpy.data.worlds.new("Agua profunda")
    s.world = w
    if hasattr(w, "use_nodes"):
        w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.05, 0.055, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0

    lecho()
    principal, _ = rocas()
    agua()
    rayos()

    # larva protagonista: avanza de izquierda a derecha ondulando
    lv = larva("Larva", segmentos=int(op("segmentos", "12")), color=op("color", "#7E0804"), color_cabeza=op("color-cabeza", "#4A220E"))
    lv.location = (-3.2, 0.0, 0.15)
    ondular(lv)
    C.clave(lv, "location", 1, Vector((-3.2, 0.0, 0.15)), "LINEAR")
    C.clave(lv, "location", s.frame_end, Vector((-0.9, 0.0, 0.15)), "LINEAR")
    cabeza = lambda f: -3.2 + 2.4 + 0.2 + (2.3 * (f - 1) / (s.frame_end - 1))  # noqa: E731

    # pasajero esperando sobre la roca (larva del parásito, beige y translúcida, con ganchos)
    if "--sin-pasajero" not in sys.argv:
        ps = larva("Pasajero", segmentos=9, largo=0.42, radio=0.055, color="#D8C09A", color_cabeza="#C9A77A",
                   ojos=False, pseudopatas=False, cerdas=False, cola=False, ganchos=8, sss=0.6, transmision=0.15)
        px, py = 2.35, 0.45
        z = C.altura_en(px, py, [principal]) or 0.8
        ps.location = (px, py, z + 0.045)
        ps.rotation_euler = (0, 0, math.radians(195))
        ondular(ps, alto=0.006, ancho=0.3, velocidad=0.01)

    # luz principal cálida desde arriba-izquierda y contorno frío desde atrás, sobre la larva
    C.luz_area("Principal", (-2.0, -2.5, 3.0), (0.0, 0.0, 0.2), (1.0, 0.88, 0.72), 900, 2.5)
    C.luz_area("Contorno", (1.5, 3.5, 1.6), (-0.5, 0, 0.2), (0.5, 0.8, 1.0), 500, 2.0)

    cam, mira, foco = C.camara(lente=32, fstop=2.2)
    f_fin = s.frame_end
    C.mover_camara(cam, mira, foco, [
        (1, (-0.9, -2.9, 0.62), (-0.2, 0.3, 0.3), (cabeza(1) - 0.5, 0.0, 0.2), "LINEAR"),
        (f_fin, (0.45, -2.75, 0.58), (0.95, 0.3, 0.3), (cabeza(f_fin) - 0.5, 0.0, 0.2), "LINEAR"),
    ])
    C.temblor_suave(cam, 0.003, 0.3)
    C.polvo((0.5, 0.5, 1.2), (9, 6, 2.6), cantidad=90, radio=0.012, fuerza=0.6, color=(0.7, 0.9, 0.85),
            deriva=(0.05, 0.02, 0.04))
    C.render(args, "larva_quironomido")


main()
