// Fake Stripe (port 4311) and a fake Linktree page (port 4312) for the UI test.
const http = require('http'); const sessions = {};
http.createServer((req, res) => { let raw = ''; req.on('data', c => raw += c); req.on('end', () => { const f = Object.fromEntries(new URLSearchParams(raw)), u = req.url.replace(/^\/v1\//, ''); const j = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u === 'account') return j({ id: 'acct_own', settings: { dashboard: { display_name: 'Zoe Studio' } } });
  if (u === 'checkout/sessions') { const id = 'cs_' + Math.random().toString(36).slice(2); sessions[id] = { id, url: f.success_url.replace('{CHECKOUT_SESSION_ID}', id), payment_status: 'paid', status: 'complete', metadata: { user: f['metadata[user]'] }, customer_details: { email: f.customer_email }, subscription: f.mode === 'subscription' ? { id: 'sub_1', current_period_end: Math.floor(Date.now() / 1e3) + 2592000 } : null }; return j(sessions[id]); }
  let m; if ((m = u.match(/^checkout\/sessions\/([^?]+)/))) return j(sessions[m[1]] || {});
  if (u.startsWith('subscriptions/')) return j({ id: 'sub_1', status: 'active', current_period_end: Math.floor(Date.now() / 1e3) + 2592000 });
  res.writeHead(404); res.end('{}'); }); }).listen(4311);
http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(`<html><head><meta property="og:title" content="Zoe | Linktree"><meta property="og:description" content="Ceramics"></head><body><a href="https://shop.example.com">My shop</a><a href="https://instagram.com/zoe"></a><a href="https://blog.example.com/post">Latest post</a></body></html>`); }).listen(4312);
