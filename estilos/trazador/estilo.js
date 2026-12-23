// Trazador: una pluma mecánica dibuja sobre papel real en 3D. Coordenadas del papel en mm (HOJA), y hacia abajo.
// Cada trazo dice cuándo empieza y acaba (a, b en segundos); la pluma va sola de uno a otro.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CALIDAD, H, W, azar, clamp, eio, elige, lerp, lienzo, rotular, seg, ss } from './base.js';
export * from './base.js';
export const HOJA = elige([480, 270], [270, 480]);
export const TINTA = { negra: '#1b1b20', roja: '#c8261c', parda: '#7d4220', azul: '#1f4f96', gris: '#7f7c76', verde: '#2f6b45' };
export const MANO = '"Architects Daughter", "Segoe UI", sans-serif', TECNICA = 'Jost, "Segoe UI", sans-serif';
const K = CALIDAD === 'alta' ? 8 : 5, papel = document.createElement('canvas'); papel.width = HOJA[0] * K; papel.height = HOJA[1] * K; const p = papel.getContext('2d');
const SS = CALIDAD === 'alta' ? 1.5 : 1, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(SS); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; document.getElementById('escena').append(r.domElement);
export const capa = lienzo();
const mundo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 5, 4000); mundo.background = new THREE.Color('#33281f'); mundo.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; mundo.environmentIntensity = .16;
const sol = new THREE.DirectionalLight('#fff0da', 1.75); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.radius = 5; sol.shadow.bias = -.0006; mundo.add(sol, sol.target); mundo.add(new THREE.HemisphereLight('#fff6e8', '#7a6248', .85));
const tex = new THREE.CanvasTexture(papel); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = r.capabilities.getMaxAnisotropy();
const hoja = new THREE.Mesh(new THREE.PlaneGeometry(HOJA[0], HOJA[1]), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 })); hoja.rotation.x = -Math.PI / 2; hoja.receiveShadow = true; mundo.add(hoja);
const mesa = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: '#4a382a', roughness: .8 })); mesa.rotation.x = -Math.PI / 2; mesa.position.y = -1; mesa.receiveShadow = true; mundo.add(mesa);
// pluma y su soporte (diseño propio: cuerpo del color de la tinta, abrazadera negra y barra)
const pluma = new THREE.Group(), cuerpo = new THREE.MeshStandardMaterial({ color: '#c8261c', roughness: .35 }), negro = new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: .5 }), acero = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: .25, metalness: .9 });
const poner = (g, m, y, x = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; pluma.add(q); return q; };
poner(new THREE.CylinderGeometry(1.1, .22, 5, 24), acero, 2.5); poner(new THREE.CylinderGeometry(4, 1.3, 9, 40), cuerpo, 9.5); poner(new THREE.CylinderGeometry(4, 4, 44, 40), cuerpo, 36); poner(new THREE.CylinderGeometry(3.2, 4, 4, 40), negro, 60); poner(new THREE.BoxGeometry(17, 15, 15), negro, 34, 0, -3); poner(new THREE.CylinderGeometry(1.8, 1.8, 14, 20), acero, 46, 6, -6);
const barra = poner(new THREE.BoxGeometry(9, 7, 900), negro, 42, 0, -456); mundo.add(pluma);

let trazos = [], quieta = null;
const largo = (q) => { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return L; };
export function empezar(t) { trazos = []; quieta = null; empezar.t = t; capa.setTransform(1, 0, 0, 1, 0, 0); capa.clearRect(0, 0, W, H); camara({}); }
/** Trazo de pluma: trazar([[x, y]…], { a, b (segundos), tinta: 'negra'|'roja'|…, w (mm), cerrado, pluma: false = sale solo sin que vaya la pluma }). Sin a/b ya está dibujado. */
export function trazar(pts, o = {}) { if (pts.length > 1) trazos.push({ pts: o.cerrado ? [...pts, pts[0]] : pts, w: .5, tinta: 'negra', a: -2, b: -1, ...o }); }
/** Texto escrito letra a letra: escribir('Meta', x, y, tamaño en mm, { a, b, tinta, align, font }). */
export function escribir(s, x, y, size, o = {}) { p.font = `${o.peso ?? 400} ${size}px ${o.font ?? MANO}`; const an = p.measureText(s).width, x0 = x - (o.align === 'center' ? an / 2 : o.align === 'right' ? an : 0); trazos.push({ texto: s, x: x0, y, size, an, tinta: 'negra', a: -2, b: -1, ...o }); return an; }
/** Reparte muchos trazos entre a y b según su longitud: enSerie([[…pts], …], a, b, { tinta, w }). */
export function enSerie(lista, a, b, o = {}) { const L = lista.map((q) => largo(q) + 6), S = L.reduce((x, y) => x + y, 0) || 1; let t = a; lista.forEach((q, i) => { const d = (b - a) * L[i] / S; trazar(q, { ...o, a: t, b: t + d * .92 }); t += d; }); }
/** Relleno rayado dentro de un polígono: devuelve trazos para enSerie. */
export function rayado(pol, sep = 3, ang = Math.PI / 4) { const c = Math.cos(ang), s = Math.sin(ang), R = pol.map(([x, y]) => [x * c + y * s, -x * s + y * c]), ys = R.map((q) => q[1]), out = []; let n = 0; for (let y = Math.min(...ys) + sep / 2; y < Math.max(...ys); y += sep) { const xs = []; R.forEach((q, i) => { const k = R[(i + 1) % R.length]; if ((q[1] > y) !== (k[1] > y)) xs.push(q[0] + (y - q[1]) / (k[1] - q[1]) * (k[0] - q[0])); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const l = [[xs[i], y], [xs[i + 1], y]].map(([X, Y]) => [X * c - Y * s, X * s + Y * c]); out.push(n++ % 2 ? l.reverse() : l); } } return out; }
export const circulo = (x, y, rad, n = 60, a0 = -Math.PI / 2) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(a0 + i / n * 6.2832) * rad, y + Math.sin(a0 + i / n * 6.2832) * rad]);
/** Curvas de nivel de altura(x, y) en el rectángulo [x0, y0, x1, y1]: devuelve [{ nivel, pts }…] ya unidas. Calcúlalas UNA vez, fuera de dibujar. */
export function curvas(altura, [x0, y0, x1, y1], niveles, paso = 3) {
  const nx = Math.ceil((x1 - x0) / paso), ny = Math.ceil((y1 - y0) / paso), V = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V.push(altura(x0 + i * paso, y0 + j * paso)); const v = (i, j) => V[j * (nx + 1) + i], out = [];
  for (const n of niveles) {
    const mapa = new Map(), une = (A, B) => { for (const [a, b] of [[A, B], [B, A]]) { if (!mapa.has(a.k)) mapa.set(a.k, { p: a.p, v: [] }); mapa.get(a.k).v.push(b.k); } };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = [], bor = (i1, j1, i2, j2) => { const a = v(i1, j1), b = v(i2, j2); if ((a > n) !== (b > n)) { const f = (n - a) / (b - a); e.push({ k: `${i1},${j1},${i2},${j2}`, p: [x0 + (i1 + (i2 - i1) * f) * paso, y0 + (j1 + (j2 - j1) * f) * paso] }); } }; bor(i, j, i + 1, j); bor(i + 1, j, i + 1, j + 1); bor(i, j + 1, i + 1, j + 1); bor(i, j, i, j + 1); if (e.length === 2) une(e[0], e[1]); else if (e.length === 4) { une(e[0], e[1]); une(e[2], e[3]); } }
    const visto = new Set(), seguir = (k) => { const c = []; while (k && !visto.has(k)) { visto.add(k); c.push(mapa.get(k).p); k = mapa.get(k).v.find((q) => !visto.has(q)); } return c; };
    for (const pasada of [1, 2]) for (const [k, q] of mapa) if (!visto.has(k) && (pasada === 2 || q.v.length === 1)) { const c = seguir(k); if (pasada === 2 && c.length > 3) c.push(c[0]); if (c.length > 4) out.push({ nivel: n, pts: c }); }
  } return out;
}
/** Cámara: camara({ x, y: punto del papel que mira, ancho: mm que caben, inclina (0 = cenital, 60 = rasante), giro (grados) }). Sin datos: hoja entera desde arriba. */
export function camara({ x = HOJA[0] / 2, y = HOJA[1] / 2, ancho = HOJA[0] * 1.06, inclina = 0, giro = 0, sube = elige(.03, .05) }) { const d = ancho / 2 / Math.tan(cam.fov * Math.PI / 360) * H / W, i = inclina * Math.PI / 180, q = giro * Math.PI / 180, X = x - HOJA[0] / 2, Z = y - HOJA[1] / 2; cam.up.set(-Math.sin(q), 0, -Math.cos(q)).multiplyScalar(i < .01 ? 1 : 0).add(new THREE.Vector3(0, i < .01 ? 0 : 1, 0)); cam.position.set(X + Math.sin(q) * Math.sin(i) * d, Math.cos(i) * d, Z + Math.cos(q) * Math.sin(i) * d); cam.lookAt(X, 0, Z); cam.setViewOffset(W, H, 0, sube * H, W, H); cam.updateProjectionMatrix(); sol.position.set(X - 190, 330, Z + 40); sol.target.position.set(X, 0, Z); const s = Math.max(90, ancho * .75); Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: 1200 }); sol.shadow.camera.updateProjectionMatrix(); }
/** Deja la pluma quieta en un punto cuando no dibuja (si no, se aparca fuera). */
export function esperar(x, y) { quieta = [x, y]; }
/** Dónde está la punta: { x, y, baja, tinta }. Útil para que la cámara la siga (llámala después de declarar los trazos). */
export function punta(t = empezar.t) {
  const S = trazos.filter((q) => q.pluma !== false && q.b > q.a && q.a >= 0).sort((a, b) => a.a - b.a), fuera = [HOJA[0] + 40, -30], fin = (q, u) => { if (q.texto) return [q.x + q.an * u, q.y - q.size * (.32 + .3 * Math.sin(u * q.texto.length * 5.5))]; let d = largo(q.pts) * u; for (let i = 1; i < q.pts.length; i++) { const A = q.pts[i - 1], B = q.pts[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (d <= l) return [lerp(A[0], B[0], d / (l || 1)), lerp(A[1], B[1], d / (l || 1))]; d -= l; } return q.pts.at(-1); };
  const i = S.findLastIndex((q) => q.a <= t), q = S[i], s = S[i + 1]; if (q && t <= q.b) { const [x, y] = fin(q, seg(t, q.a, q.b)); return { x, y, baja: 1, tinta: q.tinta }; }
  const A = q ? fin(q, 1) : fuera, B = s ? fin(s, 0) : quieta ?? fuera, t0 = q ? q.b : (s ? s.a - .7 : 0), t1 = s ? s.a : t0 + 1, ini = Math.max(t0, t1 - .8), u = eio(seg(t, s ? ini : t0, t1)); return { x: lerp(A[0], B[0], u), y: lerp(A[1], B[1], u), baja: 1 - clamp(4 * u * (1 - u) * 1.6 + (B === fuera ? u : 0) + (q ? 0 : 1 - u)), tinta: u > .5 && s ? s.tinta : q?.tinta ?? 'negra' };
}
let fondo;
function hojaLimpia() { fondo = document.createElement('canvas'); fondo.width = papel.width; fondo.height = papel.height; const c = fondo.getContext('2d'), q = azar(5); c.fillStyle = '#ecdcc0'; c.fillRect(0, 0, fondo.width, fondo.height); for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${q() > .5 ? '120,90,55' : '255,250,238'},${.03 + q() * .05})`; const x = q() * fondo.width, y = q() * fondo.height, l = 3 + q() * 22; c.save(); c.translate(x, y); c.rotate(q() * 6.3); c.fillRect(0, 0, l, 1 + q() * 1.4); c.restore(); } }
export function acabar(t) {
  if (!fondo) hojaLimpia(); p.setTransform(1, 0, 0, 1, 0, 0); p.drawImage(fondo, 0, 0); p.setTransform(K, 0, 0, K, 0, 0); p.lineJoin = p.lineCap = 'round'; p.globalCompositeOperation = 'multiply';
  for (const q of trazos) { const u = seg(t, q.a, q.b); if (t < q.a) continue; p.strokeStyle = p.fillStyle = TINTA[q.tinta] ?? q.tinta; p.globalAlpha = .93; if (q.texto) { p.font = `${q.peso ?? 400} ${q.size}px ${q.font ?? MANO}`; p.save(); if (u < 1) { p.beginPath(); p.rect(q.x - 2, q.y - q.size * 1.3, q.an * u + 2, q.size * 2); p.clip(); } p.fillText(q.texto, q.x, q.y); p.restore(); continue; }
    p.lineWidth = q.w; p.beginPath(); p.moveTo(...q.pts[0]); if (u >= 1) for (let i = 1; i < q.pts.length; i++) p.lineTo(...q.pts[i]); else { let d = largo(q.pts) * u; for (let i = 1; i < q.pts.length && d > 0; i++) { const A = q.pts[i - 1], B = q.pts[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]), f = Math.min(1, d / (l || 1)); p.lineTo(lerp(A[0], B[0], f), lerp(A[1], B[1], f)); d -= l; } } p.stroke(); }
  p.globalAlpha = 1; p.globalCompositeOperation = 'source-over'; tex.needsUpdate = true;
  const n = punta(t); pluma.position.set(n.x - HOJA[0] / 2, (1 - ss(n.baja)) * 7, n.y - HOJA[1] / 2); cuerpo.color.set(TINTA[n.tinta] ?? n.tinta); r.render(mundo, cam);
}
/** Rótulo limpio en pantalla (cifras o título), encima de la imagen. */
export function rotulo(s, x, y, size, o = {}) { return rotular(capa, s, x, y, { size, font: TECNICA, peso: 700, color: '#1b1b20', halo: 'rgba(236,220,192,.92)', ...o }); }
