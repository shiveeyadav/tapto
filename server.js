// Tapto — a link-in-bio page builder like Linktree. One page for all your links, with tips, products, e-mail sign-ups,
// bookings, videos and music, a dozen themes, analytics, a QR code, your own domain, and an AI that builds the page for you.
// Zero dependencies: Node 18+. Data in DATA_DIR/db.json, uploaded pictures in DATA_DIR/files.
//
//   PUBLIC_URL            public address, e.g. https://tapto.shipvolta.com
//   RESEND_API_KEY, MAIL_FROM   e-mails: password reset, receipts, "you got a tip"
//   STRIPE_SECRET_KEY     Tapto Pro through Stripe Checkout (CURRENCY, default usd; PRO_PRICE, default 6)
//   STRIPE_CONNECT=1      creators get paid through Stripe Connect (Express) on the Tapto Stripe account;
//                         FEE_FREE (default 5) is the % Tapto keeps on Free, Pro pays 0%. Without it creators add their own Stripe key.
//   MINIMAX_API_KEY       "Build my page with AI" (MINIMAX_BASE_URL, MINIMAX_MODEL)
//   SHIPVOLTA_API_KEY     custom domains for Pro pages through the Shipvolta API
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const R = require('./public/render.js');
const PORT = process.env.PORT || 3000, DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data'), PUB = path.join(__dirname, 'public');
const FILES = path.join(DATA_DIR, 'files'); fs.mkdirSync(FILES, { recursive: true });
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const RESEND = process.env.RESEND_API_KEY || '', MAIL_FROM = process.env.MAIL_FROM || 'Tapto <onboarding@resend.dev>';
const STRIPE = process.env.STRIPE_SECRET_KEY || '', CONNECT = !!STRIPE && process.env.STRIPE_CONNECT === '1', STRIPE_API = process.env.STRIPE_API || 'https://api.stripe.com/v1/';
const CURRENCY = (process.env.CURRENCY || 'usd').toLowerCase(), PRO_PRICE = +(process.env.PRO_PRICE || 6), FEE_FREE = +(process.env.FEE_FREE ?? 5);
const MM_KEY = process.env.MINIMAX_API_KEY || '', MM_BASE = (process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1').replace(/\/$/, ''), MM_MODEL = process.env.MINIMAX_MODEL || 'MiniMax-M3';
const SV_KEY = process.env.SHIPVOLTA_API_KEY || '', SV_API = (process.env.SHIPVOLTA_API || 'https://shipvolta.com/api/v1/').replace(/\/?$/, '/');
const CURRENCIES = ['usd', 'eur', 'gbp', 'inr', 'cad', 'aud', 'brl', 'jpy', 'mxn', 'sgd', 'chf', 'sek', 'nzd', 'zar', 'pln'];
const RESERVED = new Set('app api go u login signup register reset logout admin pricing help support terms privacy about blog static assets www tapto settings dashboard me new edit page pages explore discover templates features shop store mail email billing account accounts docs status'.split(' '));

// ---------- storage ----------
const DB_FILE = path.join(DATA_DIR, 'db.json');
let db = { users: {}, sessions: {}, pages: {}, stats: {}, subs: {}, orders: {}, files: {}, resets: {} };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) }; } catch (_) {}
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db)); fs.renameSync(DB_FILE + '.tmp', DB_FILE); }, 150); };
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { clearTimeout(saveT); fs.writeFileSync(DB_FILE, JSON.stringify(db)); } catch (_) {} process.exit(0); });

// ---------- helpers ----------
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
const checkPw = (pw, h) => { const [salt, x] = String(h).split(':'); if (!salt || !x) return false; return crypto.timingSafeEqual(Buffer.from(x, 'hex'), crypto.scryptSync(pw, salt, 32)); };
const id = (n = 8) => crypto.randomBytes(n).toString('base64url');
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n);
const cleanML = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const rate = new Map(); const limited = (k, max, ms) => { const a = (rate.get(k) || []).filter(t => Date.now() - t < ms); if (a.length >= max) return true; a.push(Date.now()); rate.set(k, a); return false; };
setInterval(() => { for (const [k, a] of rate) if (!a.some(t => Date.now() - t < 864e5)) rate.delete(k); }, 36e5).unref();
const planOf = u => (u && u.plan === 'pro' && (u.planUntil || 0) > Date.now() ? 'pro' : 'free');
const handleOk = h => /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/.test(h) && h.length >= 3 && !RESERVED.has(h) && !/\.\.|__|--/.test(h) && !/\.(js|css|svg|png|ico|txt|xml|json|html?|webp|jpe?g|gif|map|webmanifest)$/.test(h);
const pageOf = u => u && u.handle && db.pages[u.handle];
const base = req => PUBLIC_URL || ((req.headers['x-forwarded-proto'] || 'http') + '://' + req.headers.host);
async function mail(to, subject, html) { if (!RESEND || !to) return false; try { const r = await fetch(process.env.RESEND_API || 'https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + RESEND, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: MAIL_FROM, to, subject, html }), signal: AbortSignal.timeout(15000) }); return r.ok; } catch (_) { return false; } }
const mailBox = (title, body, cta, link) => `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1a1446"><div style="font-weight:900;font-size:20px;margin-bottom:18px">Tapto</div><h2 style="margin:0 0 12px">${title}</h2>${body}${cta ? `<p style="margin:24px 0"><a href="${link}" style="background:#1a1446;color:#ffd23f;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">${cta}</a></p>` : ''}</div>`;
async function stripe(p, form, opt = {}) { // opt.key: the creator's own key; opt.acct: a Connect account
  const r = await fetch(STRIPE_API + p, { method: form ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + (opt.key || STRIPE), ...(opt.acct ? { 'Stripe-Account': opt.acct } : {}), ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: form ? new URLSearchParams(form) : undefined, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'The payment service did not answer. Try again.'); return j; }
const payOpt = u => u.stripe && u.stripe.mode === 'key' ? { key: u.stripe.key } : u.stripe && u.stripe.mode === 'connect' ? { acct: u.stripe.acct } : null;
const canTakePay = u => !!(u && u.stripe && u.stripe.ready && (u.stripe.mode === 'key' || CONNECT));
const periodEnd = s => ((s.current_period_end || (s.items && s.items.data && s.items.data[0] && s.items.data[0].current_period_end) || 0) * 1000);
async function refreshPlan(u) { if (!STRIPE || !u.sub || (u.checkedAt || 0) > Date.now() - 6 * 36e5) return; u.checkedAt = Date.now();
  try { const s = await stripe('subscriptions/' + encodeURIComponent(u.sub)); if (['active', 'trialing'].includes(s.status)) u.planUntil = periodEnd(s) + 6 * 36e5; else if (['canceled', 'unpaid', 'incomplete_expired'].includes(s.status)) u.planUntil = 0; save(); } catch (_) {} }

// ---------- page data ----------
const TYPES = ['link', 'head', 'text', 'image', 'embed', 'sub', 'tip', 'prod', 'book', 'form', 'count', 'div', 'map', 'faq', 'gallery', 'vcard'];
const imgOk = u => { u = String(u || ''); return /^\/u\/[\w-]+$/.test(u) || /^https:\/\/[^\s"'<>()]+$/.test(u) ? u.slice(0, 600) : ''; };
const col = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? String(c) : undefined;
function cleanBlock(b) {
  const t = TYPES.includes(b.t) ? b.t : 'link', o = { id: /^[\w-]{3,16}$/.test(b.id || '') ? b.id : id(5), t, on: b.on !== false };
  if (b.title != null) o.title = clean(b.title, 120);
  if (['link', 'image', 'embed', 'book', 'form'].includes(t)) o.url = R.safeUrl(clean(b.url, 1000));
  if (['sub', 'tip', 'prod', 'book', 'form'].includes(t)) { o.desc = clean(b.desc, 300); if (b.cta) o.cta = clean(b.cta, 30); }
  if (t === 'link') { o.thumb = imgOk(b.thumb); o.layout = b.layout === 'feature' ? 'feature' : 'classic'; o.anim = ['shake', 'pulse', 'glow'].includes(b.anim) ? b.anim : ''; o.from = +b.from > 0 ? +b.from : 0; o.to = +b.to > 0 ? +b.to : 0; }
  if (t === 'link') { o.lock = ['code', 'age'].includes(b.lock) ? b.lock : ''; if (o.lock === 'code') o.code = clean(b.code, 40); }
  if (t === 'map') { o.addr = clean(b.addr, 200); if (b.cta) o.cta = clean(b.cta, 30); }
  if (t === 'faq') o.items = (Array.isArray(b.items) ? b.items : []).slice(0, 20).map(x => ({ q: clean(x && x.q, 200), a: cleanML(x && x.a, 800) })).filter(x => x.q || x.a);
  if (t === 'gallery') o.imgs = (Array.isArray(b.imgs) ? b.imgs : []).map(imgOk).filter(Boolean).slice(0, 12);
  if (t === 'text') o.body = cleanML(b.body, 1200);
  if (t === 'image') { o.img = imgOk(b.img); o.alt = clean(b.alt, 200); }
  if (t === 'tip') o.amounts = (Array.isArray(b.amounts) ? b.amounts : [3, 5, 10]).map(Number).filter(n => n >= 1 && n <= 1000).slice(0, 4).map(n => Math.round(n * 100) / 100);
  if (t === 'prod') { o.img = imgOk(b.img); o.price = Math.min(10000, Math.max(1, Math.round((+b.price || 1) * 100) / 100)); o.deliverUrl = R.safeUrl(clean(b.deliverUrl, 1000)); o.deliverNote = clean(b.deliverNote, 500); o.anim = ['shake', 'pulse', 'glow'].includes(b.anim) ? b.anim : ''; }
  if (t === 'count') o.at = +b.at > 0 ? +b.at : 0;
  if (t === 'vcard') { for (const k of ['name', 'org', 'role']) o[k] = clean(b[k], 80); o.phone = clean(b.phone, 30).replace(/[^\d+() -]/g, ''); o.email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean(b.email, 120)) ? clean(b.email, 120) : ''; o.site = R.safeUrl(clean(b.site, 300)); if (b.cta) o.cta = clean(b.cta, 30); }
  if (t === 'book' || t === 'form') o.anim = ['shake', 'pulse', 'glow'].includes(b.anim) ? b.anim : '';
  return o;
}
// ---------- Explore: pages whose owners chose to be listed, so new visitors discover creators (and Tapto) ----------
const EXPLORE_CATS = { creator: 'Creators', music: 'Music', business: 'Small business', food: 'Food and drink', fitness: 'Fitness and health', fashion: 'Fashion and beauty', tech: 'Tech', education: 'Education', art: 'Art and design', travel: 'Travel', other: 'Other' };
const PLACEHOLDER = /^https:\/\/(example\.com|youtube\.com)\/?$/; // the starter page's sample links do not count
const listed = pg => pg.explore && !pg.sensitive && pg.on !== false && (pg.blocks || []).filter(b => b.on !== false && ((b.t === 'link' && !PLACEHOLDER.test(b.url || '')) || b.t === 'prod' || b.t === 'embed')).length >= 1;
function explorePage(req, cat, q) {
  const all = Object.values(db.pages).filter(listed), views = h => { const st = db.stats[h] || {}; let v = 0; for (const d of Object.values(st)) v += (d && d.v) || 0; return v; };
  let list = all.filter(pg => (!cat || pg.cat === cat) && (!q || (pg.name + ' ' + pg.handle + ' ' + (pg.bio || '')).toLowerCase().includes(q.toLowerCase())));
  list = list.map(pg => ({ pg, v: views(pg.handle) })).sort((a, b) => b.v - a.v || b.pg.updated - a.pg.updated).slice(0, 120).map(x => x.pg);
  const E = R.esc, card = pg => { const L = R.look(pg), bg = L.bg.type === 'grad' ? `linear-gradient(${L.bg.angle || 160}deg,${L.bg.c1},${L.bg.c2 || L.bg.c1})` : L.bg.c1 || '#fff';
    const lum = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 0; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }, bgc = L.bg.c1 || '#ffffff', bt = Math.abs(lum(L.btn.c) - lum(bgc)) < 0.25 ? (L.text || '#1a1446') : (L.btn.c || '#1a1446');
    return `<a class="xc" href="/${E(pg.handle)}" style="--bg:${E(bg)};--tx:${E(L.text || '#1a1446')};--bt:${E(bt)};--av:${E(lum(bt) > 0.6 ? '#1a1446' : '#ffffff')}"><span class="xa">${pg.avatar ? `<img src="${E(pg.avatar)}" alt="" loading="lazy">` : E((pg.name || pg.handle)[0].toUpperCase())}</span><b>${E(pg.name || pg.handle)}</b><small>@${E(pg.handle)}</small><p>${E(String(pg.bio || '').slice(0, 90))}</p><i></i><i></i></a>`; };
  const cats = [...new Set(all.map(p => p.cat || 'other'))];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${cat ? E(EXPLORE_CATS[cat]) + ' on ' : 'Explore '}Tapto: link-in-bio pages</title><meta name="description" content="Discover creators, shops and makers on Tapto, the link-in-bio page builder.">
<link rel="canonical" href="${base(req)}/explore${cat ? '?c=' + cat : ''}"><link rel="icon" href="/icon.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700;800&display=swap">
<style>body{margin:0;font-family:'Bricolage Grotesque',system-ui,sans-serif;background:#fdfbf4;color:#1a1446}a{color:inherit}.xt{display:flex;align-items:center;justify-content:space-between;padding:16px 22px;max-width:1180px;margin:0 auto}.xt .lg{font-weight:800;font-size:22px;text-decoration:none}.xt .go{background:#1a1446;color:#fff;text-decoration:none;padding:10px 16px;border-radius:999px;font-weight:700}
.xh{max-width:1180px;margin:0 auto;padding:20px 22px 6px}.xh h1{font-size:clamp(34px,6vw,64px);margin:0;letter-spacing:-.02em;line-height:1}.xh p{font-size:18px;opacity:.8}.xs{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.xs a{padding:8px 14px;border-radius:999px;border:2px solid #1a1446;text-decoration:none;font-weight:700;font-size:14px}.xs a.on{background:#1a1446;color:#fff}
form{display:flex;gap:8px;max-width:420px}form input{flex:1;padding:11px 14px;border-radius:999px;border:2px solid #1a1446;font:inherit}form button{padding:0 16px;border-radius:999px;border:0;background:#ffd23f;font:inherit;font-weight:800}
.xg{max-width:1180px;margin:0 auto;padding:18px 22px 60px;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}.xc{background:var(--bg);color:var(--tx);border-radius:22px;padding:22px 16px 18px;text-decoration:none;text-align:center;display:flex;flex-direction:column;align-items:center;gap:3px;border:2px solid #1a144614;transition:transform .15s}.xc:hover{transform:translateY(-3px)}
.xa{width:72px;height:72px;border-radius:50%;background:var(--bt);color:var(--av);display:grid;place-items:center;font-size:30px;font-weight:800;overflow:hidden;margin-bottom:6px}.xa img{width:100%;height:100%;object-fit:cover}.xc small{opacity:.7}.xc p{margin:6px 0 8px;font-size:14px;opacity:.85;min-height:2.6em}.xc i{display:block;width:86%;height:26px;border-radius:999px;background:var(--bt);opacity:.85;margin-top:6px}.xc i+i{opacity:.45}
.xe{max-width:1180px;margin:0 auto;padding:40px 22px;text-align:center}@media (prefers-reduced-motion:reduce){.xc{transition:none}}</style></head><body>
<header class="xt"><a class="lg" href="/">Tapto</a><a class="go" href="/signup">Make your page, free</a></header>
<section class="xh"><h1>Explore Tapto</h1><p>Creators, shops and makers with one link for everything they do.</p>
<form action="/explore"><input name="q" value="${E(q || '')}" placeholder="Search names and bios" aria-label="Search">${cat ? `<input type="hidden" name="c" value="${E(cat)}">` : ''}<button>Search</button></form>
<nav class="xs"><a href="/explore" class="${cat ? '' : 'on'}">All</a>${Object.entries(EXPLORE_CATS).filter(([k]) => cats.includes(k)).map(([k, l]) => `<a href="/explore?c=${k}" class="${cat === k ? 'on' : ''}">${E(l)}</a>`).join('')}</nav></section>
${list.length ? `<main class="xg">${list.map(card).join('')}</main>` : `<div class="xe"><h2>${q || cat ? 'Nothing here yet.' : 'Be the first page in Explore.'}</h2><p>Make your Tapto page and switch on "Show my page in Explore".</p><a class="go" style="background:#1a1446;color:#fff;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:700" href="/signup">Make my page</a></div>`}
<script src="https://saintmichael-apps.shipvolta.com/launcher.js" data-app="tapto" data-position="bottom-left" defer></script></body></html>`; }
function cleanPage(b, pg) {
  if (b.name != null) pg.name = clean(b.name, 60);
  if (b.bio != null) pg.bio = cleanML(b.bio, 300);
  if (b.avatar != null) pg.avatar = imgOk(b.avatar);
  if (Array.isArray(b.socials)) pg.socials = b.socials.filter(s => s && R.SOCIAL[s.k]).slice(0, 16).map(s => ({ k: s.k, v: clean(s.v, 300) })).filter(s => s.v);
  if (b.socialPos != null) pg.socialPos = b.socialPos === 'bottom' ? 'bottom' : 'top';
  if (Array.isArray(b.blocks)) pg.blocks = b.blocks.slice(0, 100).map(cleanBlock);
  if (b.theme) { const t = b.theme, bg = t.bg || {}, btn = t.btn || {};
    pg.theme = { id: R.THEMES[t.id] ? t.id : 'lemonade', font: R.FONTS[t.font] ? t.font : undefined, text: col(t.text), anim: t.anim !== false,
      bg: { type: ['solid', 'grad', 'dots', 'grid', 'blobs', 'aura', 'image'].includes(bg.type) ? bg.type : undefined, c1: col(bg.c1), c2: col(bg.c2), c3: col(bg.c3), c4: col(bg.c4), angle: +bg.angle >= 0 && +bg.angle <= 360 ? +bg.angle : undefined, img: imgOk(bg.img) || undefined },
      btn: { style: ['fill', 'outline', 'hard', 'soft', 'glass', 'glow'].includes(btn.style) ? btn.style : undefined, shape: ['pill', 'round', 'soft', 'square'].includes(btn.shape) ? btn.shape : undefined, c: col(btn.c), tc: col(btn.tc), b: col(btn.b) } };
    for (const k of ['bg', 'btn']) for (const [x, v] of Object.entries(pg.theme[k])) if (v === undefined) delete pg.theme[k][x];
    for (const [x, v] of Object.entries(pg.theme)) if (v === undefined) delete pg.theme[x]; }
  if (b.seo) pg.seo = { title: clean(b.seo.title, 70), desc: clean(b.seo.desc, 160) };
  if (b.sensitive != null) pg.sensitive = !!b.sensitive;
  if (b.explore != null) pg.explore = !!b.explore; if (b.cat != null) pg.cat = EXPLORE_CATS[b.cat] ? b.cat : 'other';
  if (b.branding != null) pg.branding = !!b.branding;
  if (b.currency && CURRENCIES.includes(String(b.currency).toLowerCase())) pg.currency = String(b.currency).toLowerCase();
  if (b.notifySubs != null) pg.notifySubs = !!b.notifySubs;
  pg.updated = Date.now(); return pg;
}
const starter = (handle, name) => ({ handle, name: name || handle, bio: '', avatar: '', socials: [], socialPos: 'top', currency: CURRENCY, theme: { id: 'lemonade' }, branding: true, sensitive: false, created: Date.now(), updated: Date.now(),
  blocks: [{ id: id(5), t: 'link', title: 'My website', url: 'https://example.com', on: true, layout: 'classic' }, { id: id(5), t: 'link', title: 'Latest video', url: 'https://youtube.com', on: true, layout: 'classic' }] });
// what visitors get: Pro-only extras are dropped for Free pages
function forVisitors(pg, u) { const pro = planOf(u) === 'pro';
  return { page: { ...pg, verified: pro, blocks: (pg.blocks || []).map(b => { const { code, ...x } = b; return pro ? x : { ...x, from: 0, to: 0, anim: '' }; }) }, opts: { live: true, pro, branding: pro ? pg.branding !== false : true, home: PUBLIC_URL || 'https://tapto.shipvolta.com' } }; }
const meOut = u => { const pg = pageOf(u); return { email: u.email, name: u.name, handle: u.handle, plan: planOf(u), planUntil: u.planUntil || 0, cancelled: !!u.cancelled,
  stripe: u.stripe ? { mode: u.stripe.mode, ready: !!u.stripe.ready, name: u.stripe.name || '', fee: u.stripe.mode === 'connect' && planOf(u) !== 'pro' ? FEE_FREE : 0 } : null,
  domain: u.domain ? { name: u.domain.name, status: u.domain.status, error: u.domain.error || null, records: u.domain.records || [] } : null, page: pg, subs: (db.subs[u.handle] || []).length, created: u.created }; };

const SECRET = (() => { const f = path.join(DATA_DIR, 'secret'); try { return fs.readFileSync(f, 'utf8'); } catch (_) { const k = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, k); return k; } })();
const unlockTok = (h, b) => crypto.createHmac('sha256', SECRET).update(h + '|' + b.id + '|' + (b.code || '')).digest('base64url').slice(0, 22);
// the title and picture of a link, for the editor ("fill in from the link"); refuses addresses inside private networks
const dns = require('dns').promises, net = require('net');
const privateIp = ip => net.isIPv4(ip) ? /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip) : /^(::1|::|fc|fd|fe80|::ffff:(10|127|192\.168|169\.254)\.)/i.test(ip);
async function linkMeta(u) {
  let x; try { x = new URL(u); } catch (_) { throw new Error('That link does not look right.'); } if (!/^https?:$/.test(x.protocol) || net.isIP(x.hostname) || !x.hostname.includes('.')) throw new Error('That link does not look right.');
  const ips = await dns.lookup(x.hostname, { all: true }).catch(() => []); if (!ips.length || ips.some(a => privateIp(a.address))) throw new Error('That site could not be reached.');
  const r = await fetch(x, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaptoBot/1.0; +https://tapto.shipvolta.com)', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
  if (!r.ok || !/html/.test(r.headers.get('content-type') || '')) throw new Error('That page did not share a title.'); const html = (await r.text()).slice(0, 5e5);
  const meta = k => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i')); return m ? unent(m[1]).trim() : ''; };
  let img = meta('og:image') || meta('twitter:image'); try { img = img ? new URL(img, r.url).toString() : ''; } catch (_) { img = ''; }
  return { title: clean(meta('og:title') || unent((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim(), 120), image: /^https:\/\//.test(img) ? img.slice(0, 600) : '' }; }

// ---------- analytics ----------
const seen = new Map(); // ip+page+day → counted once per day as a unique visitor (memory only)
function bump(h, f) { const s = db.stats[h] = db.stats[h] || {}, d = s[day()] = s[day()] || { v: 0, uv: 0, c: {}, r: {}, g: {}, dv: {} }; f(d); save(); }
const devOf = ua => /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|iphone|android/i.test(ua) ? 'mobile' : 'desktop';
const countryOf = req => { const c = String(req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || '').toUpperCase(); if (/^[A-Z]{2}$/.test(c) && c !== 'XX') return c;
  const m = String(req.headers['accept-language'] || '').match(/^[a-z]{2,3}-([A-Z]{2})/i); return m ? m[1].toUpperCase() : '??'; };
const isBot = ua => !ua || /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|curl|wget|python/i.test(ua);
const refOf = (r, s) => { if (s) return clean(s, 40).toLowerCase(); try { const h = new URL(r).hostname.replace(/^(www|m|l|lm)\./, ''); return h ? ({ 't.co': 'x.com', 'twitter.com': 'x.com' }[h] || h) : 'direct'; } catch (_) { return 'direct'; } };
function statsFor(h, days) { const s = db.stats[h] || {}, out = []; const tot = { v: 0, uv: 0, c: 0 }, c = {}, r = {}, g = {}, dv = {};
  for (let i = days - 1; i >= 0; i--) { const k = day(Date.now() - i * 864e5), d = s[k] || { v: 0, uv: 0, c: {} }, cl = Object.values(d.c || {}).reduce((a, n) => a + n, 0);
    out.push({ day: k, v: d.v, uv: d.uv || 0, c: cl }); tot.v += d.v; tot.uv += d.uv || 0; tot.c += cl;
    for (const [m, o] of [[c, d.c], [r, d.r], [g, d.g], [dv, d.dv]]) for (const [x, n] of Object.entries(o || {})) m[x] = (m[x] || 0) + n; }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return { days: out, total: tot, ctr: tot.v ? Math.round(tot.c / tot.v * 1000) / 10 : 0, blocks: c, refs: top(r), countries: top(g), devices: dv }; }

// ---------- AI page builder (MiniMax, OpenAI-compatible) ----------
async function aiPage(prompt) {
  const sys = `You build link-in-bio pages. Reply with JSON only: {"name": string, "bio": string (max 140 chars, warm, first person), "theme": one of ${Object.keys(R.THEMES).join('|')},
"socials": [{"k": one of ${Object.keys(R.SOCIAL).join('|')}, "v": "@handle or link"}],
"blocks": [ {"t": "head", "title"} | {"t": "link", "title", "url"} | {"t": "text", "body"} | {"t": "tip", "title", "desc", "amounts": [3,5,10]} | {"t": "prod", "title", "desc", "price": number} | {"t": "sub", "title", "desc"} | {"t": "book", "title", "desc", "url"} | {"t": "embed", "url"} ]}.
Rules: 4 to 10 blocks, most important first; short button titles (2-5 words); only use real-looking https links the person gave, otherwise use https://example.com; add a tip or product only if it fits.`;
  const r = await fetch(MM_BASE + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + MM_KEY }, body: JSON.stringify({ model: MM_MODEL, temperature: 0.6, messages: [{ role: 'system', content: sys }, { role: 'user', content: prompt }] }), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.choices) throw new Error('The AI is not available right now. Try again in a minute.');
  const txt = String(j.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, ''), m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('The AI gave an unexpected answer. Try again with a little more detail.');
  const o = JSON.parse(m[0]); if (!Array.isArray(o.blocks) || !o.blocks.length) throw new Error('The AI did not suggest any blocks. Try again with more detail.');
  return cleanPage({ name: o.name, bio: o.bio, socials: o.socials, blocks: o.blocks.filter(b => TYPES.includes(b.t)), theme: { id: R.THEMES[o.theme] ? o.theme : 'lemonade' } }, {});
}

// ---------- import from Linktree and similar pages ----------
const IMPORT_HOSTS = ['linktr.ee', 'beacons.ai', 'bio.link', 'campsite.bio', 'solo.to', 'lnk.bio', 'linkin.bio', 'carrd.co', 'stan.store', 'hoo.be', 'milkshake.app', 'taplink.cc', 'linkpop.com', 'snipfeed.co', 'later.com'];
const SOC_HOSTS = { 'instagram.com': 'instagram', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'x.com': 'x', 'twitter.com': 'x', 'facebook.com': 'facebook', 'linkedin.com': 'linkedin', 'threads.net': 'threads', 'open.spotify.com': 'spotify', 'soundcloud.com': 'soundcloud', 'twitch.tv': 'twitch', 'discord.gg': 'discord', 'pinterest.com': 'pinterest', 'snapchat.com': 'snapchat', 't.me': 'telegram', 'wa.me': 'whatsapp', 'github.com': 'github', 'patreon.com': 'patreon' };
const unent = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x2F;/g, '/');
function parseImport(html, from) {
  const meta = k => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i')); return m ? unent(m[1]) : ''; };
  const out = { name: '', bio: '', avatar: '', links: [], socials: [] }, socialOf = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return SOC_HOSTS[h] || null; } catch (_) { return null; } };
  const nd = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/);
  if (nd) try { const pp = JSON.parse(nd[1]).props.pageProps || {}, a = pp.account || {};
    out.name = a.pageTitle || a.username || ''; out.bio = a.description || ''; out.avatar = a.profilePictureUrl || '';
    for (const l of [...(pp.pinnedLinks || []), ...(pp.links || a.links || [])]) { if (!l) continue; const th = /^https:\/\//.test(l.thumbnail || '') ? l.thumbnail : '';
      if (l.url && /^https?:/.test(l.url) && !out.links.some(x => x.url === l.url)) out.links.push({ title: l.title || '', url: l.url, thumb: th }); else if (!l.url && l.title && /HEADER/i.test(l.type || '')) out.links.push({ head: true, title: l.title }); }
    for (const s of pp.socialLinks || a.socialLinks || []) if (s && s.url) { const k = socialOf(s.url) || (String(s.type || '').toLowerCase() in R.SOCIAL ? String(s.type).toLowerCase() : null); if (k) out.socials.push({ k, v: s.url }); }
  } catch (_) {}
  if (!out.links.length) { const seenU = new Set(), host = new URL(from).hostname;
    for (const m of html.matchAll(/<a\b[^>]*href=["'](https?:\/\/[^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) { const u = unent(m[1]); let h; try { h = new URL(u).hostname; } catch (_) { continue; }
      if (h.endsWith(host) || IMPORT_HOSTS.some(x => h === x || h.endsWith('.' + x)) || seenU.has(u) || /privacy|terms|cookie|report|signup|login/i.test(u)) continue; seenU.add(u);
      const title = unent(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); const k = socialOf(u); if (k && !title) out.socials.push({ k, v: u }); else out.links.push({ title: title || u, url: u }); } }
  if (!out.name) out.name = meta('og:title').replace(/\s*[|–-]\s*(Linktree|Beacons|bio\.link).*$/i, '').replace(/^@/, '');
  if (!out.bio) out.bio = meta('og:description').replace(/^Linktree\.\s*/i, '');
  if (!out.avatar) out.avatar = meta('og:image');
  out.links = out.links.slice(0, 60); const ks = new Set(); out.socials = out.socials.filter(s => !ks.has(s.k) && ks.add(s.k)).slice(0, 12);
  return out; }

// ---------- custom domains (Pro) through the Shipvolta API ----------
async function sv(method, p, body) { const r = await fetch(SV_API + p, { method, headers: { Authorization: 'Bearer ' + SV_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(50000) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'The domain service did not answer. Try again.'), { status: r.status }); return j; }
const domainOwner = req => { const h = String(req.headers['x-shipvolta-domain'] || '').toLowerCase().replace(/:\d+$/, ''); if (!h) return null; return Object.values(db.users).find(u => u.domain && u.domain.name === h && u.domain.status === 'active') || null; };

// ---------- payments: settle a Checkout session ----------
async function settle(o) {
  if (o.status === 'paid') return o; const u = db.users[o.owner]; if (!u) return o; const opt = o.mode === 'key' ? { key: (u.stripe || {}).key } : o.mode === 'connect' ? { acct: o.acct } : null; if (!opt) return o;
  const s = await stripe('checkout/sessions/' + encodeURIComponent(o.session), null, opt);
  if (s.payment_status === 'paid' && o.status !== 'paid') { o.status = 'paid'; o.paidAt = Date.now(); o.email = (s.customer_details && s.customer_details.email) || o.email; save();
    const pg = db.pages[o.h], amt = R.money(o.amount, o.cur), b = (pg && (pg.blocks || []).find(x => x.id === o.b)) || {};
    const del = o.kind === 'prod' ? `${b.deliverNote ? `<p>${R.esc(b.deliverNote)}</p>` : ''}${b.deliverUrl ? `<p><a href="${R.esc(b.deliverUrl)}">Open your purchase</a></p>` : ''}` : '';
    mail(o.email, o.kind === 'tip' ? `Thanks for your tip to ${pg ? pg.name : '@' + o.h}` : `Your order: ${o.title}`, mailBox(o.kind === 'tip' ? 'Thank you for the tip!' : 'Thanks for your order', `<p>You paid <b>${amt}</b> to ${R.esc(pg ? pg.name : '@' + o.h)}${o.kind === 'prod' ? ` for <b>${R.esc(o.title)}</b>` : ''}.</p>${del}`));
    mail(u.email, o.kind === 'tip' ? `You got a ${amt} tip` : `New sale: ${o.title} (${amt})`, mailBox(o.kind === 'tip' ? `You got a ${amt} tip` : `You sold ${R.esc(o.title)}`, `<p>From ${R.esc(o.email || 'someone')}${o.note ? `: “${R.esc(o.note)}”` : '.'}</p>`, 'See your earnings', (PUBLIC_URL || '') + '/app/earn')); }
  return o; }

// ---------- the public page ----------
function pageHtml(pg, u, req, host) {
  const { page, opts } = forVisitors(pg, u), out = R.render(page, opts), url = (host || base(req)) + (host ? '' : '/' + pg.handle);
  const title = R.esc((pg.seo && pg.seo.title) || `${pg.name || '@' + pg.handle} | Tapto`), desc = R.esc((pg.seo && pg.seo.desc) || pg.bio || `Links from ${pg.name || pg.handle}`);
  const img = pg.avatar ? R.esc(pg.avatar.startsWith('/') ? (host || base(req)) + pg.avatar : pg.avatar) : '';
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: pg.name || pg.handle, description: pg.bio || undefined, image: img || undefined, sameAs: (pg.socials || []).map(s => R.socialUrl(s.k, s.v)).filter(x => /^https:/.test(x)) } }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${desc}">
<link rel="canonical" href="${R.esc(url)}"><meta property="og:type" content="profile"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${R.esc(url)}">${img ? `<meta property="og:image" content="${img}"><meta name="twitter:image" content="${img}">` : ''}<meta name="twitter:card" content="summary">
${pg.sensitive ? '<meta name="rating" content="adult">' : ''}<link rel="icon" href="${img || '/icon.svg'}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${out.font.q}&display=swap">
<script type="application/ld+json">${ld}</script><style>html,body{margin:0;height:100%}body{min-height:100%}${out.css}</style></head><body>${out.html.replace('<div class="tp">', `<div class="tp" data-h="${R.esc(pg.handle)}" data-live="1">`)}<script>${R.SCRIPT}</script></body></html>`; }
const notFound = (res, msg) => { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found | Tapto</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#ffd23f;color:#1a1446;font-family:Arial,sans-serif;text-align:center;padding:20px"><div><h1 style="font-size:44px;margin:0 0 10px">${msg || 'This page is free'}</h1><p style="font-size:18px">Nobody has claimed this Tapto yet.</p><p><a href="/signup" style="display:inline-block;background:#1a1446;color:#ffd23f;padding:14px 22px;border-radius:12px;font-weight:700;text-decoration:none">Claim it for free</a></p></div></body>`); };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const APP_ROUTES = /^\/(app(\/.*)?|login|signup|reset|pricing)?$/;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname, ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), ua = String(req.headers['user-agent'] || '');
  try {
    const DO = domainOwner(req);
    if (DO && p === '/') { const pg = pageOf(DO); if (pg) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(pageHtml(pg, DO, req, 'https://' + DO.domain.name)); } }
    if (DO && !/^\/(api\/(v|sub|pay|paid)\/|go\/|u\/|icon\.svg)/.test(p)) { res.writeHead(302, { Location: (PUBLIC_URL || 'https://tapto.shipvolta.com') + p }); return res.end(); }

    // ----- link clicks: count, then go -----
    let mg;
    if ((mg = p.match(/^\/go\/([\w.-]+)\/([\w-]+)$/))) { const pg = db.pages[mg[1]], b = pg && (pg.blocks || []).find(x => x.id === mg[2]), to = b && R.safeUrl(b.url);
      if (!to) { res.writeHead(302, { Location: pg ? '/' + pg.handle : '/' }); return res.end(); }
      if (b.lock === 'code' && url.searchParams.get('k') !== unlockTok(pg.handle, b)) { res.writeHead(302, { Location: '/' + pg.handle }); return res.end(); }
      if (!isBot(ua) && !limited('c:' + ip + b.id, 20, 6e4)) bump(pg.handle, d => { d.c[b.id] = (d.c[b.id] || 0) + 1; });
      res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'origin' }); return res.end(); }
    // ----- uploaded pictures -----
    if ((mg = p.match(/^\/u\/([\w-]+)$/))) { const f = db.files[mg[1]]; if (!f) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': f.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }); return res.end(fs.readFileSync(path.join(FILES, mg[1]))); }

    if (p.startsWith('/api/')) {
      const maxBody = p === '/api/upload' ? 6e6 : 3e5; let raw = ''; for await (const c of req) { raw += c; if (raw.length > maxBody) return send(res, 413, { error: 'That is too big. Pictures can be up to 4 MB.' }); }
      let b = {}; try { b = raw ? JSON.parse(raw) : {}; } catch (_) { return send(res, 400, { error: 'Bad request' }); }
      let m; const M = (method, re) => req.method === method && (typeof re === 'string' ? p === re : (m = p.match(re)));
      const tok = (req.headers.authorization || '').replace(/^Bearer /, ''), s = db.sessions[tok], me = s && db.users[s.user];

      if (M('GET', '/api/info')) return send(res, 200, { cats: EXPLORE_CATS, payments: !!STRIPE, connect: CONNECT, fee: FEE_FREE, ai: !!MM_KEY, mail: !!RESEND, domains: !!SV_KEY, currency: CURRENCY, currencies: CURRENCIES, pro: PRO_PRICE });
      // ----- public page actions -----
      if ((m = M('POST', /^\/api\/v\/([\w.-]+)$/))) { const pg = db.pages[m[1]]; if (!pg || isBot(ua)) return send(res, 200, { ok: true });
        const k = ip + '|' + pg.handle + '|' + day(), uniq = !seen.has(k); if (uniq) seen.set(k, 1); if (seen.size > 2e5) seen.clear();
        if (!limited('v:' + ip + pg.handle, 30, 6e4)) bump(pg.handle, d => { d.v++; if (uniq) d.uv = (d.uv || 0) + 1; const r = refOf(b.r, b.s), g = countryOf(req), dv = devOf(ua); d.r[r] = (d.r[r] || 0) + 1; d.g[g] = (d.g[g] || 0) + 1; d.dv[dv] = (d.dv[dv] || 0) + 1; });
        return send(res, 200, { ok: true }); }
      if ((m = M('POST', /^\/api\/sub\/([\w.-]+)$/))) { const pg = db.pages[m[1]]; if (!pg) return send(res, 404, { error: 'This page does not exist.' });
        if (limited('sub:' + ip, 10, 36e5)) return send(res, 429, { error: 'Too many tries. Try again later.' });
        const email = clean(b.email, 120).toLowerCase(); if (!isEmail(email)) return send(res, 400, { error: 'Enter a valid email.' });
        const list = db.subs[pg.handle] = db.subs[pg.handle] || []; if (!list.some(x => x.email === email)) { if (list.length >= 50000) return send(res, 400, { error: 'This list is full.' }); list.push({ email, at: Date.now(), b: clean(b.b, 16) }); save();
          const o = Object.values(db.users).find(u => u.handle === pg.handle); if (o && pg.notifySubs) mail(o.email, `New subscriber: ${email}`, mailBox('Someone joined your list', `<p>${R.esc(email)} signed up on your Tapto page.</p>`, 'See your audience', (PUBLIC_URL || '') + '/app/audience')); }
        return send(res, 200, { ok: true }); }
      if ((m = M('POST', /^\/api\/pay\/([\w.-]+)\/([\w-]+)$/))) { const pg = db.pages[m[1]], blk = pg && (pg.blocks || []).find(x => x.id === m[2] && x.on !== false && (x.t === 'tip' || x.t === 'prod'));
        if (!blk) return send(res, 404, { error: 'This item is no longer for sale.' }); const u = Object.values(db.users).find(x => x.handle === pg.handle);
        if (!canTakePay(u)) return send(res, 400, { error: 'This creator has not switched on payments yet.' }); if (limited('pay:' + ip, 20, 36e5)) return send(res, 429, { error: 'Too many tries. Try again later.' });
        const email = clean(b.email, 120).toLowerCase(); if (!isEmail(email)) return send(res, 400, { error: 'Enter your email for the receipt.' });
        const amount = blk.t === 'tip' ? Math.round((+b.amount || 0) * 100) / 100 : blk.price, cur = pg.currency || CURRENCY;
        if (!(amount >= 1 && amount <= 1000 || (blk.t === 'prod' && amount >= 1))) return send(res, 400, { error: 'Choose an amount between 1 and 1000.' });
        const cents = Math.round(amount * (cur === 'jpy' ? 1 : 100)), title = blk.t === 'tip' ? `Tip for ${pg.name || '@' + pg.handle}` : (blk.title || 'Product'), opt = payOpt(u);
        const form = { mode: 'payment', customer_email: email, success_url: base(req) + '/' + pg.handle + '?paid={CHECKOUT_SESSION_ID}', cancel_url: base(req) + '/' + pg.handle + '?cancelled=1',
          'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': cur, 'line_items[0][price_data][unit_amount]': String(cents), 'line_items[0][price_data][product_data][name]': title.slice(0, 120),
          'metadata[h]': pg.handle, 'metadata[b]': blk.id, 'metadata[kind]': blk.t };
        if (blk.t === 'prod' && blk.desc) form['line_items[0][price_data][product_data][description]'] = blk.desc.slice(0, 300);
        if (u.stripe.mode === 'connect' && planOf(u) !== 'pro' && FEE_FREE > 0) form['payment_intent_data[application_fee_amount]'] = String(Math.round(cents * FEE_FREE / 100));
        try { const j = await stripe('checkout/sessions', form, opt); const oid = id(9);
          db.orders[oid] = { id: oid, owner: u.email, h: pg.handle, b: blk.id, kind: blk.t, title, amount, cur, email, note: clean(b.note, 200), status: 'open', session: j.id, mode: u.stripe.mode, acct: u.stripe.acct || '', at: Date.now(), fee: form['payment_intent_data[application_fee_amount]'] ? +form['payment_intent_data[application_fee_amount]'] / 100 : 0 }; save();
          return send(res, 200, { url: j.url }); } catch (e) { return send(res, 502, { error: e.message }); } }
      if ((m = M('POST', /^\/api\/paid\/([\w.-]+)$/))) { const o = Object.values(db.orders).find(x => x.session === String(b.session || '') && x.h === m[1]); if (!o) return send(res, 404, { error: 'We could not find that payment.' });
        try { await settle(o); } catch (e) { return send(res, 502, { error: e.message }); } if (o.status !== 'paid') return send(res, 400, { error: 'That payment is not complete yet.' });
        const pg = db.pages[o.h], blk = pg && (pg.blocks || []).find(x => x.id === o.b) || {}; return send(res, 200, { kind: o.kind, amount: o.amount, deliver: o.kind === 'prod' ? { url: blk.deliverUrl || '', note: blk.deliverNote || '' } : null }); }

      if ((m = M('POST', /^\/api\/unlock\/([\w.-]+)\/([\w-]+)$/))) { const pg = db.pages[m[1]], blk = pg && (pg.blocks || []).find(x => x.id === m[2] && x.lock === 'code');
        if (!blk) return send(res, 404, { error: 'This link is gone.' }); if (limited('unl:' + ip, 15, 6e5)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
        const c = clean(b.code, 40); if (!c || !blk.code || c.toLowerCase() !== blk.code.toLowerCase()) return send(res, 400, { error: 'That code is not right.' });
        return send(res, 200, { url: `/go/${pg.handle}/${blk.id}?k=${unlockTok(pg.handle, blk)}` }); }
      // ----- accounts -----
      if (M('GET', /^\/api\/handle\/([^/]+)$/)) { const h = decodeURIComponent(m[1]).toLowerCase(); return send(res, 200, { handle: h, ok: handleOk(h) && !db.pages[h], why: !handleOk(h) ? 'Use 3 to 30 letters, numbers, dots, dashes or underscores.' : db.pages[h] ? 'That name is taken.' : '' }); }
      if (M('POST', '/api/register') || M('POST', '/api/login')) {
        if (limited('auth:' + ip, 20, 6e5)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
        const email = clean(b.email, 120).toLowerCase(), pw = String(b.password || ''); if (!isEmail(email)) return send(res, 400, { error: 'Enter a valid email.' });
        if (p === '/api/register') { const h = clean(b.handle, 30).toLowerCase().replace(/^@/, '');
          if (!handleOk(h)) return send(res, 400, { error: 'Choose a page name with 3 to 30 letters, numbers, dots, dashes or underscores.' }); if (db.pages[h]) return send(res, 409, { error: 'That page name is taken. Try another.' });
          if (pw.length < 8) return send(res, 400, { error: 'Use at least 8 characters for your password.' }); if (db.users[email]) return send(res, 409, { error: 'That email already has an account. Sign in instead.' });
          db.users[email] = { email, name: clean(b.name, 60), pw: hash(pw), created: Date.now(), plan: 'free', handle: h, ref: clean(b.ref, 30) }; db.pages[h] = starter(h, clean(b.name, 60)); }
        else if (!db.users[email] || !checkPw(pw, db.users[email].pw)) return send(res, 401, { error: 'Wrong email or password. Forgot it? Use "Forgot password".' });
        const t = id(24); db.sessions[t] = { user: email, at: Date.now() }; save(); return send(res, 200, { token: t });
      }
      if (M('POST', '/api/forgot')) { if (limited('forgot:' + ip, 5, 36e5)) return send(res, 429, { error: 'Too many tries. Wait a while and try again.' });
        if (!RESEND) return send(res, 400, { error: 'Password reset by email is not switched on yet. Contact support.' });
        const email = clean(b.email, 120).toLowerCase(), u = db.users[email];
        if (u) { const t = id(24); for (const [k, v] of Object.entries(db.resets)) if (Date.now() - v.at > 36e5 || v.user === email) delete db.resets[k]; db.resets[t] = { user: email, at: Date.now() }; save();
          mail(email, 'Reset your Tapto password', mailBox('Reset your password', '<p>Someone (hopefully you) asked to reset your Tapto password. The link works for 1 hour. If it was not you, ignore this email.</p>', 'Choose a new password', base(req) + '/reset?t=' + t)); }
        return send(res, 200, { ok: true }); }
      if (M('POST', '/api/reset')) { const r = db.resets[String(b.t || '')]; if (!r || Date.now() - r.at > 36e5 || !db.users[r.user]) return send(res, 400, { error: 'This link has expired. Ask for a new one.' });
        const pw = String(b.password || ''); if (pw.length < 8) return send(res, 400, { error: 'Use at least 8 characters for your password.' });
        db.users[r.user].pw = hash(pw); delete db.resets[String(b.t)]; for (const [k, v] of Object.entries(db.sessions)) if (v.user === r.user) delete db.sessions[k];
        const t = id(24); db.sessions[t] = { user: r.user, at: Date.now() }; save(); return send(res, 200, { token: t }); }

      if (!me) return send(res, 401, { error: 'Please sign in.' });
      if (M('POST', '/api/logout')) { delete db.sessions[tok]; save(); return send(res, 200, { ok: true }); }
      if (M('GET', '/api/me')) { await refreshPlan(me); return send(res, 200, meOut(me)); }
      if (M('PUT', '/api/page')) { const pg = pageOf(me); if (!pg) return send(res, 404, { error: 'No page' }); cleanPage(b, pg); save(); return send(res, 200, { page: pg }); }
      if (M('PUT', '/api/me')) {
        if (b.name != null) me.name = clean(b.name, 60);
        if (b.handle != null && b.handle !== me.handle) { const h = clean(b.handle, 30).toLowerCase().replace(/^@/, ''); if (!handleOk(h)) return send(res, 400, { error: 'Use 3 to 30 letters, numbers, dots, dashes or underscores.' }); if (db.pages[h]) return send(res, 409, { error: 'That page name is taken.' });
          if (limited('rename:' + me.email, 5, 864e5)) return send(res, 429, { error: 'You can change your page name 5 times a day.' });
          const pg = pageOf(me); delete db.pages[me.handle]; pg.handle = h; db.pages[h] = pg; for (const k of ['stats', 'subs']) if (db[k][me.handle]) { db[k][h] = db[k][me.handle]; delete db[k][me.handle]; } for (const o of Object.values(db.orders)) if (o.h === me.handle) o.h = h; me.handle = h; }
        if (b.password != null) { if (!checkPw(String(b.current || ''), me.pw)) return send(res, 400, { error: 'Your current password is wrong.' }); if (String(b.password).length < 8) return send(res, 400, { error: 'Use at least 8 characters for your password.' }); me.pw = hash(String(b.password)); }
        save(); return send(res, 200, meOut(me)); }
      if (M('DELETE', '/api/me')) { if (!checkPw(String(b.password || ''), me.pw)) return send(res, 400, { error: 'Your password is wrong.' });
        if (me.sub && STRIPE) try { await stripe('subscriptions/' + encodeURIComponent(me.sub), { cancel_at_period_end: 'true' }); } catch (_) {}
        if (me.domain && SV_KEY) sv('DELETE', 'domains/' + encodeURIComponent(me.domain.name)).catch(() => {});
        const pg = pageOf(me); if (pg) for (const k of ['pages', 'stats', 'subs']) delete db[k][me.handle]; for (const [k, f] of Object.entries(db.files)) if (f.owner === me.email) { fs.rmSync(path.join(FILES, k), { force: true }); delete db.files[k]; }
        for (const [k, v] of Object.entries(db.sessions)) if (v.user === me.email) delete db.sessions[k]; delete db.users[me.email]; save(); return send(res, 200, { ok: true }); }
      if (M('POST', '/api/upload')) { if (limited('up:' + me.email, 60, 36e5)) return send(res, 429, { error: 'Too many uploads. Try again later.' });
        const mt = String(b.data || '').match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/); if (!mt) return send(res, 400, { error: 'Use a PNG, JPG, WebP or GIF picture.' });
        const buf = Buffer.from(mt[2], 'base64'); if (!buf.length || buf.length > 4 * 1048576) return send(res, 413, { error: 'Pictures can be up to 4 MB.' });
        const mine = Object.values(db.files).filter(f => f.owner === me.email).length; if (mine >= 300) return send(res, 400, { error: 'You have uploaded a lot of pictures. Remove some blocks first.' });
        const k = id(12); fs.writeFileSync(path.join(FILES, k), buf); db.files[k] = { owner: me.email, type: mt[1], at: Date.now(), size: buf.length }; save(); return send(res, 200, { url: '/u/' + k }); }
      if (M('GET', '/api/stats')) { const pro = planOf(me) === 'pro', days = Math.min(pro ? 365 : 28, Math.max(7, +url.searchParams.get('days') || 28)), st = statsFor(me.handle, days);
        if (!pro) { st.locked = true; st.refs = st.refs.slice(0, 3); st.countries = st.countries.slice(0, 3); }
        const paid = Object.values(db.orders).filter(o => o.owner === me.email && o.status === 'paid' && o.paidAt > Date.now() - days * 864e5); st.earned = paid.reduce((a, o) => a + o.amount - (o.fee || 0), 0); st.sales = paid.length; st.subs = (db.subs[me.handle] || []).filter(x => x.at > Date.now() - days * 864e5).length;
        return send(res, 200, st); }
      if (M('GET', '/api/subs')) return send(res, 200, { subs: (db.subs[me.handle] || []).slice().reverse() });
      if ((m = M('DELETE', /^\/api\/subs\/(.+)$/))) { const e = decodeURIComponent(m[1]); db.subs[me.handle] = (db.subs[me.handle] || []).filter(x => x.email !== e); save(); return send(res, 200, { ok: true }); }
      if (M('GET', '/api/orders')) { const mine = Object.values(db.orders).filter(o => o.owner === me.email).sort((a, b) => b.at - a.at);
        await Promise.all(mine.filter(o => o.status === 'open' && o.at > Date.now() - 864e5).slice(0, 10).map(o => settle(o).catch(() => {})));
        return send(res, 200, { orders: mine.filter(o => o.status === 'paid').slice(0, 300).map(o => ({ id: o.id, kind: o.kind, title: o.title, amount: o.amount, cur: o.cur, email: o.email, note: o.note, at: o.paidAt || o.at, fee: o.fee || 0 })) }); }
      // ----- getting paid -----
      if (M('POST', '/api/stripe/key')) { const k = clean(b.key, 300); if (!/^(sk|rk)_(live|test)_\w{10,}$/.test(k)) return send(res, 400, { error: 'Paste a Stripe secret key that starts with sk_live_, sk_test_ or rk_live_.' });
        try { const a = await stripe('account', null, { key: k }); me.stripe = { mode: 'key', key: k, ready: true, name: (a.settings && a.settings.dashboard && a.settings.dashboard.display_name) || a.business_profile && a.business_profile.name || a.email || 'Stripe', test: k.includes('_test_') }; save(); return send(res, 200, meOut(me)); }
        catch (e) { return send(res, 400, { error: 'Stripe did not accept that key: ' + e.message }); } }
      if (M('POST', '/api/stripe/connect')) { if (!CONNECT) return send(res, 400, { error: 'Use your own Stripe key below.' });
        try { if (!me.stripe || me.stripe.mode !== 'connect' || !me.stripe.acct) { const a = await stripe('accounts', { type: 'express', email: me.email, 'capabilities[card_payments][requested]': 'true', 'capabilities[transfers][requested]': 'true', 'business_profile[url]': base(req) + '/' + me.handle, 'metadata[user]': me.email }); me.stripe = { mode: 'connect', acct: a.id, ready: false }; save(); }
          const l = await stripe('account_links', { account: me.stripe.acct, refresh_url: base(req) + '/app/earn?stripe=retry', return_url: base(req) + '/app/earn?stripe=back', type: 'account_onboarding' }); return send(res, 200, { url: l.url }); }
        catch (e) { console.error('Stripe Connect:', e.message); return send(res, 502, { error: 'Connecting with Stripe is not available right now. You can use your own Stripe key instead (below).' }); } }
      if (M('POST', '/api/stripe/check')) { if (!me.stripe || me.stripe.mode !== 'connect') return send(res, 200, meOut(me));
        try { const a = await stripe('accounts/' + encodeURIComponent(me.stripe.acct)); me.stripe.ready = !!a.charges_enabled; me.stripe.name = (a.business_profile && a.business_profile.name) || a.email || ''; save(); } catch (_) {} return send(res, 200, meOut(me)); }
      if (M('POST', '/api/stripe/dashboard')) { if (!me.stripe || me.stripe.mode !== 'connect') return send(res, 400, { error: 'Your payments go straight to your own Stripe account. Open dashboard.stripe.com.' });
        try { const l = await stripe('accounts/' + encodeURIComponent(me.stripe.acct) + '/login_links', {}); return send(res, 200, { url: l.url }); } catch (e) { return send(res, 502, { error: e.message }); } }
      if (M('DELETE', '/api/stripe')) { delete me.stripe; save(); return send(res, 200, meOut(me)); }
      if (M('POST', '/api/meta')) { if (limited('meta:' + me.email, 40, 36e5)) return send(res, 429, { error: 'Too many look-ups. Try again later.' });
        try { return send(res, 200, await linkMeta(R.safeUrl(clean(b.url, 1000)))); } catch (e) { return send(res, 400, { error: e.name === 'TimeoutError' ? 'That site took too long to answer.' : e.message }); } }
      // ----- AI and import -----
      if (M('POST', '/api/ai')) { if (!MM_KEY) return send(res, 400, { error: 'The AI builder is not switched on yet.' }); if (limited('ai:' + me.email, planOf(me) === 'pro' ? 30 : 5, 864e5)) return send(res, 429, { error: 'You have used the AI builder a lot today. Try again tomorrow.' });
        const pr = clean(b.prompt, 800); if (pr.length < 8) return send(res, 400, { error: 'Tell the AI a little about yourself and what you share.' });
        try { return send(res, 200, { draft: await aiPage(pr) }); } catch (e) { return send(res, 502, { error: e.message }); } }
      if (M('POST', '/api/import')) { if (limited('imp:' + me.email, 10, 36e5)) return send(res, 429, { error: 'Too many imports. Try again later.' });
        let u = clean(b.url, 300); if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^@/, 'linktr.ee/'); let h; try { const x = new URL(u); h = x.hostname.toLowerCase(); x.protocol = 'https:'; u = x.toString(); } catch (_) { return send(res, 400, { error: 'Paste the link to your page, like linktr.ee/yourname.' }); }
        if (!IMPORT_HOSTS.some(x => h === x || h === 'www.' + x || h.endsWith('.' + x))) return send(res, 400, { error: 'We can import from Linktree, Beacons, bio.link, Stan, Carrd and similar pages.' });
        try { const r = await fetch(process.env.IMPORT_TEST_URL || u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaptoImport/1.0)', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(15000) }); if (!r.ok) return send(res, 400, { error: r.status === 404 ? 'That page was not found. Check the link.' : 'That page did not open (' + r.status + ').' });
          const html = (await r.text()).slice(0, 3e6), got = parseImport(html, u); if (!got.links.length && !got.socials.length) return send(res, 400, { error: 'We found no links on that page.' }); return send(res, 200, got); }
        catch (e) { return send(res, 502, { error: 'That page did not answer. Try again.' }); } }
      // ----- Tapto Pro -----
      if (M('POST', '/api/billing/checkout')) { if (!STRIPE) return send(res, 400, { error: 'Payments are not set up yet.' }); if (planOf(me) === 'pro') return send(res, 400, { error: 'You are already on Pro.' });
        try { const j = await stripe('checkout/sessions', { mode: 'subscription', success_url: base(req) + '/app/settings?pro={CHECKOUT_SESSION_ID}', cancel_url: base(req) + '/app/settings', customer_email: me.email, 'metadata[user]': me.email, 'subscription_data[metadata][user]': me.email,
          'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': CURRENCY, 'line_items[0][price_data][unit_amount]': String(Math.round(PRO_PRICE * 100)), 'line_items[0][price_data][recurring][interval]': 'month', 'line_items[0][price_data][product_data][name]': 'Tapto Pro' });
          return send(res, 200, { url: j.url }); } catch (e) { return send(res, 502, { error: e.message }); } }
      if (M('POST', '/api/billing/confirm')) { const sid = clean(b.session, 200); if (!STRIPE || !sid) return send(res, 400, { error: 'Nothing to confirm.' });
        try { const j = await stripe('checkout/sessions/' + encodeURIComponent(sid) + '?expand[]=subscription'); if (j.status !== 'complete' || (j.metadata || {}).user !== me.email || !j.subscription) return send(res, 400, { error: 'That payment is not complete.' });
          me.plan = 'pro'; me.sub = j.subscription.id || j.subscription; me.planUntil = (periodEnd(j.subscription) || Date.now() + 31 * 864e5) + 6 * 36e5; me.cancelled = false; save(); return send(res, 200, meOut(me)); } catch (e) { return send(res, 502, { error: e.message }); } }
      if (M('POST', '/api/billing/cancel')) { if (!me.sub) return send(res, 400, { error: 'No subscription.' }); try { await stripe('subscriptions/' + encodeURIComponent(me.sub), { cancel_at_period_end: 'true' }); me.cancelled = true; save(); return send(res, 200, meOut(me)); } catch (e) { return send(res, 502, { error: e.message }); } }
      // ----- custom domain (Pro) -----
      if (M('POST', '/api/me/domain')) { if (planOf(me) !== 'pro') return send(res, 402, { error: 'Your own domain is part of Tapto Pro.' }); if (!SV_KEY) return send(res, 400, { error: 'Custom domains are not switched on yet.' });
        const name = clean(b.name, 120).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); if (!/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name)) return send(res, 400, { error: 'Enter a domain like links.yoursite.com.' });
        if (Object.values(db.users).some(u => u !== me && u.domain && u.domain.name === name)) return send(res, 409, { error: 'That domain is already used by another page.' });
        try { if (me.domain && me.domain.name !== name) await sv('DELETE', 'domains/' + encodeURIComponent(me.domain.name)).catch(() => {}); const j = await sv('POST', 'domains', { name });
          me.domain = { name, status: j.status || 'pending', records: j.records || [], error: j.error || null }; save(); return send(res, 200, meOut(me)); } catch (e) { return send(res, e.status === 409 ? 409 : 502, { error: e.message }); } }
      if (M('POST', '/api/me/domain/verify')) { if (!me.domain) return send(res, 400, { error: 'Add a domain first.' });
        try { const j = await sv('POST', 'domains/' + encodeURIComponent(me.domain.name) + '/verify'); me.domain.status = j.status || me.domain.status; me.domain.error = j.error || null; if (j.records) me.domain.records = j.records; save(); return send(res, 200, meOut(me)); } catch (e) { return send(res, 502, { error: e.message }); } }
      if (M('DELETE', '/api/me/domain')) { if (me.domain) await sv('DELETE', 'domains/' + encodeURIComponent(me.domain.name)).catch(() => {}); delete me.domain; save(); return send(res, 200, meOut(me)); }
      return send(res, 404, { error: 'Not found' });
    }

    if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /go/\nSitemap: ${base(req)}/sitemap.xml\n`); }
    if (p === '/explore' && req.method === 'GET') { const c = url.searchParams.get('c'); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' }); return res.end(explorePage(req, EXPLORE_CATS[c] ? c : '', clean(url.searchParams.get('q'), 60))); }
    if (p === '/sitemap.xml') { res.writeHead(200, { 'Content-Type': 'application/xml' }); return res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base(req)}/</loc></url><url><loc>${base(req)}/explore</loc></url>${Object.values(db.pages).filter(pg => !pg.sensitive).slice(0, 45000).map(pg => `<url><loc>${base(req)}/${pg.handle}</loc><lastmod>${day(pg.updated)}</lastmod></url>`).join('')}</urlset>`); }
    // ----- a creator's page -----
    if ((mg = p.match(/^\/@?([\w.-]{3,30})\/?$/)) && !APP_ROUTES.test(p) && (db.pages[mg[1].toLowerCase()] || !path.extname(p))) { const h = mg[1].toLowerCase(), pg = db.pages[h];
      if (!pg) return notFound(res); if (p !== '/' + h) { res.writeHead(301, { Location: '/' + h + url.search }); return res.end(); }
      const u = Object.values(db.users).find(x => x.handle === h); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); return res.end(pageHtml(pg, u, req)); }
    // ----- the app and static files -----
    let file = path.join(PUB, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { if (!APP_ROUTES.test(p)) return notFound(res, 'Page not found'); file = path.join(PUB, 'index.html'); }
    const ext = path.extname(file), body = fs.readFileSync(file), gz = /gzip/.test(req.headers['accept-encoding'] || '') && /\.(html|js|css|svg|json)$/.test(ext);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300', ...(gz ? { 'Content-Encoding': 'gzip' } : {}), 'X-Content-Type-Options': 'nosniff' });
    res.end(gz ? zlib.gzipSync(body) : body);
  } catch (e) { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Something went wrong.' }); }
}).listen(PORT, () => console.log('Tapto on :' + PORT));
// unused uploads (no longer on the page) are removed after a week
setInterval(() => { const used = new Set(); for (const pg of Object.values(db.pages)) { const s = JSON.stringify(pg); for (const m of s.matchAll(/\/u\/([\w-]+)/g)) used.add(m[1]); }
  let n = 0; for (const [k, f] of Object.entries(db.files)) if (!used.has(k) && Date.now() - f.at > 7 * 864e5) { fs.rmSync(path.join(FILES, k), { force: true }); delete db.files[k]; n++; } if (n) save(); }, 6 * 36e5).unref();
