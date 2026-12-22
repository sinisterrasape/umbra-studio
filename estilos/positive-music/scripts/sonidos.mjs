// Deja en la carpeta de trabajo sonidos_disponibles.md: la biblioteca resumida (una línea por sonido) para que
// haiku elija la mezcla leyendo poco. Se ejecuta al crear el proyecto (estilo.json → preparar).
import fs from 'node:fs';
import { catalogo, SONIDOS } from './comun.mjs';

// Solo naturaleza y con el AGUA primero (la música la genera ACE-Step, no sale de la biblioteca).
const NOMBRES = { lluvia: 'Lluvia', arroyo: 'Arroyo', rio: 'Río', cascada: 'Cascada', fuente: 'Fuente', bambu: 'Bambú', olas: 'Olas',
  tormenta: 'Tormenta suave', pajaros: 'Pájaros', bosque: 'Bosque', viento: 'Viento', fuego: 'Fuego' };
const sonidos = catalogo().filter((s) => s.categoria in NOMBRES);
const lineas = [
  '# Sonidos disponibles', '',
  `Biblioteca local (${sonidos.length} sonidos). Usa el id exacto en mezcla.json. Los mejor valorados van primero. Formato: id · duración · estrellas (votos) · nombre · etiquetas.`,
];
for (const [cat, nombre] of Object.entries(NOMBRES)) {
  const de = sonidos.filter((s) => s.categoria === cat).sort((a, b) => (b.votos ?? 0) - (a.votos ?? 0));
  if (!de.length) continue;
  lineas.push('', `## ${nombre}`);
  for (const s of de) lineas.push(`- ${s.id} · ${Math.round(s.duracion)} s · ${s.votos ? `★${s.valoracion} (${s.votos})` : 'propio'} · ${s.nombre.slice(0, 60)} · ${(s.etiquetas ?? []).slice(0, 5).join(', ')}`);
}
if (!sonidos.length) lineas.push('', `⚠ La biblioteca está vacía (${SONIDOS}). Descárgala en Ajustes → Biblioteca de sonidos.`);
fs.writeFileSync('sonidos_disponibles.md', lineas.join('\n') + '\n', 'utf8');
console.log(`sonidos_disponibles.md: ${sonidos.length} sonidos`);
