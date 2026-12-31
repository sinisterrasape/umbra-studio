// La oficina en 3D. No decide nada: recibe la foto del servidor y coloca a cada personaje donde le toca.
import * as T from 'three';

export const ASPECTO = {
  director: { color: 0x7a5bc0, piel: 0xe8b48c, pelo: 0x6b6f78, extra: 'corbata' },
  investigador: { color: 0x3f8f7a, piel: 0xc68a62, pelo: 0x2a201b, extra: 'gafas' },
  guionista: { color: 0xd9822b, piel: 0xf0c5a2, pelo: 0x8a4b25, extra: 'mono' },
  animador: { color: 0x3d74c9, piel: 0x9b6a4a, pelo: 0x1f1a18, extra: 'cascos' },
  editor: { color: 0xc2456b, piel: 0xf0c5a2, pelo: 0x3b2a20, extra: 'melena' },
  autor: { color: 0x5c8a3a, piel: 0xe8b48c, pelo: 0xb98a4a, extra: 'gorra' },
  limpieza: { color: 0x2b93a8, piel: 0xc68a62, pelo: 0x2a201b, extra: 'panuelo' }, // sin mesa: barre el pasillo o reparte café
};
// Salas: 5 columnas de 4 × 3,7 m a cada lado de un pasillo central (z = 0).
export const SALAS = [
  { id: 'investigador', nombre: 'Investigación', x: -8, z: -2.6 }, { id: 'guionista', nombre: 'Guion', x: -4, z: -2.6 },
  { id: 'animador', nombre: 'Animación', x: 0, z: -2.6 }, { id: 'reuniones', nombre: 'Reuniones', x: 4, z: -2.6 },
  { id: 'maquina', nombre: 'Máquinas', x: 8, z: -2.6 }, { id: 'autor', nombre: 'Libros', x: -8, z: 2.6 },
  { id: 'editor', nombre: 'Entrega', x: -4, z: 2.6 }, { id: 'descanso', nombre: 'Descanso', x: 2, z: 2.6, ancho: 8 },
  { id: 'director', nombre: 'Dirección', x: 8, z: 2.6 },
];
const MESA = Object.fromEntries(SALAS.filter((s) => ASPECTO[s.id]).map((s) => [s.id, { x: s.x - 0.25, z: s.z - 0.45 }]));
const CAMARA = Math.PI * 1.25; // giro para mirar a quien mira
const SOFA = [[0.2, 2.02], [1.1, 2.02], [2, 2.02]];
const REPOSO = {
  investigador: { x: SOFA[0][0], z: SOFA[0][1], giro: Math.PI, sentado: true }, guionista: { x: SOFA[1][0], z: SOFA[1][1], giro: Math.PI, sentado: true },
  editor: { x: SOFA[2][0], z: SOFA[2][1], giro: Math.PI, sentado: true }, autor: { x: -1.25, z: 3.35, giro: -Math.PI / 2, sentado: true },
  animador: { x: 3.6, z: 2.15, giro: CAMARA, taza: true }, director: { x: 5.1, z: 2.35, giro: Math.PI * 1.1, taza: true },
};

/** Sin fondo: se ve el cristal de la página. La rueda solo acerca con Ctrl, y así la página se puede bajar. */
export function crearOficina(caja, alPulsar) {
  const ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
  caja.prepend(ren.domElement);
  const sc = new T.Scene();
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- piezas ---
  const mats = new Map();
  const mat = (c, o) => { const k = c + JSON.stringify(o ?? ''); if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color: c, roughness: 0.78, ...o })); return mats.get(k); };
  const pon = (p, g, m, x, y, z, sombra = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; p.add(o); return o; };
  const caj = (p, w, h, d, x, y, z, m, s) => pon(p, new T.BoxGeometry(w, h, d), m, x, y, z, s);
  const cil = (p, a, b, h, x, y, z, m, n = 20) => pon(p, new T.CylinderGeometry(a, b, h, n), m, x, y, z);
  const esf = (p, r, x, y, z, m) => pon(p, new T.SphereGeometry(r, 20, 14), m, x, y, z);
  const C = { madera: 0xb9865a, pata: 0x8a6242, muro: 0xfbf4e8, mesa: 0xf7efe2, silla: 0x4b6a88, oscuro: 0x2a303c };
  const piel3 = (c) => mat(c, { roughness: 0.6 });

  function planta(x, z, e = 1) {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); sc.add(g);
    cil(g, 0.2, 0.15, 0.32, 0, 0.16, 0, mat(0xffffff));
    for (let i = 0; i < 5; i++) { const a = i * 1.26, h = pon(g, new T.ConeGeometry(0.12, 0.62, 5), mat(0x5f9a5b, { flatShading: true }), Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12); h.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
  }

  const linea = new T.PlaneGeometry(1, 0.035);
  function mesa(id) {
    const a = ASPECTO[id], { x, z } = MESA[id], g = new T.Group(), q = mat(C.pata);
    g.position.set(x, 0, z); g.userData.id = id; sc.add(g);
    caj(g, 1.9, 0.09, 0.9, 0, 0.78, 0, mat(C.mesa));
    for (const [px, pz] of [[-0.85, -0.36], [0.85, -0.36], [-0.85, 0.36], [0.85, 0.36]]) caj(g, 0.07, 0.76, 0.07, px, 0.38, pz, q);
    caj(g, 0.06, 0.2, 0.06, 0, 0.92, -0.22, q); caj(g, 0.92, 0.56, 0.05, 0, 1.24, -0.24, mat(C.oscuro));
    const pantalla = pon(g, new T.PlaneGeometry(0.84, 0.48), new T.MeshStandardMaterial({ color: 0x1b2029, emissive: a.color, emissiveIntensity: 0 }), 0, 1.24, -0.21, false);
    const lineas = [0, 1, 2, 3].map((i) => { const l = new T.Mesh(linea, new T.MeshBasicMaterial({ color: 0xffffff })); l.position.set(-0.32, 1.38 - i * 0.09, -0.205); l.visible = false; g.add(l); return l; });
    caj(g, 0.62, 0.03, 0.2, 0, 0.84, 0.16, mat(0xd8dde4)); cil(g, 0.055, 0.05, 0.13, 0.78, 0.89, -0.22, mat(a.color));
    // silla
    caj(g, 0.56, 0.07, 0.52, 0, 0.5, 0.92, mat(C.silla)); caj(g, 0.54, 0.5, 0.07, 0, 0.86, 1.2, mat(C.silla)); cil(g, 0.04, 0.04, 0.45, 0, 0.25, 0.92, q); cil(g, 0.26, 0.28, 0.05, 0, 0.04, 0.92, q);
    // una carpeta por proyecto
    const carpetas = Array.from({ length: 6 }, (_, i) => { const c = caj(g, 0.3, 0.035, 0.4, 0.62, 0.845 + i * 0.045, 0.14, new T.MeshStandardMaterial({ color: a.color, roughness: 0.8 })); c.rotation.y = (i % 3 - 1) * 0.12; c.visible = false; return c; });
    return { g, pantalla, lineas, carpetas };
  }

  function personaje(id, i) {
    const a = ASPECTO[id], g = new T.Group(), cu = new T.Group(), cabeza = new T.Group();
    g.userData.id = id; sc.add(g); g.add(cu); cabeza.position.y = 1.43; cu.add(cabeza);
    const ropa = mat(a.color), piel = piel3(a.piel), pelo = mat(a.pelo), osc = mat(0x2e3542);
    pon(cu, new T.CapsuleGeometry(0.23, 0.32, 6, 16), ropa, 0, 0.86, 0);
    esf(cabeza, 0.23, 0, 0, 0, piel);
    for (const s of [-1, 1]) esf(cabeza, 0.028, s * 0.085, 0.02, -0.215, osc);
    const casco = pon(cabeza, new T.SphereGeometry(0.25, 22, 12, 0, 6.3, 0, 1.62), pelo, 0, 0.035, 0.03); casco.rotation.x = 0.38;
    if (a.extra === 'mono') esf(cabeza, 0.12, 0, 0.24, 0.13, pelo);
    if (a.extra === 'melena') caj(cabeza, 0.42, 0.42, 0.14, 0, -0.1, 0.16, pelo);
    if (a.extra === 'gorra') { cil(cabeza, 0.255, 0.262, 0.14, 0, 0.13, 0.01, ropa); caj(cabeza, 0.3, 0.03, 0.2, 0, 0.08, -0.29, ropa); }
    if (a.extra === 'panuelo') { const t = pon(cabeza, new T.SphereGeometry(0.265, 22, 10, 0, 6.3, 0, 1.35), ropa, 0, 0.045, 0.02); t.rotation.x = 0.3; esf(cabeza, 0.06, 0, 0.06, 0.28, ropa); }
    if (a.extra === 'gafas') for (const s of [-1, 1]) pon(cabeza, new T.TorusGeometry(0.06, 0.012, 6, 18), osc, s * 0.085, 0.02, -0.225);
    if (a.extra === 'cascos') { const t = pon(cabeza, new T.TorusGeometry(0.265, 0.025, 8, 24, Math.PI), osc, 0, 0.04, 0); t.rotation.y = 0; for (const s of [-1, 1]) { const o = cil(cabeza, 0.08, 0.08, 0.07, s * 0.25, 0, 0, osc); o.rotation.z = Math.PI / 2; } }
    if (a.extra === 'corbata') caj(cu, 0.08, 0.32, 0.03, 0, 0.95, -0.23, mat(0x2b2140));
    const brazos = [-1, 1].map((s) => { const h = new T.Group(); h.position.set(s * 0.27, 1.02, 0); pon(h, new T.CapsuleGeometry(0.075, 0.34, 4, 10), ropa, 0, -0.2, 0); esf(h, 0.08, 0, -0.43, 0, piel); cu.add(h); return h; });
    const taza = cil(brazos[1], 0.06, 0.05, 0.12, 0, -0.46, -0.1, mat(0xffffff)); taza.visible = false;
    const carpeta = caj(brazos[0], 0.3, 0.4, 0.04, 0.02, -0.42, -0.1, ropa); carpeta.visible = false;
    const escoba = new T.Group(); escoba.visible = false; escoba.position.set(0, 0, -0.42); cu.add(escoba);
    if (!MESA[id]) { cil(escoba, 0.02, 0.02, 1.2, 0, 0.75, 0, mat(0xa8754a), 8); caj(escoba, 0.34, 0.2, 0.1, 0, 0.12, 0, mat(0xe0b04a)); }
    const bandeja = new T.Group(); bandeja.visible = false; bandeja.position.set(0, 0.93, -0.44); cu.add(bandeja);
    const tazas = MESA[id] ? [] : [-0.13, 0, 0.13].map((x) => cil(bandeja, 0.05, 0.04, 0.1, x, 0.06, 0, mat(0xffffff)));
    if (!MESA[id]) caj(bandeja, 0.5, 0.025, 0.3, 0, 0, 0, mat(0x8a6242));
    const pie = new T.Group(), sentado = new T.Group(); cu.add(pie, sentado);
    const piernas = [-1, 1].map((s) => { const h = new T.Group(); h.position.set(s * 0.11, 0.62, 0); caj(h, 0.14, 0.62, 0.16, 0, -0.31, 0, osc); pie.add(h); return h; });
    for (const s of [-1, 1]) { caj(sentado, 0.15, 0.15, 0.5, s * 0.12, 0.5, -0.2, osc); caj(sentado, 0.13, 0.5, 0.14, s * 0.12, 0.1, -0.42, osc); }
    const aro = new T.Mesh(new T.RingGeometry(0.42, 0.53, 40), new T.MeshBasicMaterial({ color: 0xf2a51f })); aro.rotation.x = -Math.PI / 2; aro.position.y = 0.035; aro.visible = false; g.add(aro);
    return { id, i, g, cu, cabeza, brazos, taza, carpeta, escoba, bandeja, tazas, cafes: 0, rondas: 0, turno: [], invitado: 0, pie, sentado, piernas, aro, ruta: [], lugar: null, pose: 'descansa', estado: 'libre', recado: null };
  }

  // --- edificio ---
  const cielo = new T.HemisphereLight(0xffffff, 0xd8c8b4, 1.45); sc.add(cielo);
  const sol = new T.DirectionalLight(0xfff1dc, 2.5); sol.position.set(6, 14, 8); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 4; sol.shadow.bias = -0.0006;
  Object.assign(sol.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, far: 40 }); sc.add(sol);
  caj(sc, 20.6, 0.3, 9.5, 0, -0.2, 0, mat(C.madera));
  const SUELO = [0xd9a877, 0xcf9a68, 0xd9a877, 0xd2a06e, 0xb9bec7, 0xcf9a68, 0xd9a877, 0xe0b98c, 0xcf9a68];
  SALAS.forEach((s, i) => caj(sc, (s.ancho ?? 4) - 0.04, 0.1, 3.66, s.x, -0.03, s.z, mat(SUELO[i]), false));
  caj(sc, 20.04, 0.1, 1.5, 0, -0.03, 0, mat(0xe6c9a4), false);
  const mu = mat(C.muro);
  caj(sc, 20.6, 2.3, 0.14, 0, 1.1, -4.68, mu); caj(sc, 0.14, 2.3, 9.5, -10.23, 1.1, 0, mu);
  for (const x of [-6, -2, 2, 6]) caj(sc, 0.1, 0.85, 3.5, x, 0.42, -2.75, mu);
  for (const x of [-6, -2, 6]) caj(sc, 0.1, 0.85, 3.5, x, 0.42, 2.75, mu);
  for (const x of [-4.4, 0, 4]) { caj(sc, 1.7, 1.05, 0.06, x, 1.45, -4.6, mat(0xffffff), false); caj(sc, 1.54, 0.9, 0.07, x, 1.45, -4.59, mat(0xbfe0f2, { emissive: 0xbfe0f2, emissiveIntensity: 0.35 }), false); }
  for (let i = 0; i < 3; i++) caj(sc, 0.34, 0.05, 1.8, -9.96, 0.75 + i * 0.5, -2.7, mat(0xa8754a));
  for (let i = 0; i < 24; i++) caj(sc, 0.2, 0.3, 0.07, -9.94, 0.93 + (i % 3) * 0.5, -3.45 + Math.floor(i / 3) * 0.2, mat([0xc8553d, 0x3f8f7a, 0xe0b04a, 0x3d74c9, 0x7a5bc0][i % 5]));
  // libros apilados en la sala de libros
  [0xc8553d, 0xe0b04a, 0x3d74c9, 0x5c8a3a].forEach((c, i) => { caj(sc, 0.5, 0.1, 0.36, -9.6, 0.08 + i * 0.1, 1.6, mat(c)).rotation.y = i * 0.2; });
  // descanso
  const tela = mat(0xc96f4a), cojin = mat(0xd98560);
  caj(sc, 3.1, 0.34, 0.85, 1.1, 0.28, 2.02, tela); caj(sc, 3.1, 0.62, 0.22, 1.1, 0.6, 1.58, tela); for (const s of [-1, 1]) caj(sc, 0.22, 0.52, 0.85, 1.1 + s * 1.55, 0.4, 2.02, tela);
  for (const [x] of SOFA) caj(sc, 0.84, 0.1, 0.66, x, 0.48, 2.08, cojin);
  caj(sc, 0.8, 0.4, 0.8, -1.25, 0.28, 3.35, mat(0x4b6a88)); caj(sc, 0.2, 0.62, 0.8, -1.6, 0.55, 3.35, mat(0x4b6a88));
  const alfombra = cil(sc, 1.5, 1.5, 0.02, 1.1, 0.03, 3.35, mat(0xf3e3cc), 40); alfombra.castShadow = false;
  cil(sc, 0.55, 0.55, 0.06, 1.1, 0.42, 3.5, mat(C.mesa), 32); cil(sc, 0.06, 0.06, 0.4, 1.1, 0.2, 3.5, mat(C.pata)); cil(sc, 0.05, 0.045, 0.1, 1.25, 0.5, 3.4, mat(0xffffff));
  caj(sc, 1.7, 0.9, 0.5, 4.8, 0.45, 1.35, mat(0xa8754a)); caj(sc, 1.76, 0.06, 0.56, 4.8, 0.92, 1.35, mat(C.mesa)); caj(sc, 0.42, 0.5, 0.36, 5.25, 1.2, 1.33, mat(C.oscuro)); cil(sc, 0.05, 0.045, 0.1, 4.6, 1, 1.4, mat(0xffffff)); cil(sc, 0.05, 0.045, 0.1, 4.4, 1, 1.35, mat(0xffffff));
  for (const [x, z] of [[-6.4, -4.2], [9.7, 4.1], [-2.4, 4.1], [2.4, -4.2], [-9.7, 4.1]]) planta(x, z);
  // sala de reuniones: mesa redonda, cuatro sillas y pizarra
  cil(sc, 0.85, 0.85, 0.07, 4, 0.76, -2.7, mat(C.mesa), 32); cil(sc, 0.09, 0.09, 0.72, 4, 0.38, -2.7, mat(C.pata)); cil(sc, 0.4, 0.44, 0.05, 4, 0.05, -2.7, mat(C.pata));
  for (const [x, z] of [[-1.15, 0], [1.15, 0], [0, -1.1], [0, 1.1]]) { cil(sc, 0.25, 0.25, 0.08, 4 + x, 0.48, -2.7 + z, mat(C.silla)); cil(sc, 0.04, 0.04, 0.46, 4 + x, 0.23, -2.7 + z, mat(C.pata)); }
  // máquinas
  const luces = [];
  for (let i = 0; i < 3; i++) { caj(sc, 0.8, 1.75, 0.7, 7 + i * 0.95, 0.9, -4.05, mat(0x343c4d)).userData.id = 'maquina'; for (let j = 0; j < 5; j++) { const l = new T.Mesh(new T.PlaneGeometry(0.5, 0.06), new T.MeshBasicMaterial({ color: 0x3a4660 })); l.position.set(7 + i * 0.95, 0.4 + j * 0.28, -3.69); sc.add(l); luces.push(l); } }
  caj(sc, 2.4, 0.1, 0.5, 7.95, 0.72, -2.2, mat(C.mesa)); for (const s of [-1, 1]) caj(sc, 0.08, 0.7, 0.4, 7.95 + s * 1.1, 0.35, -2.2, mat(C.pata));
  caj(sc, 1.9, 0.34, 0.06, 7.95, 0.98, -2.2, mat(C.oscuro)); caj(sc, 1.7, 0.14, 0.02, 7.95, 0.98, -2.16, mat(0x495468), false);
  const barra = pon(sc, new T.BoxGeometry(1, 0.14, 0.03), new T.MeshBasicMaterial({ color: 0x35c98a }), 7.1, 0.98, -2.155, false); barra.visible = false;

  const mesas = {}, gente = {};
  Object.keys(ASPECTO).forEach((id, i) => { if (MESA[id]) mesas[id] = mesa(id); gente[id] = personaje(id, i); });

  // --- lugares y caminos (siempre por el pasillo) ---
  function lugar(id, tipo) {
    const m = MESA[id];
    if (!m && tipo !== 'reposo') { const x = { mesa: -9, vuelta: 9 }[tipo] ?? 3; return { clave: `${tipo}:${id}`, x, y: 0.03, z: 0, giro: CAMARA, via: [] }; }
    if (tipo === 'mesa') return { clave: `mesa:${id}`, x: m.x, y: 0.18, z: m.z + 0.9, giro: 0, sentado: true, via: [[m.x + 1.3, m.z + 0.95]] };
    if (tipo === 'pie') return { clave: `pie:${id}`, x: m.x + 1.3, y: 0.03, z: m.z + 1.2, giro: CAMARA, via: [] };
    if (tipo === 'visita') return { clave: `visita:${id}`, x: m.x + 1.35, y: 0.03, z: m.z + 0.7, giro: Math.PI / 2, via: [] };
    const r = REPOSO[id]; if (!r) return cafetera();
    return { clave: `reposo:${id}`, x: r.x, y: r.sentado ? 0.2 : 0.03, z: r.z, giro: r.giro, sentado: r.sentado, taza: r.taza, via: r.taza ? [[3.3, 2.35]] : [[r.x < 0 ? -0.7 : r.x, 2.8], [2.95, 2.8]] };
  }
  // --- el café de Dora: tres tazas, tres visitas y vuelta a la cafetera ---
  const cafetera = () => ({ clave: 'cafe:cafetera', x: 4.35, y: 0.03, z: 1.95, giro: 0, via: [[4.35, 2.8], [2.95, 2.8]] });
  function llevarA(q) {
    const l = q.lugar, m = MESA[q.id];
    if (/^mesa/.test(l.clave)) return { clave: `cafe:${q.id}`, x: m.x + 1.35, y: 0.03, z: m.z + 0.7, giro: Math.PI / 2, via: [] };
    const x = l.x < 0 ? -0.5 : l.x, z = 2.8; return { clave: `cafe:${q.id}`, x, y: 0.03, z, giro: Math.atan2(x - l.x, z - l.z), via: [[2.95, 2.8]] };
  }
  function repartir(p) {
    const aqui = p.lugar?.clave;
    if (p.cafes < 1 && aqui !== 'cafe:cafetera') return ir(p, cafetera());
    if (p.cafes < 1) { p.cafes = 3; p.pausa = p.turno.length || !p.rondas ? 2 : 12; return; } // entre ronda y ronda descansa
    if (!p.turno.length) { p.turno = Object.keys(MESA); p.rondas++; }
    // A quien está de pie avisando o de camino no se le molesta.
    while (p.turno.length) { const q = gente[p.turno.shift()]; if (q?.lugar && !q.ruta.length && /^(mesa|reposo)/.test(q.lugar.clave)) return ir(p, llevarA(q)); }
    p.cafes = 0; if (aqui !== 'cafe:cafetera') ir(p, cafetera()); else p.pausa = 5;
  }
  function servir(p) { const q = gente[p.lugar.clave.slice(5)]; if (!q) return; p.cafes--; p.pausa = 2; q.invitado = tt + 25; }
  const salir = (l) => { const u = [[l.x, l.z], ...l.via].at(-1); return [...l.via, [u[0], 0]]; };
  function ir(p, l) {
    const misma = p.lugar && l.clave.split(':')[1] === p.lugar.clave.split(':')[1] && !/reposo/.test(l.clave + p.lugar.clave);
    p.destino = l;
    const dentro = (y) => y.clave.startsWith('cafe') && y.via.length > 0; // de una taza a otra sin salir del descanso
    p.ruta = dentro(l) && dentro(p.lugar) ? [[p.lugar.x, 2.8], [l.x, 2.8], [l.x, l.z]] : misma ? [...p.lugar.via, ...[...l.via].reverse(), [l.x, l.z]] : [...salir(p.lugar), ...salir(l).reverse(), [l.x, l.z]];
  }
  function plantar(p, l) { p.lugar = l; p.destino = null; p.ruta = []; p.g.position.set(l.x, l.y, l.z); p.g.rotation.y = l.giro; }
  const sitio = (p, ya) => lugar(p.id, !ya && !MESA[p.id] && p.estado === 'trabaja' && p.lugar?.clave.startsWith('mesa') ? 'vuelta' : ['trabaja', 'maquina', 'vigila'].includes(p.estado) ? 'mesa' : ['espera', 'problema'].includes(p.estado) ? 'pie' : 'reposo');

  let foto = null, lento = false, ocupada = false, sombras = true;
  function decidir(p, ya) {
    if (p.ruta.length || p.pausa > 0) return;
    if (p.recado && !ya) { const l = lugar(p.recado, 'visita'); p.recado = null; p.llevando = true; ir(p, l); return; }
    p.recado = null; p.llevando = false;
    if (!MESA[p.id] && p.estado === 'libre' && p.lugar && !ya) { if (!quieto && !lento) repartir(p); return; }
    const l = sitio(p, ya);
    if (!p.lugar || ya) plantar(p, l); else if (l.clave !== p.lugar.clave) ir(p, l);
  }

  function poner(f) {
    const primera = !foto, antes = foto; foto = f; lento = f.maquina.gpu; ocupada = f.enMarcha > 0;
    const ya = primera || quieto || lento || document.hidden;
    // Relevo de verdad: el mismo proyecto pasa de un oficio a otro.
    if (antes && !ya) {
      const de = new Map(antes.agentes.flatMap((a) => a.encargos.map((e) => [e.proyectoId, a.id])));
      for (const a of f.agentes) for (const e of a.encargos) { const o = de.get(e.proyectoId); if (o && o !== a.id && gente[o] && gente[a.id] && e.estado !== 'problema') gente[o].recado = a.id; }
    }
    for (const a of f.agentes) {
      const m = mesas[a.id], p = gente[a.id];
      m?.carpetas.forEach((c, i) => { const e = a.encargos[i]; c.visible = !!e; if (e) c.material.color.setHex(e.estado === 'espera' ? 0xf2a51f : e.estado === 'problema' ? 0xd0453a : ASPECTO[a.id].color); });
      if (!p) continue;
      p.estado = a.estado; p.accion = a.accion;
      decidir(p, ya);
    }
    const t = f.maquina.corriendo.find((x) => x.avance !== null); barra.visible = !!t;
    if (t) { barra.scale.x = Math.max(0.02, 1.7 * t.avance); barra.position.x = 7.1 + barra.scale.x / 2; }
    sombras = true;
  }

  // --- posturas ---
  function posar(p, t) {
    const anda = p.ruta.length > 0, l = p.lugar, s = !anda && l?.sentado, e = p.estado, k = t * 7 + p.i * 2;
    p.pie.visible = !s; p.sentado.visible = !!s;
    const trabajando = s && l.clave.startsWith('mesa') && e === 'trabaja', esperando = !anda && l?.clave.startsWith('pie');
    p.escoba.visible = !MESA[p.id] && e === 'trabaja' && !s; p.aro.visible = esperando; p.taza.visible = !anda && (!!l?.taza || (p.invitado > t && !!l?.clave.startsWith('reposo')));
    p.bandeja.visible = !MESA[p.id] && e === 'libre'; p.tazas.forEach((x, j) => { x.visible = j < p.cafes; }); p.carpeta.visible = !!p.llevando;
    const [bi, bd] = p.brazos; bi.rotation.set(0, 0, 0); bd.rotation.set(0, 0, 0); p.cabeza.rotation.set(0, 0, 0); p.cu.rotation.set(0, 0, 0);
    p.cu.position.y = Math.sin(t * 2 + p.i) * 0.012; p.piernas.forEach((h) => { h.rotation.x = 0; });
    if (anda) { const v = Math.sin(t * 10) * 0.55; p.piernas[0].rotation.x = v; p.piernas[1].rotation.x = -v; bi.rotation.x = p.llevando ? 1 : -v * 0.8; bd.rotation.x = v * 0.8; p.cu.position.y = Math.abs(Math.cos(t * 10)) * 0.04; }
    if (p.bandeja.visible) { bi.rotation.set(1.05, 0, 0.12); bd.rotation.set(1.05, 0, -0.12); return; }
    if (p.escoba.visible) { const v = Math.sin(t * 5) * 0.3; bi.rotation.set(0.9, 0, 0.35); bd.rotation.set(1.05, 0, -0.35); p.escoba.rotation.x = v * 0.6; p.escoba.position.z = -0.42 - v * 0.2; return; }
    else if (trabajando) {
      if (p.accion === 'lee') { bi.rotation.x = 0.9; bd.rotation.set(2.1, 0, -0.35); p.cabeza.rotation.set(0.12 + Math.sin(t * 0.8) * 0.06, Math.sin(t * 0.7) * 0.18, 0); }
      else { const f = p.accion === 'consola' ? 1.6 : 1; bi.rotation.x = 1.05 + Math.sin(k * f) * 0.13; bd.rotation.x = 1.05 + Math.cos(k * f * 1.15) * 0.13; p.cabeza.rotation.x = 0.06; }
    } else if (esperando) {
      if (e === 'problema') { bi.rotation.set(0.35, 0, -2.35); bd.rotation.set(0.35, 0, 2.35); p.cabeza.rotation.y = Math.sin(t * 2.4) * 0.25; p.aro.material.color.setHex(0xd0453a); }
      else { bd.rotation.z = 2.75 + Math.sin(t * 4) * 0.22; bi.rotation.z = -0.12; p.aro.material.color.setHex(0xf2a51f); }
      p.aro.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
    } else if (s && l.clave.startsWith('mesa')) { bi.rotation.x = bd.rotation.x = 0.75; p.cabeza.rotation.y = Math.sin(t * 0.5 + p.i) * 0.55; }
    else if (l?.taza) { bd.rotation.x = 1 + Math.max(0, Math.sin(t * 0.6 + p.i)) * 0.7; p.cabeza.rotation.y = Math.sin(t * 0.4 + p.i) * 0.3; }
    else { bi.rotation.x = bd.rotation.x = 0.55; p.cabeza.rotation.set(0.05, Math.sin(t * 0.45 + p.i * 1.7) * 0.45, 0); }
  }
  function mover(p, dt) {
    if (p.pausa > 0) { p.pausa -= dt; if (p.pausa <= 0) decidir(p); return; }
    if (!p.ruta.length) { if (!MESA[p.id] && ['trabaja', 'libre'].includes(p.estado) && !quieto && !lento) decidir(p); return; } // Dora barre de un lado a otro o reparte café
    let paso = 3.3 * dt; const o = p.g.position; o.y = 0.03;
    while (paso > 0 && p.ruta.length) {
      const [x, z] = p.ruta[0], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
      if (d <= paso) { o.x = x; o.z = z; paso -= d; p.ruta.shift(); } else { o.x += dx / d * paso; o.z += dz / d * paso; const g = Math.atan2(-dx, -dz), dif = Math.atan2(Math.sin(g - p.g.rotation.y), Math.cos(g - p.g.rotation.y)); p.g.rotation.y += dif * Math.min(1, dt * 12); paso = 0; }
    }
    if (!p.ruta.length) { const v = p.destino.clave.startsWith('visita'); plantar(p, p.destino); if (v) p.pausa = 1; else if (p.lugar.clave.startsWith('cafe') && p.estado === 'libre') servir(p); else decidir(p); }
  }

  // --- cámara, etiquetas y ratón ---
  let zoom = 1, px = 0, pz = 0;
  const v = new T.Vector3(), etiquetas = new Map();
  function encuadrar() {
    const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return null;
    const pr = lento ? 1 : Math.min(devicePixelRatio, 2);
    if (ren.getPixelRatio() !== pr) ren.setPixelRatio(pr);
    if (ren.domElement.clientWidth !== w || ren.domElement.clientHeight !== h || encuadrar.pr !== pr) { ren.setSize(w, h); encuadrar.pr = pr; }
    const as = w / h, H = Math.max(15.6, 21.8 / as) / zoom;
    Object.assign(cam, { left: -H * as / 2, right: H * as / 2, top: H / 2, bottom: -H / 2 });
    cam.position.set(px + 20, 17, pz + 20); cam.lookAt(px, 0.7, pz); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    encuadrar.u = w / (H * as);
    return [w, h];
  }
  function etiquetar([w, h]) {
    const cajas = [];
    for (const [id, d] of etiquetas) {
      const p = gente[id]; let x, y, z;
      if (p) { ({ x, y, z } = p.g.position); y += 1.88; } else { x = 7.95; y = 2.25; z = -3.9; }
      v.set(x, y, z).project(cam);
      const m = d.medida ??= [d.offsetWidth, d.offsetHeight];
      cajas.push({ d, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, w: m[0], h: m[1] });
    }
    // Las que se pisan suben un poco.
    cajas.sort((a, b) => b.y - a.y);
    cajas.forEach((c, i) => { for (let n = 0; n < 4; n++) { const o = cajas.slice(0, i).find((o) => Math.abs(o.x - c.x) < (o.w + c.w) / 2 + 2 && c.y > o.y - o.h - 2 && c.y - c.h < o.y); if (!o) break; c.y = o.y - o.h - 3; } c.d.style.transform = `translate(${Math.round(c.x - c.w / 2)}px, ${Math.round(c.y - c.h)}px)`; });
  }
  let arr = null;
  const c = ren.domElement, rayo = new T.Raycaster();
  c.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY, px, pz, mov: false }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => {
    if (!arr) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (Math.hypot(dx, dy) > 4) arr.mov = true; if (!arr.mov) return;
    const u = encuadrar.u || 40, a = dx / u * Math.SQRT1_2, b = dy / u * Math.SQRT1_2 / 0.515, L = (n, m) => Math.max(-m, Math.min(m, n));
    px = L(arr.px - a - b, 9); pz = L(arr.pz + a - b, 5);
  });
  c.addEventListener('pointerup', (e) => {
    const a = arr; arr = null; if (!a || a.mov) return;
    const r = c.getBoundingClientRect(); rayo.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    for (const x of rayo.intersectObjects(sc.children, true)) { let o = x.object; while (o && !o.userData.id) o = o.parent; if (o) return alPulsar(o.userData.id); break; }
  });
  c.addEventListener('pointercancel', () => { arr = null; });
  const acercar = (f) => { zoom = Math.max(1, Math.min(3, zoom * f)); if (zoom === 1) px = pz = 0; };
  c.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); acercar(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!cerrada) alPulsar('sin-3d'); });

  // --- bucle: 30 fotogramas por segundo como mucho, 12 si nadie se mueve y 4 mientras se renderiza un vídeo ---
  let tt = 1, antesMs = 0, cerrada = false;
  function cuadro(ms) {
    if (cerrada) return;
    requestAnimationFrame(cuadro);
    if (!foto) return;
    const andan = Object.values(gente).some((p) => p.ruta.length || (p.pausa > 0 && MESA[p.id]));
    const fps = lento ? 4 : quieto ? 4 : arr?.mov || andan || ocupada ? 30 : 12;
    if (ms - antesMs < 1000 / fps - 3) return;
    const dt = Math.min(0.1, (ms - antesMs) / 1000); antesMs = ms; if (!quieto) tt += lento ? Math.min(dt, 0.05) : dt;
    for (const p of Object.values(gente)) { mover(p, dt); posar(p, tt); }
    for (const [id, m] of Object.entries(mesas)) {
      const p = gente[id], on = !!p && !p.ruta.length && p.lugar?.clave.startsWith('mesa');
      m.pantalla.material.emissiveIntensity = on ? (p.estado === 'trabaja' ? 0.8 : 0.4) : 0;
      m.lineas.forEach((l, j) => { l.visible = on && p.estado === 'trabaja'; const w = 0.18 + 0.42 * (p?.accion === 'lee' ? 0.7 + 0.3 * ((j * 7) % 3) / 2 : Math.abs(Math.sin(tt * 1.3 + j + (p?.i ?? 0)))); l.scale.x = w; l.position.x = -0.36 + w / 2; });
    }
    const maq = foto.maquina.corriendo.length > 0;
    luces.forEach((l, j) => l.material.color.setHex(!maq ? 0x3a4660 : Math.sin(tt * 5 + j * 2.3) > -0.2 ? 0x35c98a : 0x1c5b44));
    if (!lento || sombras) { ren.shadowMap.needsUpdate = true; sombras = false; }
    const tam = encuadrar(); if (!tam) return;
    ren.render(sc, cam); etiquetar(tam);
  }
  requestAnimationFrame(cuadro);
  const alVolver = () => { if (!document.hidden && foto) for (const p of Object.values(gente)) { p.ruta = []; p.pausa = 0; decidir(p, true); } };
  document.addEventListener('visibilitychange', alVolver);
  const cerrar = () => { cerrada = true; document.removeEventListener('visibilitychange', alVolver); ren.dispose(); ren.forceContextLoss(); c.remove(); };
  const noche = (si) => { cielo.intensity = si ? 0.62 : 1.45; cielo.color.setHex(si ? 0xc3d0ff : 0xffffff); sol.intensity = si ? 1.25 : 2.5; sol.color.setHex(si ? 0xffd9ae : 0xfff1dc); sombras = true; };

  return { cerrar, noche, poner, etiquetas, zoom: acercar, centrar: () => { zoom = 1; px = pz = 0; }, donde: () => Object.fromEntries(Object.values(gente).map((p) => [p.id, { lugar: p.lugar?.clave, anda: p.ruta.length > 0, lleva: !!p.llevando }])) };
}
