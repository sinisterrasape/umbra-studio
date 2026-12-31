// Simula scripts/instalar_clonacion.py: avanza por los cuatro pasos. Con el archivo FALLO_INSTALADOR presente, falla.
import fs from 'node:fs';
import path from 'node:path';
const pausa = (ms) => new Promise((r) => setTimeout(r, ms)), ritmo = Number(process.env.RITMO_INSTALADOR ?? 60);
const di = (paso, texto, fraccion = null) => console.log(`[${paso}] texto\n@@${JSON.stringify({ paso, pasos: 4, texto, fraccion })}`);
di(1, 'Preparando el espacio'); await pausa(ritmo);
di(2, 'Instalando los programas'); await pausa(ritmo * 5);
if (process.env.FALLO_INSTALADOR && fs.existsSync(process.env.FALLO_INSTALADOR)) { console.error('pip: ruido\nERROR: hacen falta 5 GB libres en el disco y quedan 1'); process.exit(1); }
di(3, 'Descargando el oído que comprueba cada frase'); await pausa(ritmo);
for (let i = 0; i <= 10; i++) { di(4, 'Descargando la voz', i / 10); await pausa(ritmo); }
fs.mkdirSync(process.env.UMBRA_CLONACION, { recursive: true });
fs.writeFileSync(path.join(process.env.UMBRA_CLONACION, 'motor.json'), JSON.stringify({ version: 1, modelo: 'x', completa: true }));
const b = process.env.UMBRA_CLONACION, mac = process.platform === 'darwin';
for (const f of [path.join('entorno', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'), path.join(mac ? 'voxcpm2-mac' : 'voxcpm2', 'config.json')]) { fs.mkdirSync(path.dirname(path.join(b, f)), { recursive: true }); fs.writeFileSync(path.join(b, f), ''); }
