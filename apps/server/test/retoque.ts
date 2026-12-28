// Lo que comparten las pruebas de los estilos con el motor común: rehacer solo unos segundos de la prueba en baja.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function probarRetoque(ok: (n: string, c: boolean) => void, trabajo: string, separables: boolean) {
  const d = path.join(trabajo, 'out/edicion/horizontal'), video = path.join(trabajo, 'out/video_baja.mp4');
  const base = JSON.parse(fs.readFileSync(path.join(d, 'base.json'), 'utf8'));
  const retocar = (a: number, b: number) => {
    try { execFileSync('python', ['motor/motor.py', 'retocar', '--formato', 'horizontal', '--desde', String(a), '--hasta', String(b)], { cwd: trabajo, stdio: 'pipe' }); return ''; }
    catch (e: any) { return String(e.stderr); }
  };
  const fechas = () => Object.fromEntries(fs.readdirSync(path.join(d, 'piezas')).map((f) => [f, fs.statSync(path.join(d, 'piezas', f)).mtimeMs]));
  const tiempos = (v: string) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', v]).toString().split('\n').map((x) => parseFloat(x)).filter((x) => !isNaN(x));
  const seguidos = (v: string) => { const t = tiempos(v); return t.length === base.n && t.every((x, i) => Math.abs(x - i / base.fps) < 0.002); };
  ok('la prueba deja una pieza por segundo y las pistas sueltas', base.separables === separables && Object.keys(fechas()).length === Math.ceil(base.n / base.fps) && base.pistas.includes('voz') && base.pistas.every((x: string) => fs.existsSync(path.join(d, `${x}.m4a`))));
  const antes = fechas(), hecho = fs.statSync(video).mtimeMs, fallo = retocar(1.5, 2.5), despues = fechas();
  if (fallo) console.log(fallo);
  ok('retocar 1,5–2,5 s rehace solo las piezas 1 y 2', !fallo && Object.keys(antes).filter((f) => antes[f] !== despues[f]).join() === '00001.mp4,00002.mp4' && Object.keys(despues).length === Object.keys(antes).length);
  ok('el vídeo es nuevo, con todos sus fotogramas seguidos', fs.statSync(video).mtimeMs > hecho && seguidos(video) && seguidos(path.join(d, 'imagen.mp4')));
  ok('un rango fuera del vídeo → error claro', /no cabe en el vídeo/.test(retocar(2, 999)));
  const voz = path.join(trabajo, 'voz/tiempos_horizontal.json'), texto = fs.readFileSync(voz, 'utf8'), t = JSON.parse(texto);
  t.lineas[0].fin += 0.1; fs.writeFileSync(voz, JSON.stringify(t));
  ok('si cambia la voz, pide rehacer la prueba entera', /la voz ha cambiado/.test(retocar(0, 1)));
  fs.writeFileSync(voz, texto);
}
