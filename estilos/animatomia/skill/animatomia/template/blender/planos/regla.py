"""
Plano «escala con regla»: un organismo largo y fino junto a una regla 3D y un objeto de referencia (espagueti).
La cámara va de un picado cercano y diagonal a la vista frontal (2 s) y luego retrocede despacio; el organismo
crece de `largo_inicial` a `largo_final` centímetros.

  blender -b --factory-startup --python blender/planos/regla.py -- --motor cycles --res 960x540 --muestras 64
Parámetros del plano: --largo-inicial 15 --largo-final 26 --regla 32 --color-organismo #5A3A22 --referencia 25
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun as C  # noqa: E402

CM = 0.1  # 1 cm = 0,1 unidades


def op(nombre, defecto):
    a = sys.argv
    return a[a.index(f"--{nombre}") + 1] if f"--{nombre}" in a else defecto


def regla(largo_cm=32, ancho_cm=4.0, grosor_cm=0.35, color="#F2B705"):
    bpy.ops.mesh.primitive_cube_add(size=1)
    r = bpy.context.object
    r.name = "Regla"
    r.scale = ((largo_cm + 1.0) * CM, ancho_cm * CM, grosor_cm * CM)
    r.location = ((largo_cm / 2) * CM, 0, -grosor_cm * CM / 2)
    bpy.ops.object.transform_apply(scale=True)
    bv = r.modifiers.new("Bisel", "BEVEL")
    bv.width, bv.segments = 0.012, 3
    C.asignar(r, C.material("Regla amarilla", color, rugosidad=0.7, capa=0.0))
    for p in r.data.polygons:
        p.use_smooth = True
    r.modifiers.new("Normales", "WEIGHTED_NORMAL") if hasattr(bpy.types, "WeightedNormalModifier") else None

    negro = C.material("Tinta", (0.01, 0.01, 0.01), rugosidad=0.6)
    borde = -ancho_cm * CM / 2 + 0.002
    marcas = []
    for mm in range(0, largo_cm * 10 + 1):
        lg = 0.85 if mm % 10 == 0 else (0.6 if mm % 5 == 0 else 0.38)
        bpy.ops.mesh.primitive_cube_add(size=1)
        m = bpy.context.object
        m.scale = (0.0065 if mm % 10 else 0.009, lg * CM, 0.0008)
        m.location = (mm * CM / 10, borde + lg * CM / 2, 0.0004)
        marcas.append(m)
    t = C.unir(marcas, "Marcas")
    C.asignar(t, negro)
    for cm in range(0, largo_cm + 1, 5):
        bpy.ops.object.text_add(location=(cm * CM, borde + 1.6 * CM, 0.0006))
        tx = bpy.context.object
        tx.name = f"Número {cm}"
        tx.data.body = str(cm)
        tx.data.size = 1.5 * CM
        tx.data.align_x = "CENTER"
        tx.data.align_y = "CENTER"
        tx.data.extrude = 0.0004
        for fuente in ("C:/Windows/Fonts/arialbd.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"):
            try:
                tx.data.font = bpy.data.fonts.load(fuente, check_existing=True)
                break
            except Exception:
                pass
        C.asignar(tx, negro)
    return r


def organismo(largo_cm, y, color, grosor=0.0065, puntos=160):
    cu = bpy.data.curves.new("Organismo", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(puntos - 1)
    for i, p in enumerate(sp.points):
        x = i / (puntos - 1) * largo_cm * CM
        p.co = (x, y + 0.012 * math.sin(i * 0.37), 0.012, 1)
    cu.bevel_depth = grosor
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    cu.bevel_factor_mapping_end = "SPLINE"
    ob = bpy.data.objects.new("Organismo", cu)
    bpy.context.collection.objects.link(ob)
    ob.location.x = 0.6 * CM
    C.asignar(ob, C.material("Organismo", color, rugosidad=0.35, sss=0.25, radio_sss=(0.8, 0.4, 0.2), escala_sss=0.01, capa=0.3))
    w = ob.modifiers.new("Ondula", "WAVE")
    w.use_x, w.use_y, w.use_normal = True, False, False
    w.height, w.width, w.narrowness, w.speed = 0.010, 0.9, 1.2, 0.012
    w.time_offset = 0
    return ob


def referencia(largo_cm, y, color="#E2B54A"):
    c = C.cono("Referencia", (0.6 * CM, y, 0.012), ((0.6 + largo_cm) * CM, y, 0.012), 0.0042, 0.0042, lados=16)
    C.asignar(c, C.material("Espagueti", color, rugosidad=0.45, sss=0.4, radio_sss=(1, 0.7, 0.3), escala_sss=0.01))
    for p in c.data.polygons:
        p.use_smooth = True
    return c


def main():
    args = C.argumentos("regla")
    ini, fin = float(op("largo-inicial", "15")), float(op("largo-final", "26"))
    largo_regla = int(op("regla", "32"))
    s = C.escena_nueva(7.0)
    C.configurar_render(s, args)

    regla(largo_regla)
    org = organismo(fin, 0.34, op("color-organismo", "#5A3A22"))
    referencia(float(op("referencia", "25")), 0.58)

    # crecimiento ini → fin (fotogramas 100-160, con easing)
    cu = org.data
    C.clave(cu, "bevel_factor_end", 1, ini / fin)
    C.clave(cu, "bevel_factor_end", 100, ini / fin)
    C.clave(cu, "bevel_factor_end", 160, 1.0)

    cam, mira, foco = C.camara(lente=50, fstop=1.4)
    medio = largo_regla * CM / 2
    C.mover_camara(cam, mira, foco, [
        (1, (-0.55, -0.95, 0.85), (0.55, 0.18, 0.0), (0.45, 0.25, 0.0)),
        (18, (-0.50, -0.92, 0.84), (0.57, 0.18, 0.0), (0.45, 0.25, 0.0)),
        (78, (medio, -3.9, 2.25), (medio, 0.32, 0.0), (medio, 0.30, 0.0)),
        (210, (medio + 0.05, -4.4, 2.5), (medio, 0.32, 0.0), (medio, 0.30, 0.0), "LINEAR"),
    ])
    C.temblor_suave(cam, 0.0025, 0.25)
    C.estudio(cam, distancia=12)
    C.polvo((medio, 0.5, 0.9), (7, 5, 2.5), cantidad=45)
    C.luces_estudio((medio, 0, 0), escala=1.3, clave_e=450, contorno_e=300, relleno_e=0)
    C.render(args, "regla")


main()
