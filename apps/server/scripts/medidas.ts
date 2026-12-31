// Medidas en la consola. Desde apps/server:
//   npx tsx scripts/medidas.ts                                   vídeos medidos, paso a paso
//   npx tsx scripts/medidas.ts --estimar <estilo> <segundos>     lo que costaría uno nuevo (aproximado)
//   npx tsx scripts/medidas.ts --desde <carpeta de Umbra>        antes, recupera los vídeos hechos sin medidor (de allí solo lee)
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { MOTORES } from '../src/motores/index.js';
import type { ResultadoIA } from '../src/motores/tipos.js';
import { deProyecto, EQUIPO, guardar } from '../src/medidas/medidor.js';
import { deVideo, estimar, videos } from '../src/medidas/informe.js';

const tras = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; };

/** Los registros guardan la salida entera de cada IA: se leen otra vez con su propio lector. */
function recuperar(raiz: string) {
  const vieja = new Database(path.join(raiz, 'datos/plataforma.db'), { readonly: true });
  // Lo que dice la IA que tardó puede incluir la espera entre dos turnos: vale la hora a la que Umbra recibió el resultado.
  const fin = (id: string, fase: string, desde: string) => Date.parse((vieja.prepare("SELECT min(ts) AS t FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'resultado' AND ts > ?").get(id, fase, desde) as { t: string | null }).t ?? desde);
  for (const p of vieja.prepare('SELECT id, estilo, opciones, carpeta FROM proyectos').all() as { id: string; estilo: string; opciones: string | null; carpeta: string }[]) {
    if (deVideo(p.id).length) continue;
    const de = deProyecto(p), logs = path.join(p.carpeta, 'logs');
    for (const f of fs.existsSync(logs) ? fs.readdirSync(logs) : []) {
      const [, id, fase] = f.match(/^(\w+)-([\w-]+)\.jsonl$/) ?? [], m = MOTORES.find((x) => x.id === id);
      if (!m) continue;
      for (const trozo of fs.readFileSync(path.join(logs, f), 'utf8').split(/^### /m).slice(1)) {
        const [cabeza, ...lineas] = trozo.split('\n'), inicio = cabeza.split(' ')[0], res: ResultadoIA = { ok: false, texto: '', limite: false, sinSesion: false, cancelado: false };
        const leer = m.lector({ res, terminado: false, evento: () => {}, fallo: () => {} });
        for (const l of lineas) try { const x = JSON.parse(l); if (x && typeof x === 'object') leer(x); } catch { /* no es JSON */ }
        guardar({ ...de, proyectoId: p.id, fase, tipo: 'ia', nombre: m.nombre, modelo: cabeza.match(/--model (\S+)/)?.[1], esfuerzo: cabeza.match(/--effort (\S+)/)?.[1], inicio, segundos: res.duracionMs === undefined ? 0 : (fin(p.id, fase, inicio) - Date.parse(inicio)) / 1000, ok: res.ok, r: res });
      }
    }
    const cortados = new Set<string>(); // lo que sigue a un corte aprovecha lo ya hecho: no es su tiempo real
    for (const t of vieja.prepare('SELECT * FROM trabajos WHERE proyecto_id = ? AND inicio IS NOT NULL AND fin IS NOT NULL ORDER BY id').all(p.id) as any[]) {
      if (t.estado === 'interrumpido') { cortados.add(t.comando); continue; }
      if (cortados.delete(t.comando)) continue;
      guardar({ ...de, proyectoId: p.id, fase: t.fase, tipo: 'programa', nombre: t.comando, inicio: t.inicio, segundos: (Date.parse(t.fin) - Date.parse(t.inicio)) / 1000, espera: (Date.parse(t.inicio) - Date.parse(t.creado)) / 1000, ok: t.estado === 'ok', equipo: EQUIPO });
    }
  }
  vieja.close();
}

const min = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${(s / 60).toFixed(1)} min`), k = (n: number | null) => (n === null ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1000 ? `${Math.round(n / 1000)} mil` : String(n));
const desde = tras('--desde');
if (desde) recuperar(desde);
if (process.argv.includes('--estimar')) {
  const i = process.argv.indexOf('--estimar'), e = process.argv[i + 1], s = Number(process.argv[i + 2]), r = estimar(e, s);
  console.log(`\n${e}, ${min(s)}: unos ${min(r.segundos)} de trabajo, según ${r.videos} vídeo(s) parecidos. Aproximado.${r.lejos ? ' Poco fiable: ninguno dura parecido, y uno corto cuesta más de lo que sale aquí.' : ''}`);
  console.table(r.pasos.map((p) => ({ fase: p.fase, quien: p.ia ?? 'programas', tiempo: min(p.segundos), lee: k(p.nuevos), relee: k(p.releidos), escribe: k(p.salida), 'vídeos': p.videos, ...(p.otroEquipo ? { aviso: 'medido en otro equipo' } : {}) })));
} else for (const v of videos()) {
  console.log(`\n${v.id} · ${v.estilo}${v.duracion ? ` · ${min(v.duracion)}` : ''}`);
  console.table(deVideo(v.id).map((f) => ({ fase: f.fase, paso: f.nombre.slice(0, 48), modelo: f.modelo ?? '', tiempo: min(f.segundos), bien: f.ok ? 'sí' : 'no', lee: k(f.nuevos), relee: k(f.releidos), escribe: k(f.salida), piensa: k(f.pensado), arranque: k(f.arranque), llamadas: f.llamadas ?? '', negadas: f.negadas ?? '', 'cpu%': f.cpu ?? '', 'ram+': f.ram ?? '', 'gpu%': f.gpu ?? '' })));
}
