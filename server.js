/* Runs the payment API for real over HTTP, and serves the live screen. Run: node server.js [--off] */
const http = require('http'), fs = require('fs'), path = require('path');
const { Gateway } = require('./public/engine.js'), S = require('./public/scenario.js');
const PORT = +process.env.PORT || 4100, KEY = 'demo-stolen-key', trap = !process.argv.includes('--off');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', woff2: 'font/woff2', mp4: 'video/mp4' };
let gw, log, skew; const screens = new Set();
function reset() {
  log = []; skew = S.START - Date.now();           // the demo always happens on Saturday at 11:42 pm
  gw = new Gateway(S.lender(), { trap, onEvent: e => { log.push(e); for (const r of screens) r.write(`data: ${JSON.stringify(e)}\n\n`); } });
  for (const r of screens) r.write(`event: reset\ndata: ${JSON.stringify({ trap })}\n\n`);
}
reset();
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, now = Date.now() + skew;
  if (p === '/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    res.write(`event: reset\ndata: ${JSON.stringify({ trap })}\n\n`); for (const e of log) res.write(`data: ${JSON.stringify(e)}\n\n`);
    screens.add(res); return req.on('close', () => screens.delete(res));
  }
  if (p === '/reset' && req.method === 'POST') { reset(); return send(res, 200, { ok: true }); }
  if (p === '/suspects') return send(res, 200, gw.suspects());
  if (p.startsWith('/api/')) {
    if (req.headers['x-api-key'] !== KEY) return send(res, 401, { ok: false, error: 'BAD_KEY' });
    const session = req.headers['x-session'] || req.socket.remoteAddress;
    if (p === '/api/balance') return send(res, 200, gw.handle(session, { op: 'balance' }, now));
    const rec = p.match(/^\/api\/records\/(\d+)$/); if (rec) return send(res, 200, gw.handle(session, { op: 'record', id: +rec[1] }, now));
    if (p === '/api/transfers' && req.method === 'POST') {
      let body = ''; req.on('data', d => { body += d; if (body.length > 1e4) req.destroy(); });
      return req.on('end', () => { let b; try { b = JSON.parse(body); } catch { return send(res, 400, { ok: false, error: 'INVALID_REQUEST' }); }
        send(res, 200, gw.handle(session, { op: 'transfer', account: String(b.account || ''), bank: String(b.bank || '').slice(0, 40), amount: b.amount, file: b.file }, now)); });
    }
    return send(res, 404, { ok: false, error: 'NOT_FOUND' });
  }
  const file = path.join(__dirname, 'public', path.normalize(p === '/' ? '/index.html' : p));
  if (!file.startsWith(path.join(__dirname, 'public') + path.sep)) return send(res, 403, {});
  fs.readFile(file, (e, d) => e ? send(res, 404, {}) : (res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' }), res.end(d)));
}).listen(PORT, '127.0.0.1', () => console.log(`₹1 Trap is ${trap ? 'ON' : 'OFF'}\nLive screen: http://localhost:${PORT}/?live\nIn a second terminal, run: node attacker.js`));
