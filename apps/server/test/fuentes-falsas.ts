// NexLev y vidIQ simulados: alta de Umbra, permiso con PKCE, pases que caducan y protocolo MCP (JSON y eventos).
import crypto from 'node:crypto';
import http from 'node:http';

export async function fuentesFalsas() {
  const s = {
    url: '', negar: false, sinFirma: false, agotado: false, sinHerramienta: false, creditos: 150, dura: 3600, altas: 0, renovados: 0,
    pases: new Set<string>(), refrescos: new Set<string>(), llamadas: [] as { servicio: string; nombre: string; args: any }[],
    /** Lo que responde la búsqueda de cada servicio. */
    respuesta: (_servicio: string, _args: any): any => ({ content: [] }), cerrar: () => { srv.close(); srv.closeAllConnections(); },
  };
  const codigos = new Map<string, { reto: string; vuelta: string; cliente: string }>();
  const srv = http.createServer((q, r) => {
    let cuerpo = '';
    q.on('data', (d) => { cuerpo += d; }); q.on('end', () => {
      const u = new URL(q.url!, s.url), servicio = u.pathname.split('/')[1], f = new URLSearchParams(cuerpo);
      const di = (x: unknown, codigo = 200, cab = {}) => { r.writeHead(codigo, { 'content-type': 'application/json', ...cab }); r.end(JSON.stringify(x)); };
      if (u.pathname.endsWith('/register')) { s.altas++; return di({ client_id: `cliente-${servicio}` }, 201); }
      if (u.pathname.endsWith('/authorize')) {
        const p = u.searchParams, v = new URL(p.get('redirect_uri')!);
        v.searchParams.set('state', p.get('state')!);
        if (servicio === 'vidiq' && !s.sinFirma) v.searchParams.set('iss', `${s.url}/vidiq/mcp`);
        if (s.negar) v.searchParams.set('error', 'access_denied');
        else { const code = crypto.randomUUID(); codigos.set(code, { reto: p.get('code_challenge')!, vuelta: v.origin + v.pathname, cliente: p.get('client_id')! }); v.searchParams.set('code', code); }
        r.writeHead(302, { location: v.href }); return r.end();
      }
      if (u.pathname.endsWith('/token')) {
        if (f.get('grant_type') === 'refresh_token') {
          if (!s.refrescos.delete(f.get('refresh_token')!)) return di({ error: 'invalid_grant' }, 400);
          s.renovados++;
        } else {
          const c = codigos.get(f.get('code')!); codigos.delete(f.get('code')!);
          if (!c || c.vuelta !== f.get('redirect_uri') || c.cliente !== f.get('client_id') || crypto.createHash('sha256').update(f.get('code_verifier')!).digest('base64url') !== c.reto) return di({ error: 'invalid_grant' }, 400);
        }
        const acceso = `pase-${crypto.randomUUID()}`, refresco = `refresco-${crypto.randomUUID()}`;
        s.pases.add(acceso); s.refrescos.add(refresco);
        return di({ access_token: acceso, refresh_token: refresco, expires_in: s.dura });
      }
      if (!s.pases.has((q.headers.authorization ?? '').slice(7))) return di({ error: 'invalid_token' }, 401);
      const m = JSON.parse(cuerpo);
      if (m.id === undefined) { r.writeHead(202); return r.end(); }
      // vidIQ contesta con eventos, con un aviso antes de la respuesta; NexLev, con JSON.
      const responde = (result: unknown) => {
        if (servicio === 'nexlev') return di({ jsonrpc: '2.0', id: m.id, result }, 200, { 'mcp-session-id': 'sesion' });
        r.writeHead(200, { 'content-type': 'text/event-stream' });
        r.write('event: message\r\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\r\n\r\n');
        r.end(`event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result })}\r\n\r\n`);
      };
      if (m.method === 'initialize') return responde({ protocolVersion: '2025-06-18' });
      if (servicio === 'nexlev' && q.headers['mcp-session-id'] !== 'sesion') return di({}, 400);
      if (m.method === 'tools/list') {
        if (s.sinHerramienta) return responde({ tools: [{ name: 'otra' }] });
        return responde(servicio === 'nexlev'
          ? m.params.cursor ? { tools: [{ name: 'faceless_outliers_videos', inputSchema: { properties: { query: { type: 'string' }, languages: { type: 'array', items: { type: 'string' }, description: 'e.g. "English"' }, videoType: { enum: ['long', 'shorts'] }, minUploadDate: { type: 'string' }, limit: { type: 'number', maximum: 100 } } } }] } : { tools: [{ name: 'borrar_todo' }], nextCursor: '2' }
          : { tools: [{ name: 'vidiq_channel_stats' }] });
      }
      if (m.params.name === 'vidiq_balance') return responde({ structuredContent: { type: 'limited', totalCredits: s.creditos, maxRenewableCredits: 150, renewableResetsAt: '2027-01-20T00:00:00Z' } });
      if (servicio === 'vidiq') s.creditos -= 5;
      s.llamadas.push({ servicio, nombre: m.params.name, args: m.params.arguments });
      return responde(s.agotado ? { isError: true, content: [{ type: 'text', text: 'Daily limit reached' }] } : s.respuesta(servicio, m.params.arguments));
    });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  s.url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  return s;
}
