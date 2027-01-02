// Maqueta 3D para el taller: se describe entera en cada fotograma, como un dibujo (nada que crear antes ni guardar después).
//   const M = maqueta(K, { cielo: ['#9fd0f0', '#f6e6c8'] });
//   M.fotograma(() => { M.camara({ mira: [0, 2, 0], az: 30, el: 25, cabe: 12 }); M.caja(0, 0, 0, 4, 2, 4, 'rojo'); });   // y = 0 es la base de cada pieza
// Y es arriba, x derecha, z hacia el espectador. Unidad libre (piensa en metros). Diseño propio sobre three.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CALIDAD, H, W, clamp, elige, lienzo } from './base.js';
import { makePost } from './acabado.js';
import { makeOutline } from './contorno.js';
export { THREE };
/**
 * cfg: { cielo: color | [arriba, abajo], sol: { de: [x, y, z], color, fuerza }, relleno: [color cielo, color suelo, fuerza], radio (zona con sombra), niebla: [color, desde, hasta],
 *        foto: true (oclusión, desenfoque y brillo), contorno: color (línea de tinta), facetas: true, brillo: fuerza del resplandor, sombra: false }
 */
export function maqueta(K, cfg = {}) {
  const SS = CALIDAD === 'alta' && cfg.foto !== false ? 1.5 : 1, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(Math.round(W * SS), Math.round(H * SS), false);
  r.shadowMap.enabled = cfg.sombra !== false; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = cfg.contorno ? THREE.NoToneMapping : THREE.NeutralToneMapping; r.toneMappingExposure = cfg.exposicion ?? 1;
  const escena = new THREE.Scene(), pers = new THREE.PerspectiveCamera(30, W / H, .1, 900), orto = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 900); let cam = pers, usadaOrto = false;
  const sol = new THREE.DirectionalLight('#fff', 2.6), cie = new THREE.HemisphereLight('#fff', '#888', 1.3), R0 = cfg.radio ?? 30; escena.add(sol, sol.target, cie); sol.castShadow = cfg.sombra !== false; sol.shadow.mapSize.set(CALIDAD === 'alta' ? 4096 : 2048, CALIDAD === 'alta' ? 4096 : 2048); sol.shadow.radius = 5; sol.shadow.bias = -.0006; sol.shadow.normalBias = .03;
  if (cfg.reflejos !== false) { const p = new THREE.PMREMGenerator(r); escena.environment = p.fromScene(new RoomEnvironment(), .04).texture; escena.environmentIntensity = cfg.reflejos ?? .35; }
  const fondoC = document.createElement('canvas'); fondoC.width = 8; fondoC.height = 256; const fondoT = new THREE.CanvasTexture(fondoC); fondoT.colorSpace = THREE.SRGBColorSpace; let fondoK = '';
  const cielo = (c) => { const k = JSON.stringify(c); if (k === fondoK) return; fondoK = k; const g = fondoC.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 256), l = [c].flat(); l.forEach((q, i) => d.addColorStop(l.length > 1 ? i / (l.length - 1) : 0, K.color(q))); g.fillStyle = l.length > 1 ? d : K.color(l[0]); g.fillRect(0, 0, 8, 256); fondoT.needsUpdate = true; escena.background = fondoT; };
  const focos = Array.from({ length: cfg.focos ?? 6 }, () => { const l = new THREE.PointLight('#fff', 0, 10, 1.6); escena.add(l); return l; }); let nf = 0;
  const luz = (o = {}) => { const s = { de: [-8, 14, 9], color: '#fff3e0', fuerza: 2.6, ...cfg.sol, ...o.sol }, q = o.relleno ?? cfg.relleno ?? ['#dfeaff', '#b8a68c', 1.3], z = o.radio ?? R0, c = o.centro ?? [0, 0, 0], d = new THREE.Vector3(...s.de).normalize(); sol.color.set(K.color(s.color)); sol.intensity = s.fuerza; sol.target.position.set(...c); sol.position.set(...c).addScaledVector(d, z * 2.4); Object.assign(sol.shadow.camera, { left: -z, right: z, top: z, bottom: -z, near: .1, far: z * 5 }); sol.shadow.camera.updateProjectionMatrix(); cie.color.set(K.color(q[0])); cie.groundColor.set(K.color(q[1])); cie.intensity = q[2]; };
  // piezas repetidas: una malla por forma y materia, con miles de copias baratas
  const GEO = { caja: () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), cilindro: () => new THREE.CylinderGeometry(.5, .5, 1, 40).translate(0, .5, 0), cono: () => new THREE.ConeGeometry(.5, 1, 40).translate(0, .5, 0), esfera: () => new THREE.SphereGeometry(.5, 40, 26), gema: () => new THREE.IcosahedronGeometry(.5, 1), roca: () => { const g = new THREE.IcosahedronGeometry(.5, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .16 * Math.sin(p.getX(i) * 23 + p.getY(i) * 31 + p.getZ(i) * 17); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8, p.getZ(i) * k); } g.computeVertexNormals(); return g; }, hexagono: () => new THREE.CylinderGeometry(.5, .5, 1, 6).translate(0, .5, 0), piramide: () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0), tejado: () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }, aro: () => new THREE.TorusGeometry(.42, .08, 18, 48).rotateX(Math.PI / 2) };
  const fac = cfg.facetas, MAT = { mate: () => new THREE.MeshStandardMaterial({ roughness: .92, flatShading: fac }), plastico: () => new THREE.MeshStandardMaterial({ roughness: .28, flatShading: fac }), metal: () => new THREE.MeshStandardMaterial({ roughness: .3, metalness: .9 }), luz: () => new THREE.MeshBasicMaterial({ toneMapped: false }), cristal: () => new THREE.MeshPhysicalMaterial({ roughness: .08, transparent: true, opacity: .32, depthWrite: false, clearcoat: 1 }), agua: () => new THREE.MeshStandardMaterial({ roughness: .12, transparent: true, opacity: .86, flatShading: true }) };
  if (cfg.contorno) for (const k of ['mate', 'plastico', 'metal']) MAT[k] = () => new THREE.MeshLambertMaterial();
  const mats = {}, geos = {}, montones = new Map(), pila = [new THREE.Matrix4()], m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), p1 = new THREE.Vector3(), s1 = new THREE.Vector3(), col = new THREE.Color(), G = Math.PI / 180;
  const alfaDe = []; const matriz = (x, y, z, sx, sy, sz, o) => { q1.setFromEuler(e1.set((o.gx ?? 0) * G, (o.giro ?? 0) * G, (o.gz ?? 0) * G, 'YXZ')); return m1.compose(p1.set(x, y, z), q1, s1.set(sx, sy, sz)).premultiply(pila.at(-1)); };
  function copia(gk, hacer, mk, M, c) {
    const k = `${gk}|${mk}`; let p = montones.get(k); const g = (geos[gk] ??= hacer()), mt = (mats[mk] ??= MAT[mk]());
    if (!p || p.n >= p.cap) { const cap = p ? p.cap * 4 : 128, z = new THREE.InstancedMesh(g, mt, cap); z.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); z.frustumCulled = false; z.castShadow = mk !== 'luz' && mk !== 'cristal' && mk !== 'agua'; z.receiveShadow = mk !== 'luz'; if (mk === 'cristal' || mk === 'agua') z.layers.set(cfg.contorno ? 1 : 0); if (p) { z.instanceMatrix.array.set(p.z.instanceMatrix.array); z.instanceColor.array.set(p.z.instanceColor.array); escena.remove(p.z); p.z.dispose(); } escena.add(z); p = { z, cap, n: p?.n ?? 0 }; montones.set(k, p); }
    M.toArray(p.z.instanceMatrix.array, p.n * 16); col.set(K.color(c)); if (cfg.contorno) col.convertLinearToSRGB(); col.toArray(p.z.instanceColor.array, p.n * 3); p.n++;
  }
  const una = (f) => (x, y, z, w, h, d, c, o = {}) => { if (w && h && d) copia(f, GEO[f], o.materia ?? cfg.materia ?? 'mate', matriz(x, y, z, w, h, d, o), c ?? 'gris'); };
  const M = { THREE, escena, r, cielo, luz };
  /** caja, cilindro, cono, esfera, gema, roca, hexagono, piramide, tejado, aro: (x, y, z, ancho, alto, fondo, color, { giro, gx, gz (grados), materia: 'mate' | 'plastico' | 'metal' | 'luz' | 'cristal' | 'agua' }). Base en y (la esfera, la gema, la roca y el aro, centro). */
  for (const f of Object.keys(GEO)) M[f] = una(f);
  /** Caja de cantos redondeados. */
  M.redonda = (x, y, z, w, h, d, c, o = {}) => { const e = Math.max(w, h, d), k = [w, h, d].map((q) => Math.max(.02, Math.round(q / e * 20) / 20)), rr = Math.min(o.radio ?? .12, .49 * Math.min(...k)); copia(`red${k}|${rr.toFixed(2)}`, () => new RoundedBoxGeometry(...k, 4, rr).translate(0, k[1] / 2, 0), o.materia ?? cfg.materia ?? 'mate', matriz(x, y, z, w / k[0], h / k[1], d / k[2], o), c); };
  /** Silueta 2D con grosor (un trazado del taller, en unidades de la maqueta; y hacia abajo): placa('id', trazado, grosor, color, x, y, z, { giro, gx… }). */
  M.placa = (id, tr, grueso, c, x = 0, y = 0, z = 0, o = {}) => copia(`pla${id}`, () => { const hoja = tr.s.map((s) => new THREE.Shape(s.p.map(([a, b]) => new THREE.Vector2(a, -b)))), g = new THREE.ExtrudeGeometry(hoja, { depth: 1, bevelEnabled: false, curveSegments: 4 }); return g.translate(0, 0, -.5); }, o.materia ?? cfg.materia ?? 'mate', matriz(x, y, z, o.escala ?? 1, o.escala ?? 1, grueso, o), c);
  /** Pieza de torno: torno('id', [[radio, altura]…], color, x, y, z, { escala }). */
  M.torno = (id, perfil, c, x = 0, y = 0, z = 0, o = {}) => copia(`tor${id}`, () => new THREE.LatheGeometry(perfil.map(([a, b]) => new THREE.Vector2(a, b)), 64), o.materia ?? cfg.materia ?? 'mate', matriz(x, y, z, o.escala ?? 1, o.escala ?? 1, o.escala ?? 1, o), c);
  // piezas orientadas a mano, para los personajes: ejes = [x, y, z] unitarios, medidas = [ancho, alto, fondo]; la pieza se centra en p
  const mp = new THREE.Matrix4(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), suelta = (k, hacer, p, X, Y, Z, [w, h, d], c, mt) => copia(k, hacer, mt ?? cfg.materia ?? 'mate', mp.set(X[0] * w, Y[0] * h, Z[0] * d, p[0], X[1] * w, Y[1] * h, Z[1] * d, p[1], X[2] * w, Y[2] * h, Z[2] * d, p[2], 0, 0, 0, 1).premultiply(pila.at(-1)), c);
  M.pieza = (f, p, [X, Y, Z], t, c, mt) => suelta(f, GEO[f], p, X, Y, Z, t, c, mt);
  /** Bola de pocas caras: bola([x, y, z], radio, color). */
  M.bola = (p, rr, c) => suelta('gema', GEO.gema, p, [1, 0, 0], [0, 1, 0], [0, 0, 1], [rr * 2, rr * 2, rr * 2], c);
  /** Tramo que se estrecha entre dos puntos: tramo(a, b, radio a, radio b, color, { lados, frente: hacia dónde mira, fondo: proporción de grosor }). */
  M.tramo = (a, b, ra, rb, c, o = {}) => { vb.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = vb.length(), R = Math.max(ra, rb); if (l < 1e-6 || R < 1e-6) return; vb.divideScalar(l); vc.set(...(o.frente ?? (Math.abs(vb.y) < .9 ? [0, 1, 0] : [0, 0, 1]))); va.crossVectors(vb, vc); if (va.length() < 1e-4) va.crossVectors(vb, vc.set(1, .3, .2)); va.normalize(); vc.crossVectors(va, vb); const n = o.lados ?? 7, ka = Math.round(ra / R * 20) / 20, kb = Math.round(rb / R * 20) / 20;
    suelta(`tramo${n}|${ka}|${kb}`, () => new THREE.CylinderGeometry(.5 * kb, .5 * ka, 1, n), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], va.toArray(), vb.toArray(), vc.toArray(), [R * 2, l, R * 2 * (o.fondo ?? 1)], c, o.materia); };
  /** Barra redonda entre dos puntos. */
  M.barra = (a, b, grosor, c, o = {}) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); if (l < 1e-6) return; q1.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); copia('cilindro', GEO.cilindro, o.materia ?? cfg.materia ?? 'mate', m1.compose(p1.set(...a), q1, s1.set(grosor, l, grosor)).premultiply(pila.at(-1)), c); };
  // láminas: dibujos del taller puestos en el espacio
  const lams = new Map(); let turno = 0;
  /** Dibujo plano dentro del espacio: lamina('id', x, y, z, ancho, alto, (w, h) => dibujo del taller en w × h píxeles, { px: píxeles de ancho, vivo: true (se redibuja siempre), giro, gx, gz, pie: true (y = borde de abajo), luz: true (no recibe sombra), pixel: true, mira: true (siempre de frente), recorte: true (figura recortada: su sombra es su silueta y no marca el rectángulo), clave }). */
  M.lamina = (id, x, y, z, w, h, fn, o = {}) => {
    let p = lams.get(id); const pw = Math.round(o.px ?? 512), ph = Math.max(1, Math.round(pw * h / w));
    if (!p || p.pw !== pw || p.ph !== ph) { if (p) { escena.remove(p.m); p.tx.dispose(); } const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; const g = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = cfg.contorno ? THREE.NoColorSpace : THREE.SRGBColorSpace; tx.anisotropy = 8; if (o.pixel) { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false; } const mt = o.luz ? new THREE.MeshBasicMaterial({ map: tx, alphaTest: o.suave ? .01 : .5, side: THREE.DoubleSide, transparent: !!o.suave }) : new THREE.MeshStandardMaterial({ map: tx, alphaTest: o.suave ? .01 : .5, transparent: !!o.suave, side: THREE.DoubleSide, roughness: o.rugoso ?? .9 }), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mt); m.matrixAutoUpdate = false; m.userData.recorte = !!o.recorte; m.castShadow = o.recorte || (o.sombra !== false && !o.luz); m.receiveShadow = !o.luz; escena.add(m); p = { m, cv, g, tx, pw, ph }; lams.set(id, p); }
    const cl = o.vivo ? K.t : o.clave ?? 0; if (p.clave !== cl) { p.clave = cl; p.g.setTransform(1, 0, 0, 1, 0, 0); p.g.clearRect(0, 0, pw, ph); K.dibujaEn(p.g, () => fn(pw, ph)); p.tx.needsUpdate = true; }
    let gy = o.giro ?? 0; if (o.mira) gy = Math.atan2(cam.position.x - x, cam.position.z - z) / G; p.m.matrix.copy(matriz(x, y + (o.pie === false ? 0 : h / 2 * Math.cos((o.gx ?? 0) * G)), z, w, h, 1, { ...o, giro: gy })); p.m.matrixWorldNeedsUpdate = true; p.m.visible = true; p.visto = turno; p.m.material.opacity = o.alfa ?? 1;
  };
  /** Mueve, gira o escala todo lo de dentro: M.en(x, y, z, { giro, gx, gz, escala }, () => …). */
  M.en = (x, y, z, o, fn) => { const e = o.escala ?? 1; if (e <= 0) return; pila.push(matriz(x, y, z, e, e, e, o).clone()); fn(); pila.pop(); };
  /** Luz de lámpara: foco(x, y, z, color, fuerza, alcance). Hasta 6. */
  M.foco = (x, y, z, c = '#ffd9a0', fuerza = 20, alcance = 12) => { const l = focos[nf++]; if (!l) return; p1.set(x, y, z).applyMatrix4(pila.at(-1)); l.position.copy(p1); l.color.set(K.color(c)); l.intensity = fuerza; l.distance = alcance; };
  let post, bor, foco = 20;
  /** Cámara: { mira: [x, y, z], az, el (grados), cabe: radio que debe verse, fov, sube: 0–.2, lado, giro, orto: true } o { desde: [x, y, z], mira }. Sirve igual en 16:9 y 9:16. */
  M.camara = (o = {}) => { const mi = o.mira ?? [0, 0, 0], sube = o.sube ?? elige(.04, .1); usadaOrto = !!o.orto; cam = usadaOrto ? orto : pers; const a = (o.az ?? 30) * G, e = (o.el ?? 25) * G, c = o.cabe ?? 10; let d;
    if (usadaOrto) { const k = c * Math.max(1, H / W), kw = k * W / H; Object.assign(orto, { left: -kw, right: kw, top: k, bottom: -k }); d = 200; } else { pers.fov = o.fov ?? 30; const fv = pers.fov * G / 2, fh = Math.atan(Math.tan(fv) * W / H); d = c / Math.sin(Math.min(fv, fh)); }
    if (o.desde) { cam.position.set(...o.desde); d = cam.position.distanceTo(p1.set(...mi)); } else cam.position.set(mi[0] + Math.sin(a) * Math.cos(e) * d, mi[1] + Math.sin(e) * d, mi[2] + Math.cos(a) * Math.cos(e) * d); cam.up.set(0, 1, 0); cam.lookAt(...mi); if (o.giro) cam.rotateZ(o.giro * G);
    if (!usadaOrto) { cam.near = Math.max(.05, d * .02); cam.far = Math.max(60, d * 12); } cam.setViewOffset(W, H, -(o.lado ?? 0) * W, sube * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); foco = d; M.distancia = d; };
  /** Punto del espacio → [x, y, delante (true/false)] en píxeles de pantalla, para poner rótulos. */
  M.punto = (x, y, z) => { p1.set(x, y, z).applyMatrix4(pila.at(-1)).project(cam); return [(p1.x + 1) / 2 * W, (1 - p1.y) / 2 * H, p1.z < 1]; };
  /** Desenfoque de lo que no está a la distancia de «mira» (con foto: true). 0 = todo nítido, 1 = normal, 3 = juguete. */
  let ap = cfg.desenfoque ?? 0; M.desenfoque = (k) => { ap = k; };
  /** Dibuja la maqueta en el lienzo del taller. Lo que dibujes después con el taller queda encima. */
  M.fotograma = (fn, o = {}) => {
    turno++; nf = 0; for (const p of montones.values()) p.n = 0; ap = cfg.desenfoque ?? 0; cielo(o.cielo ?? cfg.cielo ?? '#cfe3ee'); luz(o); const nb = o.niebla ?? cfg.niebla; if (nb) { escena.fog ??= new THREE.Fog('#fff', 1, 100); escena.fog.color.set(K.color(nb[0])); const kf = elige(1, 1.7); escena.fog.near = nb[1] * kf; escena.fog.far = nb[2] * kf; } M.camara({}); fn();
    for (let i = nf; i < focos.length; i++) focos[i].intensity = 0; for (const p of montones.values()) { p.z.count = p.n; p.z.visible = p.n > 0; p.z.instanceMatrix.needsUpdate = true; p.z.instanceColor.needsUpdate = true; } for (const p of lams.values()) p.m.visible = p.visto === turno;
    escena.updateMatrixWorld();
    if (cfg.contorno) { r.outputColorSpace = THREE.LinearSRGBColorSpace; bor ??= [makeOutline(r, escena, pers, Math.round(W * SS), Math.round(H * SS), { ink: K.color(cfg.contorno) }), makeOutline(r, escena, orto, Math.round(W * SS), Math.round(H * SS), { ink: K.color(cfg.contorno) })]; const b = bor[usadaOrto ? 1 : 0], u = b.uniforms; u.negro.value = 1; u.rD.value = (cfg.grosor ?? 1.8) * SS; u.rN.value = (cfg.grosor ?? 1.8) * .7 * SS; b.render(); }
    else if (cfg.foto !== false && !usadaOrto) { const k = Math.max(.3, foco / 60); post ??= makePost(r, escena, pers, Math.round(W * SS), Math.round(H * SS), { ssaa: 1, ao: true, aoRadius: cfg.ao ?? .8, aoThickness: 1, aoScale: 1.6, aoAmt: .7 }); Object.assign(post.bloom, { strength: cfg.brillo ?? .12, radius: .55, threshold: cfg.umbral ?? 1 }); post.dof.focus = foco; post.dof.aper = ap * foco * 14 * SS; post.dof.maxCoc = 26; post.vig.uniforms.amt.value = cfg.vineta ?? .2; post.composer.render(); }
    else r.render(escena, cam);
    K.pantalla(() => { K.c.imageSmoothingQuality = 'high'; K.c.drawImage(r.domElement, 0, 0, W, H); });
  };
  /** Persona de juguete de pie en (x, y, z): muñeco('…'). Alto en unidades. o: { ropa, pantalon, piel, pelo, giro, anda, brazos: 'baja' | 'arriba' | 'senala', cuadrado } */
  M.muneco = (x, y, z, h, o = {}) => M.en(x, y, z, { giro: o.giro, escala: h / 10 }, () => { const s = o.anda !== undefined ? Math.sin(o.anda) * 28 : 0, B = o.cuadrado ? M.redonda : (a, b, c, w, hh, d, q, p) => M.redonda(a, b, c, w, hh, d, q, { radio: .3, ...p }), mt = o.materia, z1 = { materia: mt };
    for (const k of [-1, 1]) M.en(k * .85, 4, 0, { gx: s * k }, () => { B(0, -4, 0, 1.4, 4, 1.6, o.pantalon ?? 'azul', z1); B(0, -4, .3, 1.5, .8, 2.3, o.zapatos ?? 'tinta', z1); }); B(0, 3.8, 0, 3.6, 3.6, 2.1, o.ropa ?? 'rojo', z1); const b = { baja: [0, 0], arriba: [180, 180], senala: [0, -90] }[o.brazos ?? 'baja']; for (const k of [-1, 1]) M.en(k * 2.3, 7.1, 0, { gx: -s * k * .8 + (b[k < 0 ? 0 : 1]), gz: k * 6 }, () => { B(0, -3, 0, 1.1, 3.3, 1.3, o.ropa ?? 'rojo', z1); B(0, -3.7, 0, 1, 1, 1.1, o.piel ?? 'piel', z1); });
    if (o.cuadrado) M.redonda(0, 7.5, 0, 2.7, 2.6, 2.6, o.piel ?? 'piel', { radio: .1, ...z1 }); else M.esfera(0, 8.8, 0, 3, 3, 2.9, o.piel ?? 'piel', z1); if (o.pelo !== false) { if (o.cuadrado) M.redonda(0, 9.2, -.12, 2.95, 1.1, 2.8, o.pelo ?? 'pelo', z1); else M.esfera(0, 9.25, -.3, 3.2, 2.7, 2.9, o.pelo ?? 'pelo', z1); } for (const k of [-1, 1]) M.esfera(k * .55, o.cuadrado ? 8.7 : 8.75, o.cuadrado ? 1.3 : 1.42, .32, .42, .2, 'tinta', { materia: 'plastico' }); o.lleva?.(); });
  return M;
}
