// End-to-end API test with a fake Stripe and a fake Linktree page. Run: node tools/api-test.js
const http = require('http'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const DATA = '/tmp/tapto-test-' + Date.now(), PORT = 4310, SP = 4311, LP = 4312, B = `http://localhost:${PORT}`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const sessions = {}, accts = {}; let lastForm = null, lastAcct = null, lastKey = null;
const stripe = http.createServer((req, res) => { let raw = ''; req.on('data', c => raw += c); req.on('end', () => { const f = Object.fromEntries(new URLSearchParams(raw)), u = req.url.replace(/^\/v1\//, ''); lastAcct = req.headers['stripe-account'] || null; lastKey = req.headers.authorization;
  const j = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u === 'account') return /bad/.test(lastKey) ? (res.writeHead(401), res.end('{"error":{"message":"Invalid API Key"}}')) : j({ id: 'acct_own', email: 'own@ex.com', settings: { dashboard: { display_name: 'Own Shop' } } });
  if (u === 'checkout/sessions' && req.method === 'POST') { lastForm = f; const id = 'cs_' + Math.random().toString(36).slice(2); sessions[id] = { id, url: 'https://checkout.stripe.test/' + id, payment_status: 'unpaid', status: 'open', metadata: { user: f['metadata[user]'] }, customer_details: { email: f.customer_email }, subscription: f.mode === 'subscription' ? { id: 'sub_1', current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 } : null }; return j(sessions[id]); }
  let m; if ((m = u.match(/^checkout\/sessions\/([^?]+)/))) return j(sessions[m[1]] || {});
  if (u === 'accounts' && req.method === 'POST') { accts.acct_c1 = { id: 'acct_c1', charges_enabled: false, email: f.email }; return j(accts.acct_c1); }
  if (u === 'account_links') return j({ url: 'https://connect.stripe.test/onboard/' + f.account });
  if ((m = u.match(/^accounts\/(\w+)\/login_links/))) return j({ url: 'https://connect.stripe.test/dash' });
  if ((m = u.match(/^accounts\/(\w+)$/))) return j(accts[m[1]]);
  if (u.startsWith('subscriptions/')) return j({ id: 'sub_1', status: 'active', current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 });
  res.writeHead(404); res.end('{}'); }); }).listen(SP);
const LT = `<html><head><meta property="og:title" content="Sam Rivera | Linktree"></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { account: { pageTitle: 'Sam Rivera', description: 'Chef & cookbook author', profilePictureUrl: 'https://ugc.production.linktr.ee/a.jpg', username: 'samr' }, links: [{ title: 'New cookbook', url: 'https://shop.example.com/book' }, { title: 'YouTube recipes', url: 'https://youtube.com/@sam' }], socialLinks: [{ type: 'INSTAGRAM', url: 'https://instagram.com/samr' }, { type: 'TIKTOK', url: 'https://www.tiktok.com/@samr' }] } } })}</script></body></html>`;
const lt = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(LT); }).listen(LP);
const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATA_DIR: DATA, STRIPE_SECRET_KEY: 'sk_test_platform', STRIPE_API: `http://localhost:${SP}/v1/`, STRIPE_CONNECT: '1', FEE_FREE: '5', SHIPVOLTA_API_KEY: '', IMPORT_TEST_URL: `http://localhost:${LP}/samr` }, stdio: 'inherit' });
async function call(p, method = 'GET', body, tok, h = {}) { const r = await fetch(B + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (iPhone) Mobile', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...h }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (_) { j = { text: t }; } return { s: r.status, j, h: r.headers }; }
(async () => { await new Promise(r => setTimeout(r, 700));
  let r = await call('/api/info'); ok(r.j.connect === true && r.j.pro === 6, 'info');
  r = await call('/api/handle/ap'); ok(!r.j.ok, 'short handle'); r = await call('/api/handle/app'); ok(!r.j.ok, 'reserved'); r = await call('/api/handle/sam.cooks'); ok(r.j.ok, 'free handle');
  r = await call('/api/register', 'POST', { email: 'sam@ex.com', password: 'short', handle: 'sam.cooks' }); ok(r.s === 400, 'short pw');
  r = await call('/api/register', 'POST', { email: 'sam@ex.com', password: 'password1', handle: 'sam.cooks', name: 'Sam' }); ok(r.s === 200 && r.j.token, 'register'); const T = r.j.token;
  r = await call('/api/register', 'POST', { email: 'x@ex.com', password: 'password1', handle: 'sam.cooks' }); ok(r.s === 409, 'handle taken');
  r = await call('/api/login', 'POST', { email: 'sam@ex.com', password: 'nope1234' }); ok(r.s === 401, 'bad login');
  r = await call('/api/me', 'GET', null, T); ok(r.j.handle === 'sam.cooks' && r.j.page.blocks.length === 2 && r.j.plan === 'free', 'me');
  // import
  r = await call('/api/import', 'POST', { url: 'evil.com/x' }, T); ok(r.s === 400, 'import host blocked');
  r = await call('/api/import', 'POST', { url: 'linktr.ee/samr' }, T); ok(r.s === 200 && r.j.name === 'Sam Rivera' && r.j.links.length === 2 && r.j.socials.length === 2 && r.j.socials[0].k === 'instagram', 'import parsed ' + JSON.stringify(r.j).slice(0, 200));
  // page save
  const blocks = [{ id: 'lnk1', t: 'link', title: 'Cookbook', url: 'shop.example.com/book', anim: 'shake', from: Date.now() + 864e5 }, { id: 'lnk2', t: 'link', title: 'Bad', url: 'javascript:alert(1)' }, { id: 'tip1', t: 'tip', title: 'Tip me', amounts: [2, 5, 5000] }, { id: 'prd1', t: 'prod', title: 'Recipe pack', price: 12.5, deliverUrl: 'https://drive.example.com/pack', deliverNote: 'Enjoy!' }, { id: 'sub1', t: 'sub', title: 'News' }, { id: 'emb1', t: 'embed', url: 'https://youtu.be/dQw4w9WgXcQ' }, { id: 'x', t: 'weird' }];
  r = await call('/api/page', 'PUT', { name: 'Sam <b>Rivera</b>', bio: 'Chef', blocks, socials: [{ k: 'instagram', v: '@samr' }, { k: 'nope', v: 'x' }], theme: { id: 'neon', bg: { c1: 'red;}' }, btn: { style: 'glass' } }, sensitive: false, currency: 'eur', branding: false }, T);
  const pg = r.j.page; ok(pg.blocks[0].url === 'https://shop.example.com/book' && pg.blocks[1].url === '' && pg.blocks[2].amounts.join() === '2,5' && pg.blocks[6].t === 'link', 'cleaned blocks');
  ok(pg.socials.length === 1 && pg.theme.id === 'neon' && !pg.theme.bg.c1 && pg.theme.btn.style === 'glass' && pg.currency === 'eur', 'cleaned theme');
  // locked link, map, faq, gallery, meta guard
  r = await call('/api/page', 'PUT', { blocks: [...pg.blocks, { id: 'lock1', t: 'link', title: 'VIP', url: 'https://vip.example.com', lock: 'code', code: 'Secret9' }, { id: 'age1', t: 'link', title: 'After dark', url: 'https://x.example.com', lock: 'age' }, { id: 'map1', t: 'map', addr: 'Shibuya, Tokyo' }, { id: 'faq1', t: 'faq', items: [{ q: 'Ship?', a: 'Yes' }] }, { id: 'gal1', t: 'gallery', imgs: ['https://img.example.com/a.jpg', 'javascript:x'] }] }, T);
  ok(r.j.page.blocks.find(b => b.id === 'gal1').imgs.length === 1, 'gallery cleaned');
  r = await call('/sam.cooks'); ok(!r.j.text.includes('Secret9') && r.j.text.includes('data-lock="code"') && r.j.text.includes('maps.google.com/maps?q=Shibuya') && r.j.text.includes('<summary>Ship?</summary>'), 'lock hidden, map, faq');
  r = await call('/go/sam.cooks/lock1'); ok(r.h.get('location') === '/sam.cooks', 'locked link needs code');
  r = await call('/api/unlock/sam.cooks/lock1', 'POST', { code: 'nope' }); ok(r.s === 400, 'wrong code');
  r = await call('/api/unlock/sam.cooks/lock1', 'POST', { code: 'secret9' }); ok(r.s === 200 && /\?k=/.test(r.j.url), 'right code');
  r = await call(r.j.url); ok(r.h.get('location') === 'https://vip.example.com', 'unlocked redirect');
  r = await call('/api/meta', 'POST', { url: 'http://localhost:4310/' }, T); ok(r.s === 400, 'meta refuses local');
  r = await call('/api/meta', 'POST', { url: 'http://127.0.0.1/' }, T); ok(r.s === 400, 'meta refuses ip');
  r = await call('/api/page', 'PUT', { blocks: pg.blocks }, T);
  { // contact card: visitors save the creator's number in one tap
    const cur = (await call('/api/page', 'PUT', {}, T)).j.page || {}; const keep = cur.blocks || [];
    r = await call('/api/page', 'PUT', { blocks: [...keep, { id: 'vc1', t: 'vcard', title: 'Save my contact', name: 'Sam Rivera', org: 'Sam Cooks', phone: '+44 7700 900123 <b>', email: 'bad', site: 'javascript:alert(1)' }] }, T);
    const vc = (r.j.page || {}).blocks && r.j.page.blocks.find(b => b.id === 'vc1'); ok(vc && vc.phone === '+44 7700 900123 ' && vc.email === '' && !vc.site, 'contact card cleaned (phone, bad email and unsafe link dropped)');
    const html = (await call('/' + (r.j.page || {}).handle)).j.text || ''; const m = html.match(/href="data:text\/vcard;charset=utf-8,([^"]+)"/); const card = m ? decodeURIComponent(m[1]) : '';
    ok(card.includes('FN:Sam Rivera') && card.includes('TEL;TYPE=CELL:+44 7700 900123') && card.includes('ORG:Sam Cooks') && /download="Sam Rivera.vcf"/.test(html), 'page has a Save my contact button with a vCard'); }
  // public page
  r = await call('/sam.cooks'); const html = r.j.text; ok(r.s === 200 && html.includes('Sam &lt;b&gt;Rivera&lt;/b&gt;') && !html.includes('<b>Rivera'), 'escaped name');
  ok(html.includes('Cookbook'), 'free plan: scheduling is Pro, so the link shows');
  ok(html.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ') && html.includes('Make your own Tapto') && !html.includes('tp-btn tp-anim'), 'embed, badge forced on free, no anim');
  ok(html.includes('"@type":"ProfilePage"') && html.includes('og:title'), 'seo');
  r = await call('/Sam.Cooks'); ok(r.s === 301, 'case redirect'); r = await call('/nobody-here'); ok(r.s === 404, '404 page'); r = await call('/app/look'); ok(r.s === 200 && r.j.text.includes('id="root"'), 'app route');
  // views and clicks
  r = await call('/api/v/sam.cooks', 'POST', { r: 'https://l.instagram.com/x' }, null, { 'Accept-Language': 'en-GB,en' }); ok(r.s === 200, 'view');
  await call('/api/v/sam.cooks', 'POST', { r: '' }, null, { 'cf-ipcountry': 'US' });
  await call('/api/v/sam.cooks', 'POST', { r: '' }, null, { 'User-Agent': 'Googlebot' });
  r = await call('/go/sam.cooks/lnk1'); ok(r.s === 302 && r.h.get('location') === 'https://shop.example.com/book', 'click redirect');
  r = await call('/go/sam.cooks/lnk2'); ok(r.s === 302 && r.h.get('location') === '/sam.cooks', 'bad link goes home');
  await new Promise(r => setTimeout(r, 50));
  r = await call('/api/stats?days=7', 'GET', null, T); ok(r.j.total.v === 2 && r.j.total.c === 2 && r.j.blocks.lnk1 === 1 && r.j.refs.some(x => x[0] === 'instagram.com') && r.j.countries.some(x => x[0] === 'GB') && r.j.devices.mobile === 2 && r.j.locked, 'stats ' + JSON.stringify(r.j.total));
  r = await call('/api/stats?days=365', 'GET', null, T); ok(r.j.days.length === 28, 'free capped at 28 days');
  // subscribe
  r = await call('/api/sub/sam.cooks', 'POST', { email: 'fan@ex.com', b: 'sub1' }); ok(r.s === 200, 'sub'); await call('/api/sub/sam.cooks', 'POST', { email: 'FAN@ex.com' }); r = await call('/api/sub/sam.cooks', 'POST', { email: 'bad' }); ok(r.s === 400, 'bad sub email');
  r = await call('/api/subs', 'GET', null, T); ok(r.j.subs.length === 1, 'one sub (deduped)');
  // payments before Stripe
  r = await call('/api/pay/sam.cooks/tip1', 'POST', { amount: 5, email: 'fan@ex.com' }); ok(r.s === 400 && /not switched on/.test(r.j.error), 'no payments yet');
  // Connect onboarding
  r = await call('/api/stripe/connect', 'POST', null, T); ok(r.j.url === 'https://connect.stripe.test/onboard/acct_c1', 'connect link');
  r = await call('/api/stripe/check', 'POST', null, T); ok(r.j.stripe && !r.j.stripe.ready, 'not ready yet'); accts.acct_c1.charges_enabled = true;
  r = await call('/api/stripe/check', 'POST', null, T); ok(r.j.stripe.ready && r.j.stripe.fee === 5, 'ready, fee 5');
  r = await call('/api/pay/sam.cooks/tip1', 'POST', { amount: 0.2, email: 'fan@ex.com' }); ok(r.s === 400, 'tip too small');
  r = await call('/api/pay/sam.cooks/tip1', 'POST', { amount: 5, email: 'fan@ex.com', note: 'Love it' }); ok(r.s === 200 && /checkout\.stripe\.test/.test(r.j.url), 'tip checkout');
  ok(lastAcct === 'acct_c1' && lastForm['payment_intent_data[application_fee_amount]'] === '25' && lastForm['line_items[0][price_data][unit_amount]'] === '500' && lastForm['line_items[0][price_data][currency]'] === 'eur', 'connect fee + amount ' + JSON.stringify(lastForm));
  const tipSess = Object.keys(sessions).pop();
  r = await call('/api/paid/sam.cooks', 'POST', { session: tipSess }); ok(r.s === 400, 'unpaid not confirmed'); sessions[tipSess].payment_status = 'paid';
  r = await call('/api/paid/sam.cooks', 'POST', { session: tipSess }); ok(r.s === 200 && r.j.kind === 'tip' && !r.j.deliver, 'tip confirmed');
  r = await call('/api/pay/sam.cooks/prd1', 'POST', { amount: 1, email: 'buyer@ex.com' }); ok(r.s === 200 && lastForm['line_items[0][price_data][unit_amount]'] === '1250', 'product uses its price');
  const pSess = Object.keys(sessions).pop(); sessions[pSess].payment_status = 'paid';
  r = await call('/api/orders', 'GET', null, T); ok(r.j.orders.length === 2 && r.j.orders.find(o => o.kind === 'prod'), 'open order settled on list');
  r = await call('/api/paid/sam.cooks', 'POST', { session: pSess }); ok(r.j.deliver && r.j.deliver.url === 'https://drive.example.com/pack' && r.j.deliver.note === 'Enjoy!', 'product delivery');
  r = await call('/api/stats?days=7', 'GET', null, T); ok(Math.abs(r.j.earned - (5 - .25 + 12.5 - .63)) < 0.02 && r.j.sales === 2, 'earned after fees ' + r.j.earned);
  // own key mode
  r = await call('/api/stripe/key', 'POST', { key: 'pk_live_123' }, T); ok(r.s === 400, 'publishable key refused');
  r = await call('/api/stripe/key', 'POST', { key: 'sk_test_badbadbadbad' }, T); ok(r.s === 400, 'stripe rejects bad key');
  r = await call('/api/stripe/key', 'POST', { key: 'sk_test_goodgoodgood1' }, T); ok(r.j.stripe.mode === 'key' && r.j.stripe.ready && r.j.stripe.name === 'Own Shop' && !('key' in r.j.stripe), 'own key, not echoed');
  await call('/api/pay/sam.cooks/tip1', 'POST', { amount: 3, email: 'fan@ex.com' }); ok(lastKey === 'Bearer sk_test_goodgoodgood1' && !lastAcct && !lastForm['payment_intent_data[application_fee_amount]'], 'own key: no fee, own account');
  // Pro
  r = await call('/api/billing/checkout', 'POST', null, T); ok(r.s === 200 && lastForm.mode === 'subscription' && lastForm['line_items[0][price_data][unit_amount]'] === '600', 'pro checkout');
  const ps = Object.keys(sessions).pop(); sessions[ps].status = 'complete';
  r = await call('/api/billing/confirm', 'POST', { session: ps }, T); ok(r.j.plan === 'pro', 'pro on');
  r = await call('/sam.cooks'); ok(!r.j.text.includes('Cookbook') && !r.j.text.includes('tp-btn tp-anim') && !r.j.text.includes('Make your own Tapto') && r.j.text.includes('tp-ver'), 'pro: scheduled link hidden, badge off, verified');
  r = await call('/api/stats?days=365', 'GET', null, T); ok(r.j.days.length === 365 && !r.j.locked, 'pro year stats');
  r = await call('/api/me/domain', 'POST', { name: 'links.sam.com' }, T); ok(r.s === 400 && /not switched on/.test(r.j.error), 'domains off without key');
  // rename
  r = await call('/api/me', 'PUT', { handle: 'chef.sam' }, T); ok(r.j.handle === 'chef.sam' && r.j.page.handle === 'chef.sam', 'rename');
  r = await call('/sam.cooks'); ok(r.s === 404, 'old gone'); r = await call('/api/subs', 'GET', null, T); ok(r.j.subs.length === 1, 'subs moved');
  r = await call('/api/orders', 'GET', null, T); ok(r.j.orders.length >= 2, 'orders moved');
  // upload
  const png = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c50000000049454e44ae426082', 'hex').toString('base64');
  r = await call('/api/upload', 'POST', { data: png }, T); ok(/^\/u\/[\w-]+$/.test(r.j.url), 'upload'); const up = await fetch(B + r.j.url); ok(up.headers.get('content-type') === 'image/png', 'served');
  r = await call('/api/upload', 'POST', { data: 'data:text/html;base64,PGI+' }, T); ok(r.s === 400, 'html upload refused');
  // password + delete
  r = await call('/api/me', 'PUT', { current: 'wrong', password: 'newpass12' }, T); ok(r.s === 400, 'wrong current pw');
  r = await call('/api/me', 'DELETE', { password: 'password1' }, T); ok(r.s === 200, 'delete'); r = await call('/chef.sam'); ok(r.s === 404, 'page gone'); r = await call('/api/me', 'GET', null, T); ok(r.s === 401, 'session gone');
  r = await call('/sitemap.xml'); ok(r.s === 200, 'sitemap');
  console.log(`${pass} passed, ${fail} failed`); srv.kill(); stripe.close(); lt.close(); fs.rmSync(DATA, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
