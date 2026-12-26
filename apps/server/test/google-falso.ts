// Google simulado para probar Publisher sin cuentas ni canales reales: permiso, tokens, revocación y channels.list.
import crypto from 'node:crypto';
import http from 'node:http';

export async function googleFalso() {
  const g = {
    url: '', canal: { id: 'UC1', titulo: 'Curiosidades', usuario: '@curiosidades' } as { id: string; titulo: string; usuario: string } | null,
    negar: false, sinCasilla: false, vivos: new Map<string, NonNullable<typeof g.canal>>(), revocados: [] as string[], renovados: 0,
  };
  const codigos = new Map<string, { reto: string; vuelta: string; canal: typeof g.canal }>(), pases = new Map<string, string>();
  const srv = http.createServer((q, r) => {
    let cuerpo = '';
    q.on('data', (d) => (cuerpo += d)); q.on('end', () => {
      const u = new URL(q.url!, g.url), f = new URLSearchParams(cuerpo);
      const di = (x: unknown, codigo = 200) => { r.writeHead(codigo, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); };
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
      di({}, 404);
    });
  });
  await new Promise<void>((ok) => srv.listen(0, '127.0.0.1', ok));
  g.url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  return { g, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}
export const APP_FALSA = JSON.stringify({ installed: { client_id: 'umbra', client_secret: 'secreto' } });
