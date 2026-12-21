// Deja en la carpeta de trabajo sonidos_disponibles.md: la biblioteca resumida (una línea por sonido) para que
// haiku elija la mezcla leyendo poco. Se ejecuta al crear el proyecto (estilo.json → preparar).
import fs from 'node:fs';
import { catalogo, SONIDOS } from './comun.mjs';

const NOMBRES = { lluvia: 'Lluvia', tormenta: 'Tormenta suave', fuente: 'Fuente', bambu: 'Bambú', rio: 'Río', olas: 'Olas', viento: 'Viento',
  bosque: 'Bosque', pajaros: 'Pájaros', fuego: 'Fuego', piano: 'Piano (música)', pads: 'Pads (música)', cuencos: 'Cuencos (música)' };
const MUSICA = new Set(['piano', 'pads', 'cuencos']);
const sonidos = catalogo();
const lineas = [
  '# Sonidos disponibles', '',
  `Biblioteca local (${sonidos.length} sonidos). Usa el id exacto en mezcla.json. Formato: id · duración · nombre · etiquetas.`,
];
for (const [cat, nombre] of Object.entries(NOMBRES)) {
  const de = sonidos.filter((s) => s.categoria === cat).sort((a, b) => b.duracion - a.duracion);
  if (!de.length) continue;
  lineas.push('', `## ${nombre}${MUSICA.has(cat) ? ' — tipo música' : ''}`);
  for (const s of de) lineas.push(`- ${s.id} · ${Math.round(s.duracion)} s · ${s.nombre.slice(0, 60)} · ${(s.etiquetas ?? []).slice(0, 5).join(', ')}`);
}
if (!sonidos.length) lineas.push('', `⚠ La biblioteca está vacía (${SONIDOS}). Descárgala en Ajustes → Biblioteca de sonidos.`);
fs.writeFileSync('sonidos_disponibles.md', lineas.join('\n') + '\n', 'utf8');
console.log(`sonidos_disponibles.md: ${sonidos.length} sonidos`);
