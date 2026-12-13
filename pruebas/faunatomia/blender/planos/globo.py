"""
Plano «globo con regiones»: globo 3D (Natural Earth 1:50m) con océano oscuro, tierra gris azulada y fronteras finas.
Resalta una región (continente o países), gira y se acerca hasta otra región y la resalta después.

  blender -b --factory-startup --python blender/planos/globo.py -- --motor cycles --res 960x540 --muestras 64
Parámetros del plano:
  --region1 "continente:Asia"      región inicial  (continente:<CONTINENT> o pais:<ADMIN>,<ADMIN>…)
  --region2 "pais:France,Italy"    región final
  --caja2 -12,35,22,56             lon/lat mín y máx para quedarse solo con la parte metropolitana de los países
  --vista1 90,25  --vista2 15,44   longitud,latitud que mira la cámara al principio y al final
Necesita blender/temp/mapas/ne_50m_admin_0_countries.geojson (Natural Earth, dominio público; no va a git).
"""
import hashlib
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comun as C  # noqa: E402

ANCHO, ALTO = 8192, 4096


def op(nombre, defecto):
    a = sys.argv
    return a[a.index(f"--{nombre}") + 1] if f"--{nombre}" in a else defecto


def anillos(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def en_region(props, region):
    tipo, _, valores = region.partition(":")
    lista = [v.strip().lower() for v in valores.split(",")]
    if tipo == "continente":
        return str(props.get("CONTINENT", "")).lower() in lista
    return str(props.get("ADMIN", "")).lower() in lista or str(props.get("NAME", "")).lower() in lista


def rellenar(mascara, anillo):
    xs = (np.asarray([p[0] for p in anillo]) + 180) / 360 * ANCHO
    ys = (90 - np.asarray([p[1] for p in anillo])) / 180 * ALTO
    x1, y1, x2, y2 = xs[:-1], ys[:-1], xs[1:], ys[1:]
    for fila in range(max(0, int(ys.min())), min(ALTO, int(math.ceil(ys.max())) + 1)):
        yc = fila + 0.5
        c = ((y1 <= yc) & (y2 > yc)) | ((y2 <= yc) & (y1 > yc))
        if not c.any():
            continue
        xc = np.sort(x1[c] + (yc - y1[c]) * (x2[c] - x1[c]) / (y2[c] - y1[c]))
        for a, b in zip(xc[0::2], xc[1::2]):
            mascara[fila, max(0, int(round(a))):min(ANCHO, int(round(b)))] ^= True


def trazar(linea, anillo):
    xs = (np.asarray([p[0] for p in anillo]) + 180) / 360 * ANCHO
    ys = (90 - np.asarray([p[1] for p in anillo])) / 180 * ALTO
    dx, dy = np.diff(xs), np.diff(ys)
    n = np.maximum(1, np.ceil(np.hypot(dx, dy) / 0.4)).astype(int)
    idx = np.repeat(np.arange(len(dx)), n)
    inicio = np.repeat(np.cumsum(n) - n, n)
    f = (np.arange(n.sum()) - inicio) / np.repeat(n, n)
    px = np.clip((xs[:-1][idx] + f * dx[idx]).astype(int), 0, ANCHO - 1)
    py = np.clip((ys[:-1][idx] + f * dy[idx]).astype(int), 0, ALTO - 1)
    linea[py, px] = True


def dentro_caja(poligono, caja):
    """caja = [lon_min, lat_min, lon_max, lat_max]; vacía = sin filtro."""
    if not caja:
        return True
    lon = float(np.mean([p[0] for p in poligono[0]]))
    lat = float(np.mean([p[1] for p in poligono[0]]))
    return caja[0] <= lon <= caja[2] and caja[1] <= lat <= caja[3]


def textura_mascaras(geojson, region1, region2, caja2):
    """Imagen equirectangular: R tierra · G región 1 · B región 2 · A fronteras y costas. Se guarda en temp/ como caché."""
    clave = hashlib.md5(f"{ANCHO}{region1}{region2}{caja2}".encode()).hexdigest()[:10]
    ruta = os.path.join(C.TEMP, "mapas", f"mascaras_{clave}.png")
    if os.path.exists(ruta):
        img = bpy.data.images.load(ruta)
    else:
        datos = json.load(open(geojson, encoding="utf-8"))
        tierra = np.zeros((ALTO, ANCHO), bool)
        r1 = np.zeros_like(tierra)
        r2 = np.zeros_like(tierra)
        lineas = np.zeros_like(tierra)
        for f in datos["features"]:
            props = f["properties"]
            for pol in anillos(f["geometry"]):
                m = np.zeros_like(tierra)
                for anillo in pol:
                    rellenar(m, anillo)
                    trazar(lineas, anillo)
                tierra |= m
                if en_region(props, region1):
                    r1 |= m
                if en_region(props, region2) and dentro_caja(pol, caja2):
                    r2 |= m
        # líneas un poco más gruesas en horizontal (en latitudes altas se estrechan al proyectar)
        lineas = lineas | np.roll(lineas, 1, axis=1)
        rgba = np.stack([tierra, r1, r2, lineas], -1).astype(np.float32)[::-1]  # Blender guarda de abajo arriba
        img = bpy.data.images.new("Máscaras globo", ANCHO, ALTO, alpha=True)
        img.pixels.foreach_set(rgba.ravel())
        img.filepath_raw = ruta
        img.file_format = "PNG"
        img.save()
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    return img


def material_globo(img):
    m = bpy.data.materials.new("Globo")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    p = N["Principled BSDF"]

    tc = N.new("ShaderNodeTexCoord")
    norm = N.new("ShaderNodeVectorMath")
    norm.operation = "NORMALIZE"
    L.new(tc.outputs["Object"], norm.inputs[0])
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(norm.outputs["Vector"], sep.inputs[0])

    def nodo_math(op_, a, b=None, valor_b=None):
        n = N.new("ShaderNodeMath")
        n.operation = op_
        L.new(a, n.inputs[0]) if not isinstance(a, (int, float)) else setattr(n.inputs[0], "default_value", a)
        if b is not None:
            L.new(b, n.inputs[1])
        elif valor_b is not None:
            n.inputs[1].default_value = valor_b
        return n.outputs[0]

    lon = nodo_math("ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
    u = nodo_math("ADD", nodo_math("DIVIDE", lon, valor_b=2 * 3.14159265), valor_b=0.5)
    lat = nodo_math("ARCSINE", sep.outputs["Z"])
    v = nodo_math("ADD", nodo_math("DIVIDE", lat, valor_b=3.14159265), valor_b=0.5)
    uv = N.new("ShaderNodeCombineXYZ")
    L.new(u, uv.inputs[0])
    L.new(v, uv.inputs[1])
    tex = N.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Cubic"
    L.new(uv.outputs[0], tex.inputs["Vector"])
    rgb = N.new("ShaderNodeSeparateColor")
    L.new(tex.outputs["Color"], rgb.inputs[0])

    def valor(nombre, v0):
        n = N.new("ShaderNodeValue")
        n.name = nombre
        n.outputs[0].default_value = v0
        return n

    f1, f2 = valor("Región 1", 0.0), valor("Región 2", 0.0)

    def mezcla(fac, a, b):
        n = N.new("ShaderNodeMix")
        n.data_type = "RGBA"
        L.new(fac, n.inputs[0])
        for i, x in ((6, a), (7, b)):
            if isinstance(x, tuple):
                n.inputs[i].default_value = (*x, 1)
            else:
                L.new(x, n.inputs[i])
        return n.outputs[2]

    oceano, tierra = C.hex_a_lineal("#0F3D5C"), C.hex_a_lineal("#4A6B7C")
    menta, linea = C.hex_a_lineal("#2CCB86"), C.hex_a_lineal("#A8D2E0")
    g = nodo_math("MULTIPLY", rgb.outputs["Green"], f1.outputs[0])
    b = nodo_math("MULTIPLY", rgb.outputs["Blue"], f2.outputs[0])
    c = mezcla(rgb.outputs["Red"], oceano, tierra)
    c = mezcla(g, c, menta)
    c = mezcla(b, c, menta)
    a_linea = nodo_math("MULTIPLY", tex.outputs["Alpha"], valor_b=0.55)
    c = mezcla(a_linea, c, linea)
    L.new(c, p.inputs["Base Color"])
    L.new(c, p.inputs["Emission Color"])
    brillo = nodo_math("ADD", nodo_math("MULTIPLY", nodo_math("ADD", g, b), valor_b=0.55),
                       nodo_math("ADD", nodo_math("MULTIPLY", tex.outputs["Alpha"], valor_b=0.35),
                                 nodo_math("MULTIPLY", rgb.outputs["Red"], valor_b=0.12)))
    L.new(brillo, p.inputs["Emission Strength"])
    # océano liso como cristal (brillo especular), tierra mate
    rug = nodo_math("ADD", nodo_math("MULTIPLY", rgb.outputs["Red"], valor_b=0.4), valor_b=0.3)
    L.new(rug, p.inputs["Roughness"])
    p.inputs["Coat Weight"].default_value = 0.0
    p.inputs["Specular IOR Level"].default_value = 0.25  # reflejo de la luz más pequeño y suave
    # Fresnel: el borde del globo se aclara hacia el azul del halo
    lw = N.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25
    borde = nodo_math("MULTIPLY", lw.outputs["Fresnel"], valor_b=0.6)
    L.new(mezcla(borde, c, (0.25, 0.55, 0.85)), p.inputs["Base Color"])
    return m, f1, f2


def material_halo(color="#4AA8E8", fuerza=4.0):
    m = bpy.data.materials.new("Halo")
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    rampa = nt.nodes.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position = 0.55
    rampa.color_ramp.elements[0].color = (0, 0, 0, 1)
    rampa.color_ramp.elements[1].position = 0.97
    rampa.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(lw.outputs["Facing"], rampa.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*C.hex_a_lineal(color), 1)
    em.inputs["Strength"].default_value = fuerza
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(rampa.outputs["Color"], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(mx.outputs[0], out.inputs[0])
    return m


def giro_para(lon):
    """Rotación Z del globo para que la longitud `lon` quede de cara a la cámara (que mira desde -Y)."""
    return math.radians(-90 - lon)


def pos_camara(lat, dist, desvio=0.0):
    la = math.radians(lat)
    return Vector((desvio, -dist * math.cos(la), dist * math.sin(la)))


def main():
    args = C.argumentos("globo")
    s = C.escena_nueva(6.0)
    C.configurar_render(s, args)
    lon1, lat1 = (float(x) for x in op("vista1", "92,22").split(","))
    lon2, lat2 = (float(x) for x in op("vista2", "14,42").split(","))
    caja = [float(x) for x in op("caja2", "-12,35,22,56").split(",")]
    img = textura_mascaras(os.path.join(C.TEMP, "mapas", "ne_50m_admin_0_countries.geojson"),
                           op("region1", "continente:Asia"), op("region2", "pais:France,Italy"), caja)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.0)
    globo = bpy.context.object
    globo.name = "Globo"
    bpy.ops.object.shade_smooth()
    mat, f1, f2 = material_globo(img)
    C.asignar(globo, mat)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.035)
    halo = bpy.context.object
    bpy.ops.object.shade_smooth()
    halo.parent = globo
    C.asignar(halo, material_halo())
    halo.visible_shadow = False

    # giro (rotación del globo), con easing
    globo.rotation_mode = "XYZ"
    C.clave(globo, "rotation_euler", 1, giro_para(lon1 + 6), indice=2)
    C.clave(globo, "rotation_euler", 30, giro_para(lon1), indice=2)
    C.clave(globo, "rotation_euler", 112, giro_para(lon2), indice=2)
    C.clave(globo, "rotation_euler", 180, giro_para(lon2 - 3), indice=2, interp="LINEAR")

    # resaltes: región 1 aparece, se apaga mientras llega la 2
    C.clave(f1.outputs[0], "default_value", 1, 0.0)
    C.clave(f1.outputs[0], "default_value", 18, 1.0)
    C.clave(f1.outputs[0], "default_value", 95, 1.0)
    C.clave(f1.outputs[0], "default_value", 118, 0.0)
    C.clave(f2.outputs[0], "default_value", 108, 0.0)
    C.clave(f2.outputs[0], "default_value", 130, 1.0)

    cam, mira, foco = C.camara(lente=50, fstop=4.0)
    centro_mira = Vector((-0.22, 0, 0))
    C.mover_camara(cam, mira, foco, [
        (1, pos_camara(lat1, 4.7), centro_mira + Vector((0, 0, 0.05)), Vector((0, -0.9, 0.3))),
        (30, pos_camara(lat1, 4.5), centro_mira + Vector((0, 0, 0.05)), Vector((0, -0.9, 0.3))),
        (112, pos_camara(lat2, 3.2), centro_mira + Vector((0, 0, 0.35)), Vector((0, -0.75, 0.65))),
        (180, pos_camara(lat2 + 1, 3.0), centro_mira + Vector((0, 0, 0.38)), Vector((0, -0.75, 0.65)), "LINEAR"),
    ])
    C.temblor_suave(cam, 0.002, 0.2)
    C.estudio(cam, distancia=12)
    C.polvo((0, 1.5, 0), (7, 3, 4), cantidad=40)
    C.luces_estudio((0, 0, 0), escala=1.0, clave_e=250, contorno_e=350, relleno_e=20)
    C.render(args, "globo")


main()
