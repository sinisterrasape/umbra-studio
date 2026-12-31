// Deja en la carpeta de trabajo cómo es el estilo, que es lo primero que lee Leo: node preparar.mjs <carpeta del estilo>
import fs from 'node:fs';
import path from 'node:path';

fs.copyFileSync(path.join(process.argv[2], 'ESTILO.md'), 'ESTILO.md');
