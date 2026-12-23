// Escena 3D común (three.js) para Despiece 3D, Mecanismo a color y Corte lineal. Unidad libre: piensa en un objeto de unos 100 de ancho.
// Y es arriba. modo: 'estudio' (materiales reales, luz de foto) · 'color' (tinta plana con contorno del mismo color) · 'linea' (blanco con contorno negro).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CALIDAD, H, V, W, clamp, elige, eo, lienzo, medir, rotular, seg, ss } from './base.js';
import { makePost } from './acabado.js';
import { makeOutline } from './contorno.js';
import * as Eng from './engranajes.js';
export { THREE, Eng };

export function escena3d({ modo, fondo, tinta = '#25282D', texto = '#25282D', suave = '#7A756D', acento = '#E8472A', fuente = 'Inter, "Segoe UI", sans-serif', mono = '"IBM Plex Mono", Consolas, monospace' }) {
  const foto = modo === 'estudio', SS = CALIDAD === 'alta' ? 2 : 1;
  THREE.ColorManagement.enabled = foto;
  const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.setPixelRatio(SS); r.setSize(W, H);
  document.getElementById('escena').append(r.domElement);
  const mundo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 5, 4000), objeto = new THREE.Group(); mundo.add(objeto);
  let post, borde, suelo; const luzVista = new THREE.Vector3(), LUZ = new THREE.Vector3(-0.55, 1, 0.45).normalize();
  if (foto) {
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const p = new THREE.PMREMGenerator(r); mundo.environment = p.fromScene(new RoomEnvironment(), 0.03).texture; mundo.environmentIntensity = 0.42;
    const c = document.createElement('canvas'); c.width = 480; c.height = 480 * H / W; const g = c.getContext('2d'), gr = g.createRadialGradient(c.width * .47, c.height * .42, 10, c.width / 2, c.height / 2, Math.max(c.width, c.height) * .72);
    gr.addColorStop(0, fondo[0]); gr.addColorStop(1, fondo[1]); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); mundo.background = new THREE.CanvasTexture(c); mundo.background.colorSpace = THREE.SRGBColorSpace;
    mundo.fog = new THREE.Fog(fondo[1], 500, 2000);
    const luz = (color, i, x, y, z, sombra) => { const l = new THREE.DirectionalLight(color, i); l.position.set(x, y, z); if (sombra) { l.castShadow = true; l.shadow.mapSize.set(4096, 4096); Object.assign(l.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 900 }); l.shadow.bias = -.0004; l.shadow.normalBias = .4; l.shadow.radius = 6; } mundo.add(l); };
    luz('#fff1df', 2.7, -150, 260, 130, true); luz('#9db8ff', 1.5, 200, 90, -170); luz('#ffffff', .5, 60, 40, 240);
    post = makePost(r, mundo, cam, W, H, { ssaa: SS, ao: true, aoRadius: 5, aoThickness: 4, aoScale: 1.5, aoAmt: .75 });
    Object.assign(post.bloom, { strength: .25, radius: .5, threshold: 1.4 }); post.dof.aper = 0; post.vig.uniforms.amt.value = .3; post.vig.uniforms.contrast.value = .08;
  } else {
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(new THREE.Color(fondo), 1); borde = makeOutline(r, mundo, cam, W * SS, H * SS, { ink: tinta });
    const u = borde.uniforms; u.rD.value = (modo === 'linea' ? 1.5 : 1.35) * SS; u.rN.value = .85 * SS; u.negro.value = modo === 'linea' ? 1 : 0;
  }
  const capa = lienzo();

  // ---------- materiales y piezas ----------
  const VS = `#include <clipping_planes_pars_vertex>
    varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
    }`;
  const FS = `#include <clipping_planes_pars_fragment>
    uniform vec3 col, Ld, corte; uniform float linea, alfa, paso; varying vec3 vN;
    void main(){
    #include <clipping_planes_fragment>
      if (!gl_FrontFacing) { float h = mod(gl_FragCoord.x + gl_FragCoord.y, 9. * paso); gl_FragColor = vec4(mix(corte, col * .55, step(h, 1.8 * paso)), alfa); return; }
      float d = dot(normalize(vN), Ld), lit = smoothstep(.02, .30, d), deep = smoothstep(-.55, -.05, d);
      vec3 sombra = col * mix(vec3(.80, .80, .86), vec3(.90, .90, .895), linea) * mix(.90, 1., deep);
      vec3 c = mix(sombra, col, lit); c = mix(c, min(col * 1.04 + .015, vec3(1.)), smoothstep(.85, .97, d) * .6); gl_FragColor = vec4(c, alfa);
    }`;
  /** Material: { color, metal 0–1, rugoso 0–1, brillo (color emisivo), fuerza, cristal }. En «color» y «linea» solo cuenta el color. */
  function material(o = {}) {
    if (foto) return new (o.cristal ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: o.color ?? '#d9d6cf', metalness: o.metal ?? 0, roughness: o.rugoso ?? .5, emissive: o.brillo ?? '#000', emissiveIntensity: o.brillo ? o.fuerza ?? 1.5 : 0, side: THREE.DoubleSide,
      ...(o.cristal ? { transparent: true, opacity: .28, roughness: o.rugoso ?? .06, clearcoat: 1 } : {}) });
    const base = new THREE.Color(o.color ?? (modo === 'linea' ? '#FBFAF6' : '#DDD8CF'));
    return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, clipping: true, uniforms: { col: { value: base }, Ld: { value: luzVista }, corte: { value: new THREE.Color(o.interior ?? '#F4EFE4') }, linea: { value: modo === 'linea' ? 1 : 0 }, alfa: { value: 1 }, paso: { value: SS } } });
  }
  /** Añade una pieza: pieza(geometría, { color…, x, y, z, rx, ry, rz, en: grupo }). Devuelve la malla (muévela con .position, .rotation, .visible). */
  function pieza(geo, o = {}) {
    const m = new THREE.Mesh(geo, o.material ?? material(o)); m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); m.castShadow = !o.cristal; m.receiveShadow = true; (o.en ?? objeto).add(m); return m;
  }
  function grupo(o = {}) { const g = new THREE.Group(); g.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); (o.en ?? objeto).add(g); return g; }
  const _a = new THREE.Color(), _b = new THREE.Color();
  /** Color de una pieza mezclado de a → b con k (0–1). */
  function tenir(m, a, b, k) { _a.set(a).lerp(_b.set(b), clamp(k)); (foto ? m.material.color : m.material.uniforms.col.value).copy(_a); }
  /** Corta el modelo y deja ver el interior: corte('x', 10) quita lo que pasa de x = 10; corte(null) lo cierra. Las caras cortadas salen rayadas. */
  function corte(eje, valor = 0, lado = 1) { r.clippingPlanes = eje ? [new THREE.Plane(new THREE.Vector3(...['x', 'y', 'z'].map((e) => (e === eje ? -lado : 0))), valor * lado)] : []; }
  /** Suelo a la altura y (solo «estudio»). */
  function ponerSuelo(y, color = '#111214') { if (!foto) return; suelo ??= pieza(new THREE.CircleGeometry(9000, 64), { color, rugoso: .72, en: mundo, rx: -Math.PI / 2 }); suelo.position.y = y; suelo.castShadow = false; }

  // ---------- cámara ----------
  /** camara({ mira: [x,y,z], az, el (grados), radio: lo que debe caber alrededor de «mira», sube: 0–.2 desplaza la imagen hacia arriba }). Vale igual en 16:9 y 9:16. */
  function camara({ mira = [0, 0, 0], az = 35, el = 28, radio = 80, sube = elige(.05, .12), lado = 0, giro = 0 }) {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, fv = cam.fov * Math.PI / 360, fh = Math.atan(Math.tan(fv) * W / H), d = radio / Math.sin(Math.min(fv, fh)) * elige(1.02, .96);
    cam.position.set(mira[0] + Math.sin(a) * Math.cos(e) * d, mira[1] + Math.sin(e) * d, mira[2] + Math.cos(a) * Math.cos(e) * d); cam.up.set(0, 1, 0); cam.lookAt(...mira); if (giro) cam.rotateZ(giro * Math.PI / 180);
    cam.near = Math.max(1, d * .05); cam.far = d * 6; cam.setViewOffset(W, H, -lado * W, sube * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (post) { post.dof.focus = d; mundo.fog.near = d * 1.25; mundo.fog.far = d * 4; }
  }
  /** Punto 3D (o malla) → píxeles de pantalla. */
  function pantalla(p) { const v = p.isObject3D ? p.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(...p); v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  // ---------- rótulos ----------
  /**
   * Etiqueta con línea guía: etiqueta(punto, 'Título', { a (0–1 entrada), x, y (dónde va el texto, en píxeles), detalle, num, color, size }).
   * El texto sale hacia el lado contrario al objeto y nunca se corta por el borde.
   */
  function etiqueta(p, titulo, o = {}) {
    const a = clamp(o.a ?? 1); if (!a) return; const [px, py] = pantalla(p), size = o.size ?? elige(32, 38), g = capa, izq = o.x < px, det = o.detalle ? size * .72 : 0;
    const ancho = Math.max(medir(g, titulo, size, fuente, 600), o.detalle ? medir(g, o.detalle, det, mono, 400) : 0), x = izq ? clamp(o.x, ancho + elige(60, 46), W - 40) : clamp(o.x, 40, W - ancho - elige(60, 46)), y = o.y;
    const k = eo(seg(a, 0, .5)), fx = x + (izq ? 14 : -14), qx = fx + (izq ? 34 : -34); g.save(); g.strokeStyle = o.linea ?? suave; g.lineWidth = 2; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(px, py); const L1 = Math.hypot(qx - px, y - 9 - py), L = L1 + 34, d = L * k, u = Math.min(1, d / (L1 || 1)); g.lineTo(px + (qx - px) * u, py + (y - 9 - py) * u); if (d > L1) g.lineTo(qx + (fx - qx) * (d - L1) / 34, y - 9); g.stroke();
    g.beginPath(); g.arc(px, py, 6 * eo(seg(a, 0, .25)), 0, 7); g.fillStyle = o.color ?? acento; g.fill(); g.restore();
    const u2 = seg(a, .4, 1), al = izq ? 'right' : 'left';
    if (o.num) rotular(g, o.num, x, y - size * 1.02, { size: size * .55, font: mono, peso: 400, color: o.color ?? acento, align: al, u: u2 });
    const halo = foto ? 'rgba(12,13,15,.55)' : fondo; rotular(g, titulo, x, y, { size, font: fuente, color: texto, align: al, u: u2, halo }); if (o.detalle) rotular(g, o.detalle, x, y + size * .98, { halo, size: det, font: mono, peso: 400, color: suave, align: al, u: u2 });
  }
  /** Titular grande en pantalla. o: x, y, size, max, a, color, align, detalle. Pon *asteriscos* para el color de acento. */
  function titular(s, o = {}) {
    const a = clamp(o.a ?? 1), size = o.size ?? elige(74, 84), x = o.x ?? elige(110, 70), y = o.y ?? elige(170, 250), max = o.max ?? elige(900, 940), g = capa; if (!a) return;
    let ac = false; const ls = [[]]; g.save(); g.font = `${o.peso ?? 800} ${size}px ${fuente}`; g.letterSpacing = `${-size * .02}px`; const esp = g.measureText(' ').width; let w = 0;
    for (const p of s.split(/(\s+)/)) { if (!p.trim()) { if (p.includes('\n')) { ls.push([]); w = 0; } continue; } if (p.startsWith('*')) ac = true; const t = p.replaceAll('*', ''), q = g.measureText(t).width; if (w && w + q > max) { ls.push([]); w = 0; } ls.at(-1).push({ t, x: w, q, ac }); w += q + esp; if (p.endsWith('*')) ac = false; }
    g.restore(); ls.forEach((l, i) => { const an = l.length ? l.at(-1).x + l.at(-1).q : 0, x0 = x - (o.align === 'center' ? an / 2 : o.align === 'right' ? an : 0); l.forEach((p) => rotular(g, p.t, x0 + p.x, y + i * size * 1.12, { size, font: fuente, peso: o.peso ?? 800, color: p.ac ? acento : o.color ?? texto, tracking: -size * .02, u: seg(a * ls.length, i + p.x / (an || 1) * .7, i + p.x / (an || 1) * .7 + .3) })); });
    if (o.detalle) rotular(g, o.detalle, x, y + ls.length * size * 1.12 - size * .3, { size: size * .4, font: fuente, peso: 400, color: suave, max, u: seg(a, .5, 1), align: o.align });
  }
  /** Número grande con unidad y explicación: dato('4.800', '×', 'vueltas por hora', { a, x, y }). */
  function dato(n, unidad, que, o = {}) {
    const a = clamp(o.a ?? 1), size = o.size ?? elige(130, 170), x = o.x ?? elige(110, 70), y = o.y ?? elige(700, 1180), q = rotular(capa, n, x, y, { size, font: fuente, peso: 800, color: o.color ?? texto, u: a, tracking: -size * .03 });
    rotular(capa, unidad, x + q.ancho + 14, y, { size: size * .5, font: fuente, peso: 400, color: suave, u: seg(a, .3, .8) }); rotular(capa, que, x, y + size * .42, { size: size * .27, font: fuente, peso: 400, color: suave, u: seg(a, .4, 1), max: elige(620, 900) });
  }

  // ---------- fotograma ----------
  function empezar() { capa.setTransform(1, 0, 0, 1, 0, 0); capa.clearRect(0, 0, W, H); corte(null); if (post) { post.dof.aper = 0; post.dof.focus = 300; } }
  function acabar() { luzVista.copy(LUZ).transformDirection(cam.matrixWorldInverse); mundo.updateMatrixWorld(); post ? post.composer.render() : borde.render(); }
  /** Desenfoque de lo que no está a la distancia de «mira» (solo «estudio»): 0 = todo nítido; 6 000–20 000 = suave a fuerte. */
  function desenfoque(k) { if (post) post.dof.aper = k; }

  // ---------- formas ----------
  const v2 = (ps) => ps.map(([x, y]) => new THREE.Vector2(x, y));
  const forma = {
    caja: (w, h, d, radio = 1.2) => new RoundedBoxGeometry(w, h, d, 4, Math.min(radio, w / 2.01, h / 2.01, d / 2.01)),
    cilindro: (radio, h, arriba = radio) => new THREE.CylinderGeometry(arriba, radio, h, 72),
    /** Tubo hueco vertical. */
    aro: (fuera, dentro, h) => Eng.slab(Eng.circle(fuera, 120), [Eng.circle(dentro, 120)], h, Math.min(.4, h * .1)),
    esfera: (radio) => new THREE.SphereGeometry(radio, 64, 40),
    /** Placa tumbada (y = 0 a h) con contorno [[x,z]…] y agujeros opcionales. */
    placa: (contorno, h, agujeros = []) => Eng.slab(contorno, agujeros, h, Math.min(.35, h * .2)),
    /** Contorno de rectángulo redondeado para «placa». */
    rect: (w, d, radio = 4, cx = 0, cy = 0) => { const p = [], q = [[w / 2 - radio, d / 2 - radio, 0], [-w / 2 + radio, d / 2 - radio, 1], [-w / 2 + radio, -d / 2 + radio, 2], [w / 2 - radio, -d / 2 + radio, 3]]; for (const [x, y, k] of q) for (let i = 0; i <= 10; i++) { const a = (k + i / 10) * Math.PI / 2; p.push([cx + x + Math.cos(a) * radio, cy + y + Math.sin(a) * radio]); } return p; },
    /** Pieza de revolución: perfil [[radio, altura]…] de abajo arriba. */
    torno: (perfil) => { let a = 0; perfil.forEach((p, i) => { const q = perfil[(i + 1) % perfil.length]; a += p[0] * q[1] - q[0] * p[1]; }); return new THREE.LatheGeometry(v2(a < 0 ? [...perfil].reverse() : perfil), 96); },
    /** Cable o tubería por puntos 3D. */
    tubo: (puntos, radio = 1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p))), Math.max(40, puntos.length * 16), radio, 16),
    muelle: (radio, h, vueltas = 7, grosor = 1) => new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = t * vueltas * 2 * Math.PI; return v.set(Math.cos(a) * radio, t * h, Math.sin(a) * radio); } })(), vueltas * 40, grosor, 12),
    /** Rueda dentada tumbada: dientes, módulo (diámetro = dientes × módulo), grosor y radios. Dos ruedas engranan con el mismo módulo a distancia módulo × (z1 + z2) / 2. */
    engranaje: (dientes, modulo, h, radios = 5) => { const g = Eng.involute(dientes, modulo, { steps: 4 }), cubo = Math.max(modulo * 1.6, g.rf * .22), llanta = g.rf - Math.max(modulo * 1.1, g.rf * .1); return Eng.slab(g.pts, radios && llanta > cubo * 1.6 ? Eng.windows(radios, cubo, llanta, Math.max(modulo * .55, g.rf * .05)) : [], h, Math.min(.25, h * .15)); },
    espiral: (r0, r1, vueltas, grosor, h) => Eng.spiralStrip((th) => r0 + (r1 - r0) * th / (vueltas * 2 * Math.PI), vueltas, grosor, h, 90),
  };
  return { THREE, r, mundo, cam, objeto, capa, material, pieza, grupo, tenir, corte, suelo: ponerSuelo, camara, pantalla, etiqueta, titular, dato, empezar, acabar, desenfoque, forma, ss, V };
}
/** Fase para que la rueda B engrane con A: giroB = engranar(giroA, dientesA, dientesB, ángulo de A hacia B en radianes, visto desde arriba). */
export function engranar(giroA, za, zb, ang = 0) { return Math.PI + ang + Math.PI / zb - (giroA - ang) * za / zb; }
