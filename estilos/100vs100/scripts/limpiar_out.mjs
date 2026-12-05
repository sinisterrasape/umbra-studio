// Deja en out/ solo Entrega_Final.zip (paso 8 del protocolo) moviendo el resto a renders/, sin borrar nada.
// Se ejecuta con la carpeta «trabajo» del proyecto como directorio actual.
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('out');
const destino = path.resolve('renders');
if (!fs.existsSync(path.join(out, 'Entrega_Final.zip'))) {
  console.error('No existe out/Entrega_Final.zip: no se mueve nada.');
  process.exit(1);
}
fs.mkdirSync(destino, { recursive: true });
let n = 0;
for (const nombre of fs.readdirSync(out)) {
  if (nombre === 'Entrega_Final.zip') continue;
  const a = path.join(destino, nombre);
  fs.rmSync(a, { recursive: true, force: true }); // sustituye una copia anterior del mismo render
  fs.renameSync(path.join(out, nombre), a);
  console.log(`out/${nombre} → renders/${nombre}`);
  n++;
}
console.log(n ? `${n} archivo(s) movidos a renders/. En out/ queda solo Entrega_Final.zip.` : 'out/ ya estaba limpio.');
