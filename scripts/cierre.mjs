// Umbra se ha cerrado sin que nadie se lo pida: se anota en datos/cierres.log y se dice si hay que volver a abrirla.
// Lo llaman iniciar.cmd e iniciar.command con el código de salida de «npm start». Sale con 0 solo si hay que reabrir.
// Solo cuenta un fallo interno de Node. Cerrar la ventana, Ctrl+C, pararla a mano o un error al arrancar no la reabren.
// No retoma ningún vídeo: la fase que estaba en marcha queda interrumpida hasta que la persona pulsa Reintentar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const codigo = Number(process.argv[2]) >>> 0, MAX = 3, VENTANA = 30 * 60_000;
// Windows: 0xC… es un cierre forzado del sistema (0xC000013A es Ctrl+C). En los demás, 128 + señal: ILL, TRAP, ABRT, BUS, FPE y SEGV.
const fallo = codigo === 134 || (process.platform === 'win32' ? codigo >= 0xc0000000 && codigo !== 0xc000013a : [132, 133, 135, 136, 138, 139].includes(codigo));
if (!fallo) process.exit(1);

const datos = path.join(process.cwd(), 'datos'), registro = path.join(datos, 'cierres.log');
const antes = (() => { try { return fs.readFileSync(registro, 'utf8').split('\n').filter(Boolean); } catch { return []; } })();
const recientes = antes.filter((l) => Date.now() - Date.parse(l.slice(0, 24)) < VENTANA).length, reabrir = recientes < MAX;

/** Qué estaba haciendo: fases y trabajos en marcha y lo último que pasó. Sin textos ni enlaces de los vídeos. */
async function haciendo() {
  try {
    const { default: Base } = await import('better-sqlite3');
    const db = new Base(path.join(datos, 'plataforma.db'), { readonly: true, fileMustExist: true });
    try {
      return {
        fases: db.prepare("SELECT proyecto_id AS proyecto, nombre AS fase, etapa FROM fases WHERE estado = 'en_curso'").all(),
        trabajos: db.prepare("SELECT id, nombre FROM trabajos WHERE estado = 'corriendo'").all(),
        ultimo: db.prepare('SELECT proyecto_id AS proyecto, fase, tipo, ts FROM eventos ORDER BY id DESC LIMIT 1').get() ?? null,
      };
    } finally { db.close(); }
  } catch (e) { return { sinDatos: e instanceof Error ? e.message : String(e) }; }
}
const mb = (n) => Math.round(n / 1048576);
const linea = `${new Date().toISOString()} ${JSON.stringify({ codigo: `${codigo} (0x${codigo.toString(16).toUpperCase()})`, reabre: reabrir, node: process.version, sistema: `${os.type()} ${os.release()}`, memoriaLibreMB: mb(os.freemem()), memoriaMB: mb(os.totalmem()), ...await haciendo() })}`;
try { fs.mkdirSync(datos, { recursive: true }); fs.writeFileSync(registro, `${[...antes.slice(-199), linea].join('\n')}\n`); }
catch { console.log('\nUmbra se cerró por un fallo interno y no se pudo anotar: no se vuelve a abrir sola.'); process.exit(1); }

console.log(reabrir
  ? `\nUmbra se cerró por un fallo interno (${codigo}). Queda anotado en datos/cierres.log y se vuelve a abrir. Si había un vídeo haciéndose, pulsa Reintentar en él.`
  : `\nUmbra se ha cerrado ${recientes + 1} veces en media hora (${codigo}): no se vuelve a abrir sola. Los detalles están en datos/cierres.log.`);
process.exitCode = reabrir ? 0 : 1;
