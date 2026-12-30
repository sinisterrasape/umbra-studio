import { ASPECTO, SALAS, crearOficina } from './escena.js';

const $ = (id) => document.getElementById(id);
/** Crea un elemento. Los textos entran siempre como texto, nunca como HTML. */
function h(tipo, props = {}, ...hijos) {
  const e = document.createElement(tipo);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'clase') e.className = v; else if (k === 'fondo') e.style.background = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...hijos.flat().filter((x) => x != null && x !== false));
  return e;
}
const color = (id) => `#${ASPECTO[id].color.toString(16).padStart(6, '0')}`;
const hora = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const fecha = (t) => (new Date(t).toDateString() === new Date().toDateString() ? hora(t) : new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }));
const hace = (t) => { const s = Math.max(0, (Date.now() - Date.parse(t)) / 1000); return s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} días`; };
const ESTADOS = { trabaja: 'Trabajando', maquina: 'Espera a las máquinas', vigila: 'Vigilando', espera: 'Te espera', problema: 'Necesita ayuda', libre: 'Libre', falta: 'Todavía no existe' };

let foto = null, elegido = null, vista = '3d', oficina = null, avisados = null, enlaceUmbra = 'http://localhost:4317/';
const cara = (a) => h('div', { clase: 'cara', fondo: color(a.id), 'aria-hidden': 'true' }, a.nombre[0]);

function nota(t) { $('nota').textContent = t; $('nota').className = 'ver'; clearTimeout(nota.t); nota.t = setTimeout(() => { $('nota').className = ''; }, 5000); }
function elegir(id) {
  if (id === 'sin-3d') { oficina = null; ver('2d'); $('v3').disabled = true; return nota('El 3D se ha parado. Sigues en la vista 2D.'); }
  elegido = id === elegido ? null : id; pintarPanel(true); etiquetar(); if (vista === '2d') pintarPlano();
}

// --- panel de la derecha ---
function actividad(lista) {
  return h('ul', { clase: 'act' }, lista.map((a, i) => {
    const quien = a.agente === 'tu' ? 'Tú' : a.agente ? foto.agentes.find((x) => x.id === a.agente)?.nombre : 'Máquinas';
    return h('li', {}, h('time', { datetime: a.hora }, fecha(a.hora)), h('div', { clase: `p-${a.tipo}` }, h('b', {}, `${quien}: `), a.texto, a.proyectoId !== lista[i - 1]?.proyectoId && h('small', {}, a.proyecto)));
  }));
}
function general() {
  const e = foto.esperan;
  return [
    h('section', {}, h('h2', {}, `Te esperan (${e.length})`), e.length ? e.map((x) => h('button', { clase: `aviso ${x.tipo}`, onclick: () => { elegido = null; elegir(x.agente); } }, h('b', {}, `${foto.agentes.find((a) => a.id === x.agente).nombre}: ${x.texto}`), h('span', {}, x.proyecto), h('span', {}, `Desde hace ${hace(x.desde)}`))) : h('p', { clase: 'vacio' }, 'Nadie te necesita ahora.')),
    h('section', {}, h('h2', {}, 'Actividad'), foto.actividad.length ? actividad(foto.actividad.slice(0, 40)) : h('p', { clase: 'vacio' }, 'Aquí verás cada paso cuando haya un vídeo en marcha.')),
  ];
}
const volver = () => h('button', { onclick: () => elegir(elegido), id: 'volver', style: 'justify-self:start' }, '← Toda la oficina');
function maquinas() {
  const m = foto.maquina;
  return [h('section', {}, volver(), h('h2', {}, 'Sala de máquinas'), h('p', { clase: 'vacio' }, 'Programas de tu PC: voz, música y renders. No son IA y no gastan suscripción.'),
    m.corriendo.length ? m.corriendo.map((t) => h('div', { clase: 'encargo' }, h('h3', {}, t.proyecto), h('p', {}, t.texto || 'En marcha'), t.avance !== null && h('progress', { value: t.avance, max: 1, 'aria-label': 'Avance' }), h('p', {}, `${t.recurso === 'gpu' ? 'Tarjeta gráfica' : 'Procesador'} · desde hace ${hace(t.desde)}`))) : h('p', {}, 'Ahora no hay ningún programa en marcha.'),
    m.cola > 0 && h('p', {}, `En cola: ${m.cola}`))];
}
function ficha(a) {
  const m = a.media, suyas = foto.actividad.filter((x) => x.agente === a.id).slice(0, 12);
  const demo = (que) => () => nota(`Esto es una prueba: no se ha enviado nada a Umbra. En la versión definitiva, este botón serviría para ${que}.`);
  return [
    h('section', {}, volver(), h('div', { clase: 'quien' }, cara(a), h('div', {}, h('h2', {}, a.nombre), h('p', {}, a.oficio))), h('span', { clase: `marca ${a.estado}` }, ESTADOS[a.estado]), h('p', { clase: 'vacio' }, a.hace)),
    a.encargos.length > 0 && h('section', {}, h('h2', {}, a.encargos.length === 1 ? 'En su mesa' : `En su mesa (${a.encargos.length})`), a.encargos.map((e) => {
      const callado = e.estado === 'trabaja' && e.novedad && Date.now() - Date.parse(e.novedad) > 120000;
      return h('div', { clase: 'encargo' }, h('h3', {}, e.proyecto), h('span', { clase: `marca ${e.estado}` }, ESTADOS[e.estado]), h('p', {}, e.texto), h('p', {}, `Desde hace ${hace(e.desde)}`, callado ? `. Sin novedades desde hace ${hace(e.novedad)}` : ''), h('a', { clase: 'boton', href: enlaceUmbra + e.enlace, target: 'umbra', rel: 'noopener', style: 'justify-self:start' }, 'Abrir en Umbra'));
    })),
    a.encargos.length > 0 && h('section', { clase: 'demo' }, h('h3', {}, 'Botones de demostración'), h('div', {}, h('button', { onclick: demo('aprobar el paso') }, 'Aprobar'), h('button', { onclick: demo('pedir un cambio') }, 'Pedir cambios'), h('button', { onclick: demo('parar el encargo') }, 'Parar')), h('p', {}, 'No hacen nada en Umbra. Para aprobar de verdad, usa «Abrir en Umbra».')),
    a.ia && !a.falta && h('section', {}, h('h2', {}, 'Hasta ahora'), m ? h('dl', {}, h('dt', {}, 'Encargos terminados'), h('dd', {}, String(m.encargos)), m.conTiempo > 0 && [h('dt', {}, 'Tiempo medio'), h('dd', {}, `${(m.ms / m.conTiempo / 60000).toLocaleString('es', { maximumFractionDigits: 1 })} min`)], m.conCoste > 0 && [h('dt', {}, 'Coste equivalente medio'), h('dd', {}, `${(m.coste / m.conCoste).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`)], m.ia && [h('dt', {}, 'Última IA usada'), h('dd', {}, m.ia)]) : h('p', { clase: 'vacio' }, a.id === 'autor' ? 'Umbra todavía no guarda el coste de los libros.' : 'Aún no ha terminado ningún encargo de vídeo.'), m?.conCoste > 0 && h('p', { clase: 'vacio', style: 'font-size:13px' }, 'El coste es lo que valdría por API. Con tu suscripción no se paga aparte.')),
    suyas.length > 0 && h('section', {}, h('h2', {}, 'Sus últimos pasos'), actividad(suyas)),
  ].filter(Boolean);
}
function pintarPanel(mover) {
  const p = $('panel'), foco = document.activeElement, alto = p.scrollTop, i = p.contains(foco) ? [...p.querySelectorAll('button, a')].indexOf(foco) : -1;
  const a = foto.agentes.find((x) => x.id === elegido);
  p.replaceChildren(...(a ? ficha(a) : elegido === 'maquina' ? maquinas() : general()));
  if (mover) { p.scrollTop = 0; if (elegido) $('volver')?.focus({ preventScroll: true }); } else { p.scrollTop = alto; if (i >= 0) p.querySelectorAll('button, a')[i]?.focus({ preventScroll: true }); }
}

// --- etiquetas del 3D y plano 2D ---
const textoMaquinas = () => { const c = foto.maquina.corriendo, t = c.find((x) => x.avance !== null); return !c.length ? 'Paradas' : t ? `Trabajando: ${Math.round(t.avance * 100)} %` : 'Trabajando'; };
function etiquetar() {
  if (!oficina) return;
  const poner = (id, clase, titulo, sub, voz) => {
    let d = oficina.etiquetas.get(id);
    if (!d) { d = h('button', { onclick: () => elegir(id) }, h('b'), h('span')); oficina.etiquetas.set(id, d); $('etiquetas').append(d); }
    const c = `et ${clase}${elegido === id ? ' sel' : ''}`, [b, s] = d.children;
    if (d.className !== c || b.textContent !== titulo || s.textContent !== sub) { d.className = c; b.textContent = titulo; s.textContent = sub; s.hidden = !sub; d.medida = null; d.setAttribute('aria-label', voz); }
  };
  for (const a of foto.agentes) {
    const otros = a.encargos.filter((e) => e.estado === 'espera' || e.estado === 'problema').length, extra = ['trabaja', 'maquina'].includes(a.estado) && otros ? ` · ${otros} te ${otros === 1 ? 'espera' : 'esperan'}` : '';
    poner(a.id, a.estado, a.estado === 'libre' ? a.nombre : `${a.nombre} · ${a.oficio}`, a.estado === 'libre' ? '' : a.texto + extra, `${a.nombre}, ${a.oficio}: ${a.texto}${extra}`);
  }
  poner('maquina', 'maquina', 'Máquinas', textoMaquinas(), `Sala de máquinas: ${textoMaquinas()}`);
}
function pintarPlano() {
  const fichaDe = (a) => h('button', { clase: `ficha ${a.estado}`, onclick: () => elegir(a.id), 'aria-pressed': String(elegido === a.id) }, cara(a), h('div', {}, h('b', {}, a.nombre), h('span', {}, a.estado === 'libre' ? 'Libre' : a.texto)));
  const foco = document.activeElement, i = $('plano').contains(foco) ? [...$('plano').querySelectorAll('button')].indexOf(foco) : -1;
  $('plano').replaceChildren(...SALAS.map((s) => {
    const a = foto.agentes.find((x) => x.id === s.id), libres = foto.agentes.filter((x) => x.estado === 'libre');
    let dentro;
    if (s.id === 'descanso') dentro = libres.length ? h('div', { clase: 'gente' }, libres.map(fichaDe)) : h('p', {}, 'Todos están ocupados.');
    else if (s.id === 'maquina') dentro = [h('p', {}, textoMaquinas()), foto.maquina.corriendo.length > 0 && h('button', { onclick: () => elegir('maquina'), style: 'align-self:start' }, 'Ver')];
    else dentro = a.estado === 'libre' ? h('p', {}, 'Mesa libre') : [fichaDe(a), a.encargos.length > 1 && h('p', {}, `${a.encargos.length} proyectos en la mesa`)];
    return h('div', { clase: `sala ${s.id}` }, h('h2', {}, s.nombre), dentro);
  }));
  if (i >= 0) $('plano').querySelectorAll('button')[i]?.focus();
}
function ver(v) {
  vista = v; $('v3').setAttribute('aria-pressed', v === '3d'); $('v2').setAttribute('aria-pressed', v === '2d');
  $('escena').hidden = v !== '3d'; $('plano').hidden = v !== '2d'; oficina?.activar(v === '3d'); if (foto && v === '2d') pintarPlano();
}

// --- avisos de Windows: solo cuando alguien te necesita ---
function avisar(f) {
  const claves = new Set(f.esperan.map((e) => e.clave));
  if (avisados && 'Notification' in window && Notification.permission === 'granted') for (const e of f.esperan) if (!avisados.has(e.clave)) {
    const a = f.agentes.find((x) => x.id === e.agente), n = new Notification(`${a.nombre}: ${e.texto}`, { body: e.proyecto, tag: e.clave });
    n.onclick = () => { window.focus(); elegido = null; elegir(e.agente); n.close(); };
  }
  if (f.umbra === 'abierta') avisados = claves;
}
const botonAvisos = () => { $('avisos').hidden = !('Notification' in window) || Notification.permission !== 'default'; };
$('avisos').onclick = async () => { const r = await Notification.requestPermission(); botonAvisos(); nota(r === 'granted' ? 'Avisos activados. Llegarán mientras tengas esta página abierta.' : 'Sin avisos de Windows. Verás la mano levantada en la oficina.'); };

function recibir(f) {
  foto = f; enlaceUmbra = `http://localhost:${f.puerto}/`;
  $('estado').textContent = f.aviso ?? (f.umbra === 'cerrada' ? 'Umbra está cerrada. Ábrela para ver a tu equipo.' : f.umbra === 'buscando' ? 'Buscando tu Umbra…' : f.enMarcha ? `En directo · ${f.enMarcha} ${f.enMarcha === 1 ? 'encargo' : 'encargos'} en marcha` : 'En directo · sin trabajo en marcha');
  $('ritmo').hidden = !f.maquina.gpu || vista !== '3d';
  if (oficina) { oficina.poner(f); etiquetar(); }
  if (vista === '2d') pintarPlano();
  pintarPanel(); avisar(f);
}

try { oficina = crearOficina($('escena'), elegir); } catch { $('v3').disabled = true; ver('2d'); nota('Este navegador no puede mostrar el 3D. Aquí tienes la vista 2D.'); }
$('v3').onclick = () => { ver('3d'); if (foto) { oficina.poner(foto); etiquetar(); $('ritmo').hidden = !foto.maquina.gpu; } };
$('v2').onclick = () => { ver('2d'); $('ritmo').hidden = true; };
$('mas').onclick = () => oficina?.zoom(1.3); $('menos').onclick = () => oficina?.zoom(1 / 1.3); $('centrar').onclick = () => oficina?.centrar();
botonAvisos();
const sse = new EventSource('/api/oficina');
sse.onmessage = (m) => recibir(JSON.parse(m.data));
sse.onerror = () => { $('estado').textContent = 'La oficina de prueba se ha cerrado. Vuelve a abrirla para seguir.'; };
setInterval(() => { if (foto && !document.hidden) pintarPanel(); }, 30000);
window.oficina = oficina;
