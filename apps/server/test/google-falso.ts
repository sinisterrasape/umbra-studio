// Google simulado para probar Publisher sin cuentas ni canales reales: permiso, canales, subida por trozos, miniatura y subtítulos.
import crypto from 'node:crypto';
import http from 'node:http';

export interface VideoFalso { id: string; canal: string; cuerpo: any; partes: string; bytes: Buffer; consultas: number; publicado?: string; miniatura: Buffer | null; subtitulos: Record<string, string> }
interface Sesion { canal: string; cuerpo: any; partes: string; tam: number; bytes: Buffer; video: VideoFalso | null }

export async function googleFalso() {
  const g = {
    url: '', canal: { id: 'UC1', titulo: 'Curiosidades', usuario: '@curiosidades' } as { id: string; titulo: string; usuario: string } | null,
    negar: false, sinCasilla: false, vivos: new Map<string, NonNullable<typeof g.canal>>(), revocados: [] as string[], renovados: 0,
    videos: [] as VideoFalso[], trozos: [] as string[], sesiones: new Map<string, Sesion>(), subtitulosPedidos: 0, cambios: 0,
    /** Decide si una petición falla: devuelve el código de error, 'cortar' (sin respuesta) o 'cortar-despues' (se atiende, pero la respuesta se pierde). */
    fallo: (_ruta: string, _metodo: string, _rango: string): [number, string] | 'cortar' | 'cortar-despues' | null => null,
    procesado: (_v: VideoFalso): any => ({ status: { uploadStatus: 'processed' }, processingDetails: { processingStatus: 'succeeded' } }),
  };
  let serie = 0;
  const codigos = new Map<string, { reto: string; vuelta: string; canal: typeof g.canal }>(), pases = new Map<string, string>();
  const srv = http.createServer((q, r) => {
    const trozos: Buffer[] = [];
    q.on('data', (d) => trozos.push(d)); q.on('end', () => {
      const crudo = Buffer.concat(trozos), cuerpo = crudo.length < 1e6 ? crudo.toString() : '';
      const u = new URL(q.url!, g.url), f = new URLSearchParams(cuerpo);
      const malo = g.fallo(u.pathname, q.method!, q.headers['content-range'] ?? '');
      const di = (x: unknown, codigo = 200, cab = {}) => { if (malo === 'cortar-despues') return void q.socket.destroy(); r.writeHead(codigo, { 'content-type': 'application/json', ...cab }); r.end(JSON.stringify(x)); };
      if (malo === 'cortar') return void q.socket.destroy();
      if (Array.isArray(malo)) return di({ error: { errors: [{ reason: malo[1] }] } }, malo[0]);
      if (u.pathname === '/auth') {
        const p = u.searchParams, v = new URL(p.get('redirect_uri')!);
        v.searchParams.set('state', p.get('state')!);
        if (g.negar) v.searchParams.set('error', 'access_denied');
        else { const code = crypto.randomUUID(); codigos.set(code, { reto: p.get('code_challenge')!, vuelta: p.get('redirect_uri')!, canal: g.canal }); v.searchParams.set('code', code); }
        r.writeHead(302, { location: v.href }); return r.end();
      }
      if (u.pathname === '/token') {
        if (f.get('client_secret') !== 'secreto') return di({ error: 'invalid_client' }, 401);
        const pase = () => crypto.randomUUID();
        if (f.get('grant_type') === 'refresh_token') {
          const t = f.get('refresh_token')!;
          if (!g.vivos.has(t)) return di({ error: 'invalid_grant' }, 400);
          g.renovados++;
          const a = pase(); pases.set(a, t); return di({ access_token: a, expires_in: 3600 });
        }
        const c = codigos.get(f.get('code')!); codigos.delete(f.get('code')!);
        if (!c || c.vuelta !== f.get('redirect_uri') || crypto.createHash('sha256').update(f.get('code_verifier')!).digest('base64url') !== c.reto) return di({ error: 'invalid_grant' }, 400);
        const t = `renovar-${crypto.randomUUID()}`, a = pase();
        g.vivos.set(t, c.canal!); pases.set(a, t);
        return di({ access_token: a, refresh_token: t, expires_in: 3600, scope: g.sinCasilla ? 'openid' : 'https://www.googleapis.com/auth/youtube.force-ssl' });
      }
      if (u.pathname === '/revoke') {
        const t = f.get('token')!;
        g.revocados.push(t);
        return g.vivos.delete(t) ? di({}) : di({ error: 'invalid_token' }, 400);
      }
      if (u.pathname === '/youtube/v3/channels') {
        const t = pases.get(q.headers.authorization?.slice(7) ?? '');
        if (!t || !g.vivos.has(t)) return di({ error: { errors: [{ reason: 'authError' }] } }, 401);
        const c = g.vivos.get(t);
        return di({ items: c ? [{ id: c.id, snippet: { title: c.titulo, customUrl: c.usuario } }] : undefined });
      }
      const canal = g.vivos.get(pases.get(q.headers.authorization?.slice(7) ?? '') ?? '')?.id, video = g.videos.find((v) => v.canal === canal && [u.searchParams.get('id'), u.searchParams.get('videoId')].includes(v.id));
      if (u.pathname.includes('youtube/v3') && !canal) return di({ error: { errors: [{ reason: 'authError' }] } }, 401);
      if (u.pathname === '/upload/youtube/v3/videos' && q.method === 'POST') {
        const id = crypto.randomUUID();
        g.sesiones.set(id, { canal: canal!, cuerpo: JSON.parse(cuerpo), partes: u.searchParams.get('part')!, tam: Number(q.headers['x-upload-content-length']), bytes: Buffer.alloc(0), video: null });
        return di({}, 200, { location: `${g.url}/upload/youtube/v3/videos?upload_id=${id}` });
      }
      if (u.pathname === '/upload/youtube/v3/videos' && q.method === 'PUT') {
        const s = g.sesiones.get(u.searchParams.get('upload_id')!), rango = q.headers['content-range']!;
        if (!s) return di({}, 404);
        g.trozos.push(rango);
        const m = rango.match(/bytes (\d+)-(\d+)\/(\d+)/);
        if (m && !s.video) {
          if (Number(m[1]) !== s.bytes.length || Number(m[2]) - Number(m[1]) + 1 !== crudo.length || Number(m[3]) !== s.tam || (crudo.length % 262_144 && Number(m[2]) !== s.tam - 1)) return di({ error: 'trozo malo' }, 400);
          s.bytes = Buffer.concat([s.bytes, crudo]);
          if (s.bytes.length === s.tam) g.videos.push(s.video = { id: `v${++serie}`, canal: s.canal, cuerpo: s.cuerpo, partes: s.partes, bytes: s.bytes, consultas: 0, miniatura: null, subtitulos: {} });
        }
        if (s.video) return di({ id: s.video.id }, 201);
        return di({}, 308, s.bytes.length ? { range: `bytes=0-${s.bytes.length - 1}` } : {});
      }
      if (u.pathname === '/youtube/v3/videos' && q.method === 'PUT') {
        const { id, status } = JSON.parse(cuerpo), v = g.videos.find((x) => x.id === id && x.canal === canal);
        if (!v) return di({ error: { errors: [{ reason: 'videoNotFound' }] } }, 404);
        v.cuerpo.status = status; g.cambios++; // como el de verdad: lo que no se manda, se pierde
        return di({});
      }
      if (u.pathname === '/youtube/v3/videos') {
        const ids = u.searchParams.get('id')!.split(','), vs = g.videos.filter((v) => v.canal === canal && ids.includes(v.id));
        return di({ items: vs.map((v) => { v.consultas++; const x = g.procesado(v); return { id: v.id, snippet: { publishedAt: v.publicado }, ...x, status: { ...v.cuerpo.status, ...x.status } }; }) });
      }
      if (u.pathname === '/upload/youtube/v3/thumbnails/set' && video) { video.miniatura = crudo; return di({}); }
      if (u.pathname === '/upload/youtube/v3/captions') {
        g.subtitulosPedidos++;
        const [, meta, srt] = cuerpo.split(/--umbra-[\w-]+(?:\r\n|--)/).map((x) => x.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '')), { snippet: x } = JSON.parse(meta);
        const v = g.videos.find((y) => y.id === x.videoId && y.canal === canal);
        if (!v) return di({ error: { errors: [{ reason: 'videoNotFound' }] } }, 404);
        if (v.subtitulos[x.language]) return di({ error: { errors: [{ reason: 'captionExists' }] } }, 409);
        v.subtitulos[x.language] = srt;
        return di({});
      }
      di({}, 404);
    });
  });
  await new Promise<void>((ok) => srv.listen(0, '127.0.0.1', ok));
  g.url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  return { g, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}
export const APP_FALSA = JSON.stringify({ installed: { client_id: 'umbra', client_secret: 'secreto' } });
