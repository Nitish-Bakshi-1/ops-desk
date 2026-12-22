import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { Store } from './store.js';
import { slaStatus, summarize } from './sla.js';

export function createServer(store) {
  const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  const readBody = req => req.body !== undefined ? Promise.resolve(typeof req.body === 'string' ? req.body : JSON.stringify(req.body)) : new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e5) no(new Error('too large')); }); req.on('end', () => ok(b)); });
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end(await readFile(new URL('../public/index.html', import.meta.url)));
      }
      if (req.method === 'POST' && url.pathname === '/messages') {
        const body = JSON.parse(await readBody(req) || '{}');
        return send(res, 201, await store.ingest(body));
      }
      if (req.method === 'GET' && url.pathname === '/messages') {
        const f = url.searchParams.get('sla');
        const list = store.items.map(m => ({ ...m, sla: slaStatus(m) })).filter(m => !f || m.sla === f);
        return send(res, 200, list);
      }
      if (req.method === 'GET' && url.pathname === '/summary') return send(res, 200, summarize(store.items));
      const r = url.pathname.match(/^\/messages\/([^/]+)\/resolve$/);
      if (req.method === 'POST' && r) { const m = store.resolve(r[1]); await store.save(); return m ? send(res, 200, m) : send(res, 404, { error: 'not found' }); }
      send(res, 404, { error: 'not found' });
    } catch (e) { send(res, 400, { error: e.message }); }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const store = await new Store('data/messages.json').load();
  const port = process.env.PORT || 3000;
  createServer(store).listen(port, () => console.log('ops-desk listening on', port));
}
