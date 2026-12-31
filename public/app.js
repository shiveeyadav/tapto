// Tapto front end: the landing page, sign-up and log-in, and the page editor.
const R = window.TaptoRender, $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = R.esc, root = $('#root');
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); };
const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} } };
let TOKEN = store.get('tapto_t'), INFO = { currency: 'usd', pro: 6, fee: 5, currencies: ['usd'] }, ME = null;
async function api(p, method = 'GET', body) {
  const r = await fetch('/api/' + p, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && TOKEN && p !== 'login') { TOKEN = null; store.set('tapto_t', null); go('/login'); }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status }); return j; }
const go = (u, replace) => { history[replace ? 'replaceState' : 'pushState'](null, '', u); route(); };
document.addEventListener('click', e => { const a = e.target.closest('a[href^="/"]'); if (!a || a.target || e.metaKey || e.ctrlKey || a.hasAttribute('download')) return; const u = new URL(a.href);
  if (u.pathname === '/' && location.pathname === '/' && u.hash) return; if (/^\/(app|login|signup|reset)?(\/|$)/.test(u.pathname) && !/^\/u\//.test(u.pathname)) { e.preventDefault(); go(u.pathname + u.search); } });
window.addEventListener('popstate', () => route());
const money = (n, c) => R.money(Math.round(n * 100) / 100, c || (ME && ME.page && ME.page.currency) || INFO.currency);
const fmt = n => new Intl.NumberFormat('en').format(n || 0);
const pro = () => ME && ME.plan === 'pro';

// ---------- icons ----------
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  link: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'), head: I('<path d="M5 5v14M19 5v14M5 12h14"/>'), text: I('<path d="M4 6h16M4 11h16M4 16h10"/>'),
  image: I('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'), embed: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>'),
  sub: I('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>'), tip: I('<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>'),
  prod: I('<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>'), book: I('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'), form: I('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  map: I('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'), faq: I('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'), gallery: I('<rect x="3" y="6" width="13" height="14" rx="2.5"/><path d="M8 3h11a2 2 0 0 1 2 2v11"/>'), vcard: I('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3"/>'),
  count: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>'), div: I('<path d="M4 12h16"/>'),
  look: I('<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3" fill="currentColor"/><circle cx="12" cy="7.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="10" r="1.3" fill="currentColor"/><path d="M12 21a2.5 2.5 0 0 1 0-5h1.5a2.5 2.5 0 0 0 2.5-2.5"/>'),
  stats: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), earn: I('<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>'),
  aud: I('<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6"/>'), set: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  grip: I('<circle cx="9" cy="6" r="1" fill="currentColor"/><circle cx="15" cy="6" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="18" r="1" fill="currentColor"/><circle cx="15" cy="18" r="1" fill="currentColor"/>'),
  trash: I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'), copy: I('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'), up: I('<path d="M12 19V5M6 11l6-6 6 6"/>'), down: I('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  eye: I('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'), spark: I('<path d="M12 3l2 5.5L19.5 10 14 12l-2 5.5L10 12 4.5 10 10 8.5z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  imp: I('<path d="M12 3v12M7 10l5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), ext: I('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
};
const KINDS = {
  link: ['Link', 'Any website, shop or post', 'c1'], head: ['Heading', 'Split your page into sections', 'c3'], text: ['Text', 'A short note or announcement', 'c4'], image: ['Image', 'A picture, optionally with a link', 'c2'],
  embed: ['Video or music', 'YouTube, TikTok, Spotify, SoundCloud', 'c2'], sub: ['Email sign-up', 'Grow your newsletter list', 'c3'], tip: ['Tip jar', 'Let fans support you', 'c1'], prod: ['Sell a product', 'Guides, presets, tickets', 'c4'],
  book: ['Booking', 'Calls or sessions (Slotly, Calendly)', 'c3'], form: ['Form', 'Orders, questions, sign-ups', 'c2'], count: ['Countdown', 'A launch, drop or event', 'c1'], gallery: ['Gallery', 'Swipe through several pictures', 'c3'], map: ['Map', 'Your shop, studio or venue', 'c2'], faq: ['Questions', 'Answer what people always ask', 'c4'], vcard: ['Contact card', 'People save your number in one tap', 'c1'], div: ['Divider', 'A thin line between blocks', 'c4'],
};
const icBox = t => `<span class="ic ${KINDS[t] ? KINDS[t][2] : 'c1'}">${IC[t] || IC.link}</span>`;
const nid = () => Math.random().toString(36).slice(2, 9);
const fileToData = (f, max = 1600) => new Promise((res, rej) => { if (!/^image\//.test(f.type)) return rej(new Error('Choose a picture (PNG, JPG, WebP or GIF).'));
  if (f.type === 'image/gif') { if (f.size > 4e6) return rej(new Error('GIFs can be up to 4 MB.')); const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; return r.readAsDataURL(f); }
  const img = new Image(), u = URL.createObjectURL(f); img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .86)); }; img.onerror = () => rej(new Error('That picture could not be opened.')); img.src = u; });
const pickImage = (max) => new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files[0]; if (!f) return; try { const data = await fileToData(f, max); toast('Uploading…'); const j = await api('upload', 'POST', { data }); res(j.url); toast('Picture added'); } catch (e) { toast(e.message); } }; i.click(); });

// ---------- a page drawn inside an iframe (phones on the landing page and the editor preview) ----------
function pageDoc(page, opts = {}) { const o = R.render(page, { live: false, pro: opts.pro, branding: opts.branding, now: Date.now(), home: location.origin });
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${o.font.q}&display=swap"><style>html,body{margin:0;height:100%}body{min-height:100%}${o.css}${opts.noAnim ? '.tp-in>*{animation:none!important}' : ''}</style></head><body>${o.html.replace('<div class="tp">', `<div class="tp" data-h="${esc(page.handle || '')}" data-live="0">`)}<script>${R.SCRIPT}<\/script></body></html>`; }
const DAY = 864e5;
const DEMOS = [
  { handle: 'mira', name: 'Mira Okafor', bio: 'Yoga teacher in Lisbon. Classes, retreats and my 20-minute morning flow.', theme: { id: 'sunset' }, socials: [{ k: 'instagram', v: 'mira' }, { k: 'youtube', v: 'mira' }, { k: 'whatsapp', v: '351900000000' }], currency: 'eur',
    blocks: [{ id: 'a', t: 'book', title: 'Book a private class', desc: '60 minutes, online or in person', url: 'https://slotly.shipvolta.com' }, { id: 'b', t: 'link', title: 'Spring retreat in Sintra', url: 'https://example.com', anim: 'pulse' }, { id: 'c', t: 'prod', title: 'Morning flow video', desc: '20 minutes, yours to keep', price: 9 }, { id: 'd', t: 'tip', title: 'Buy me a matcha', amounts: [3, 5, 10] }, { id: 'e', t: 'link', title: 'Free class timetable', url: 'https://example.com' }] },
  { handle: 'leobanks', name: 'Leo Banks', bio: 'Indie musician. New single Paper Planes out now.', theme: { id: 'midnight' }, socials: [{ k: 'instagram', v: 'leo' }, { k: 'tiktok', v: 'leo' }, { k: 'spotify', v: 'https://open.spotify.com' }, { k: 'youtube', v: 'leo' }],
    blocks: [{ id: 'a', t: 'head', title: 'Paper Planes' }, { id: 'b', t: 'link', title: 'Listen on Spotify', url: 'https://open.spotify.com' }, { id: 'c', t: 'count', title: 'Album out in', at: Date.now() + 12 * DAY + 5 * 36e5 }, { id: 'd', t: 'link', title: 'Tour dates 2027', url: 'https://example.com' }, { id: 'e', t: 'prod', title: 'Signed vinyl', desc: 'Limited to 200', price: 30 }, { id: 'f', t: 'sub', title: 'Hear it first', desc: 'One email a month, no spam.' }] },
  { handle: 'crumbandco', name: 'Crumb & Co.', bio: 'Sourdough bakery in Austin.\nOrder by Thursday for weekend pick-up.', theme: { id: 'paper' }, socials: [{ k: 'instagram', v: 'crumb' }, { k: 'email', v: 'hello@example.com' }],
    blocks: [{ id: 'a', t: 'form', title: 'Weekend order form', desc: 'Loaves, buns and pastries', url: 'https://formsmith.shipvolta.com' }, { id: 'b', t: 'link', title: "This week's menu", url: 'https://example.com' }, { id: 'c', t: 'link', title: 'Find us on the map', url: 'https://example.com' }, { id: 'd', t: 'head', title: 'Workshops' }, { id: 'e', t: 'book', title: 'Sourdough class, Saturday 10 am', desc: '$60 with lunch', url: 'https://slotly.shipvolta.com' }] },
];

const TEMPLATES = {
  creator: { n: 'Creator', theme: 'sunset', bio: 'Videos every week. New merch is out.', blocks: [{ t: 'embed', url: '' }, { t: 'link', title: 'My latest video', url: '' }, { t: 'prod', title: 'My preset pack', price: 15 }, { t: 'tip', title: 'Support my channel', amounts: [3, 5, 10] }, { t: 'sub', title: 'Get my weekly email' }] },
  music: { n: 'Musician', theme: 'midnight', bio: 'New single out now.', blocks: [{ t: 'head', title: 'New single' }, { t: 'embed', url: '' }, { t: 'link', title: 'Listen everywhere', url: '' }, { t: 'link', title: 'Tour dates', url: '' }, { t: 'prod', title: 'Signed vinyl', price: 30 }, { t: 'sub', title: 'Hear it first' }] },
  shop: { n: 'Small business', theme: 'paper', bio: 'Open Tuesday to Sunday, 8 am to 4 pm.', blocks: [{ t: 'link', title: 'Order online', url: '' }, { t: 'link', title: "This week's menu", url: '' }, { t: 'gallery', title: 'Fresh this week', imgs: [] }, { t: 'map', title: 'Find us', addr: '' }, { t: 'faq', title: 'Questions', items: [{ q: 'Do you deliver?', a: '' }, { q: 'Can I order for an event?', a: '' }] }] },
  coach: { n: 'Coach', theme: 'pool', bio: 'I help people feel strong and move better.', blocks: [{ t: 'book', title: 'Book a free intro call', url: '' }, { t: 'prod', title: '8-week program', price: 49 }, { t: 'link', title: 'Client results', url: '' }, { t: 'faq', title: 'Questions', items: [{ q: 'Is it online or in person?', a: '' }] }, { t: 'sub', title: 'Free weekly tips' }] },
};

// ---------- landing ----------
function landing() {
  $('#landing').classList.remove('hide'); root.innerHTML = ''; document.title = 'Tapto — one link for everything you do';
  if (landing.done) return; landing.done = true;
  $$('[data-demo]').forEach(f => { f.srcdoc = pageDoc(DEMOS[+f.dataset.demo], { pro: true, noAnim: true }); });
  // block picker demo
  const demo = { handle: 'you', name: 'Your name', bio: 'Tap a block on the left to add it here.', theme: { id: 'lemonade' }, socials: [{ k: 'instagram', v: 'you' }, { k: 'tiktok', v: 'you' }], blocks: [{ id: 'z', t: 'link', title: 'My website', url: 'https://example.com' }] };
  const samples = { link: { title: 'My latest video', url: 'https://example.com' }, head: { title: 'New this week' }, text: { body: 'Taking new clients from March. Say hi!' }, image: { img: '', url: '' }, embed: { url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' }, sub: { title: 'Join my newsletter', desc: 'One email a week.' }, tip: { title: 'Buy me a coffee', amounts: [3, 5, 10] }, prod: { title: 'My photo presets', desc: '12 presets for Lightroom', price: 15 }, book: { title: 'Book a 1:1 call', desc: '30 minutes', url: 'https://example.com' }, form: { title: 'Ask me anything', url: 'https://example.com' }, count: { title: 'Launch in', at: Date.now() + 3 * DAY }, div: {}, map: { title: 'Visit the studio', addr: 'Shibuya, Tokyo' }, faq: { title: 'Questions', items: [{ q: 'Do you ship worldwide?', a: 'Yes, to 40 countries.' }, { q: 'Can I return it?', a: 'Within 30 days.' }] } };
  const ld = $('[data-live-demo]'), draw = () => { ld.srcdoc = pageDoc(demo, { pro: true }); };
  $('[data-kinds]').innerHTML = Object.entries(KINDS).filter(([k]) => k !== 'image' && k !== 'gallery').map(([k, v]) => `<button type="button" class="kind" data-k="${k}"><span class="ic">${IC[k]}</span><span><b>${v[0]}</b><small>${v[1]}</small></span></button>`).join('');
  $('[data-kinds]').onclick = e => { const b = e.target.closest('.kind'); if (!b) return; b.classList.add('on'); demo.blocks.unshift({ id: nid(), t: b.dataset.k, ...samples[b.dataset.k] }); demo.blocks = demo.blocks.slice(0, 6); draw(); };
  draw();
  // themes demo
  const td = $('[data-theme-demo]'), tp = { ...DEMOS[1], theme: { id: 'candy' } }; const drawT = () => { td.srcdoc = pageDoc(tp, { pro: true }); };
  $('[data-swatches]').innerHTML = Object.entries(R.THEMES).map(([k, t]) => swatch(k, t, k === 'candy')).join('');
  $('[data-swatches]').onclick = e => { const b = e.target.closest('.sw'); if (!b) return; $$('.sw', b.parentNode).forEach(x => x.classList.toggle('on', x === b)); tp.theme = { id: b.dataset.t }; drawT(); }; drawT();
  $$('[data-claim]').forEach(f => { const inp = f.h, note = $('[data-claimnote]', f.parentNode);
    inp.addEventListener('input', () => { inp.value = inp.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); clearTimeout(inp.t); const v = inp.value; if (v.length < 3) { note.textContent = 'Free forever. No card needed.'; return; }
      inp.t = setTimeout(async () => { try { const j = await api('handle/' + encodeURIComponent(v)); note.innerHTML = j.ok ? `<b>tapto/${esc(v)}</b> is free. Claim it before someone else does.` : esc(j.why); } catch (_) {} }, 300); });
    f.onsubmit = e => { e.preventDefault(); go('/signup' + (inp.value ? '?h=' + encodeURIComponent(inp.value) : '')); }; });
  $('[data-import]').onsubmit = e => { e.preventDefault(); const u = e.target.u.value.trim(); store.set('tapto_import', u || null); go('/signup' + (u ? '?import=1' : '')); };
  $$('[data-feetext]').forEach(x => x.textContent = INFO.connect ? `(${INFO.fee}% fee)` : '(no Tapto fee)'); $$('[data-proprice]').forEach(x => x.textContent = R.money(INFO.pro, INFO.currency));
}
function swatch(k, t, on) { const L = R.look({ theme: { id: k } }), bg = L.bg, b = L.btn;
  const back = bg.type === 'grad' ? `linear-gradient(${bg.angle || 160}deg,${bg.c1},${bg.c2})` : bg.type === 'blobs' ? `radial-gradient(circle at 20% 20%,${bg.c2} 0 30%,transparent 31%),radial-gradient(circle at 85% 60%,${bg.c3} 0 28%,transparent 29%),radial-gradient(circle at 30% 95%,${bg.c4} 0 25%,transparent 26%),${bg.c1}` : bg.type === 'aura' ? 'linear-gradient(160deg,#5b4a7a,#2a2440 60%,#7a4a5f)' : bg.type === 'dots' ? `radial-gradient(${bg.c2} 1.5px,transparent 1.6px) 0 0/10px 10px,${bg.c1}` : bg.type === 'grid' ? `linear-gradient(${bg.c2} 1px,transparent 1px) 0 0/12px 12px,linear-gradient(90deg,${bg.c2} 1px,transparent 1px) 0 0/12px 12px,${bg.c1}` : bg.c1;
  const rad = { pill: '99px', round: '6px', soft: '4px', square: '0' }[b.shape], st = { fill: `background:${b.c}`, outline: `border:2px solid ${b.c}`, hard: `background:${b.c};border:2px solid ${b.b || b.tc};box-shadow:2px 2px 0 ${b.b || b.tc}`, soft: `background:${b.c};box-shadow:0 3px 8px #0003`, glass: `background:${b.c}33;border:1px solid ${b.c}66`, glow: `border:2px solid ${b.c};box-shadow:0 0 8px ${b.c}` }[b.style];
  return `<button type="button" class="sw${on ? ' on' : ''}" data-t="${k}"><div class="pv" style="background:${back}"><i style="${st};border-radius:${rad}"></i><i style="${st};border-radius:${rad}"></i><i style="${st};border-radius:${rad}"></i></div><small>${esc(t.name)}</small></button>`; }

// ---------- sign up, log in, reset ----------
function authShell(inner) { $('#landing').classList.add('hide');
  root.innerHTML = `<div class="auth"><div class="l"><a class="logo" href="/"><i></i>Tapto</a><h1 class="x">One link for<br>everything<br>you do.</h1><div class="ph" style="position:relative;width:240px;height:480px;align-self:flex-end;transform:rotate(6deg)"><iframe title="Example page" tabindex="-1" data-a></iframe></div></div><div class="r">${inner}</div></div>`;
  const f = $('[data-a]'); if (f) f.srcdoc = pageDoc(DEMOS[0], { pro: true, noAnim: true }); }
function signup() {
  const q = new URLSearchParams(location.search), imp = store.get('tapto_import'); document.title = 'Sign up | Tapto';
  authShell(`<form id="af" novalidate><h2 class="x">Claim your Tapto</h2><p class="note">${imp ? 'Make an account, then we bring over your links.' : 'Free for ever. Set up in two minutes.'}</p><div id="aerr"></div>
    <label class="f"><span>Your page name</span><div class="pre"><b>tapto/</b><input name="handle" value="${esc(q.get('h') || '')}" maxlength="30" autocomplete="username" autocapitalize="off" spellcheck="false" required></div><div class="hint" id="hh">Letters, numbers, dots and dashes.</div></label>
    <label class="f"><span>Your name</span><input class="in2" name="name" maxlength="60" autocomplete="name" placeholder="How it shows on your page"></label>
    <label class="f"><span>Email</span><input class="in2" name="email" type="email" autocomplete="email" required></label>
    <label class="f"><span>Password</span><input class="in2" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></label>
    <button class="btn hard y" style="width:100%;padding:14px">Create my page</button><p class="alt">Already have an account? <a href="/login">Log in</a></p></form>`);
  const f = $('#af'), h = f.handle, hh = $('#hh');
  const check = async () => { h.value = h.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); const v = h.value; if (v.length < 3) { hh.className = 'hint'; hh.textContent = 'At least 3 letters or numbers.'; return; }
    try { const j = await api('handle/' + encodeURIComponent(v)); if (h.value !== v) return; hh.className = 'hint ' + (j.ok ? 'ok' : 'bad'); hh.textContent = j.ok ? `tapto/${v} is yours if you want it.` : j.why; } catch (_) {} };
  h.addEventListener('input', () => { clearTimeout(h.t); h.t = setTimeout(check, 250); }); if (h.value) check(); else h.focus();
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; $('#aerr').innerHTML = '';
    try { const j = await api('register', 'POST', { handle: h.value, name: f.name.value, email: f.email.value, password: f.password.value, ref: q.get('ref') || store.get('tapto_ref') || '' }); TOKEN = j.token; store.set('tapto_t', TOKEN);
      go(imp ? '/app?import=1' : q.get('pro') ? '/app/settings?upgrade=1' : '/app?welcome=1', true); }
    catch (x) { $('#aerr').innerHTML = `<div class="err">${esc(x.message)}</div>`; b.disabled = false; } };
}
function login() { document.title = 'Log in | Tapto';
  authShell(`<form id="af"><h2 class="x">Welcome back</h2><p class="note">Log in to edit your page.</p><div id="aerr"></div>
    <label class="f"><span>Email</span><input class="in2" name="email" type="email" autocomplete="email" required></label>
    <label class="f"><span>Password</span><input class="in2" name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn hard y" style="width:100%;padding:14px">Log in</button><p class="alt"><a href="#" id="fg">Forgot password?</a> · New here? <a href="/signup">Sign up free</a></p></form>`);
  const f = $('#af'); f.email.focus();
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; $('#aerr').innerHTML = '';
    try { const j = await api('login', 'POST', { email: f.email.value, password: f.password.value }); TOKEN = j.token; store.set('tapto_t', TOKEN); go('/app', true); } catch (x) { $('#aerr').innerHTML = `<div class="err">${esc(x.message)}</div>`; b.disabled = false; } };
  $('#fg').onclick = async e => { e.preventDefault(); const em = f.email.value.trim(); if (!em) { $('#aerr').innerHTML = '<div class="err">Type your email first, then tap "Forgot password?".</div>'; return; }
    try { await api('forgot', 'POST', { email: em }); $('#aerr').innerHTML = `<div class="err" style="background:#e3f9ef;color:#0b6b48">If ${esc(em)} has an account, a reset link is on its way. Check your inbox.</div>`; } catch (x) { $('#aerr').innerHTML = `<div class="err">${esc(x.message)}</div>`; } };
}
function reset() { document.title = 'New password | Tapto';
  authShell(`<form id="af"><h2 class="x">Choose a new password</h2><p class="note">Then you are straight back in.</p><div id="aerr"></div><label class="f"><span>New password</span><input class="in2" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></label><button class="btn hard y" style="width:100%;padding:14px">Save and log in</button></form>`);
  const f = $('#af'); f.onsubmit = async e => { e.preventDefault(); try { const j = await api('reset', 'POST', { t: new URLSearchParams(location.search).get('t'), password: f.password.value }); TOKEN = j.token; store.set('tapto_t', TOKEN); go('/app', true); } catch (x) { $('#aerr').innerHTML = `<div class="err">${esc(x.message)}</div>`; } }; }

// ---------- the editor ----------
const NAV = [['', 'Links', 'link'], ['look', 'Appearance', 'look'], ['stats', 'Analytics', 'stats'], ['earn', 'Earn', 'earn'], ['audience', 'Audience', 'aud'], ['settings', 'Settings', 'set']];
let P = null, saveT = null, openId = null, STATS = null;
const pageUrl = () => (ME.domain && ME.domain.status === 'active' ? 'https://' + ME.domain.name : location.origin + '/' + ME.handle);
function save(now) { $('#saved') && ($('#saved').textContent = 'Saving…'); clearTimeout(saveT); saveT = setTimeout(async () => { try { const j = await api('page', 'PUT', P); ME.page = j.page; $('#saved') && ($('#saved').textContent = 'All changes saved'); } catch (e) { $('#saved') && ($('#saved').textContent = 'Not saved'); toast(e.message); } }, now ? 0 : 500); preview(); }
let pvT; function preview() { clearTimeout(pvT); pvT = setTimeout(() => { const f = $('#pv'); if (!f) return; const y = (() => { try { return f.contentWindow.scrollY; } catch (_) { return 0; } })();
  f.onload = () => { try { f.contentWindow.scrollTo(0, y); } catch (_) {} }; f.srcdoc = pageDoc(P, { pro: pro(), branding: pro() ? P.branding !== false : true, noAnim: true }); }, 120); }
async function appView(sub) {
  if (!TOKEN) return go('/login', true); $('#landing').classList.add('hide');
  if (!ME) { root.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center"><span class="spin"></span></div>'; try { ME = await api('me'); } catch (e) { if (e.status !== 401) root.innerHTML = `<div class="empty"><b>Could not load your page</b>${esc(e.message)}</div>`; return; } P = ME.page; }
  if (!$('.app')) {
    root.innerHTML = `<div class="app"><aside class="side"><a class="logo" href="/"><i></i>Tapto</a>${NAV.map(([k, n, ic]) => `<a class="nv" data-nv="${k}" href="/app${k ? '/' + k : ''}">${IC[ic]}${n}</a>`).join('')}<div class="upg" id="upg"></div></aside>
      <main class="main"><div class="bar"><div class="urlp"><a id="purl" target="_blank" rel="noopener"></a><button class="btn sm" id="cpy" type="button">${IC.copy}<span>Copy</span></button></div><span class="saved" id="saved"></span></div><div id="view"></div></main>
      <aside class="prev" id="prev"><div class="ph"><iframe id="pv" title="Live preview of your page"></iframe></div><small>Live preview. Changes save on their own.</small></aside>
      <button class="btn y hard pvbtn" id="pvb" type="button">${IC.eye}<span>Preview</span></button>
      <nav class="mnav">${NAV.map(([k, n, ic]) => `<a data-nv="${k}" href="/app${k ? '/' + k : ''}">${IC[ic]}${n}</a>`).join('')}</nav></div>`;
    $('#cpy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(pageUrl()); toast('Link copied. Paste it in your bio.'); };
    $('#pvb').onclick = () => { const s = $('#prev').classList.toggle('show'); $('#pvb span').textContent = s ? 'Back to editing' : 'Preview'; };
  }
  $('#prev').classList.remove('show'); $('#pvb span').textContent = 'Preview';
  $('#purl').href = pageUrl(); $('#purl').innerHTML = esc(pageUrl().replace(/^https?:\/\//, '').replace(/\/[^/]*$/, '/')) + '<em>' + esc(ME.domain && ME.domain.status === 'active' ? '' : ME.handle) + '</em>';
  $$('[data-nv]').forEach(a => a.classList.toggle('on', a.dataset.nv === (sub || '')));
  $('#upg').innerHTML = pro() ? `<b>Tapto Pro</b>Thanks for supporting Tapto. Every Pro extra is on.` : `<b>Go Pro</b>Your own domain, 0% fees, no badge, a year of analytics.<a class="btn sm" href="/app/settings?upgrade=1">Upgrade for ${R.money(INFO.pro, INFO.currency)}/mo</a>`;
  const v = { '': vLinks, look: vLook, stats: vStats, earn: vEarn, audience: vAudience, settings: vSettings }[sub || ''] || vLinks; document.title = (NAV.find(n => n[0] === (sub || '')) || NAV[0])[1] + ' | Tapto';
  v($('#view')); preview(); window.scrollTo(0, 0);
}

// ----- Links -----
function vLinks(el) {
  const q = new URLSearchParams(location.search);
  el.innerHTML = `${q.get('welcome') ? `<div class="card" style="background:var(--lemon);border:2px solid var(--ink)"><h3>Your page is live at tapto/${esc(ME.handle)}</h3><p style="margin:0 0 12px">Add a photo, then your first links. Or let the AI or an import do it for you.</p><div class="seg"><button class="btn sm" data-a="ai">${IC.spark}Build with AI</button><button class="btn sm w" data-a="imp">${IC.imp}Import from Linktree</button></div><p style="margin:14px 0 8px;font-weight:700">Or start from a template</p><div class="seg">${Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" class="btn sm w" data-tpl="${k}">${esc(t.n)}</button>`).join('')}</div></div>` : ''}
    <div class="card prof"><div><button class="avb" id="av" type="button" aria-label="Change profile photo">${P.avatar ? `<img src="${esc(P.avatar)}" alt="">` : esc((P.name || ME.handle).charAt(0).toUpperCase())}</button><span class="avl">${P.avatar ? '<a href="#" id="avx">Remove</a>' : 'Add photo'}</span></div>
      <div><label class="lbl" for="pn">Name</label><input class="in2" id="pn" maxlength="60" value="${esc(P.name || '')}"><label class="lbl" for="pb" style="margin-top:10px">Bio</label><textarea class="in2" id="pb" maxlength="300" rows="2" placeholder="What you do, in a line or two">${esc(P.bio || '')}</textarea></div></div>
    <div class="card"><h3>Social icons</h3><div class="soc" id="soc"></div><div class="addsoc" id="addsoc"></div></div>
    <div class="acts"><button class="btn hard y" data-a="add">${IC.plus}Add a block</button><button class="btn w" data-a="ai">${IC.spark}Build with AI</button><button class="btn w" data-a="imp">${IC.imp}Import</button></div>
    <div class="pick hide" id="pick">${Object.entries(KINDS).map(([k, v]) => `<button type="button" data-k="${k}">${icBox(k)}<span>${v[0]}<br><small style="font-weight:500;color:var(--mute)">${v[1]}</small></span></button>`).join('')}</div>
    <div id="list"></div>`;
  $('#pn').oninput = e => { P.name = e.target.value; save(); }; $('#pb').oninput = e => { P.bio = e.target.value; save(); };
  $('#av').onclick = async () => { const u = await pickImage(800); if (u) { P.avatar = u; save(true); vLinks(el); } };
  if ($('#avx')) $('#avx').onclick = e => { e.preventDefault(); P.avatar = ''; save(true); vLinks(el); };
  socials(); blocks(); if (!STATS) api('stats?days=28').then(j => { STATS = j; blocks(); }).catch(() => {});
  el.onclick = e => { const a = e.target.closest('[data-a],[data-tpl]'); if (!a) return;
    if (a.dataset.tpl) { const t = TEMPLATES[a.dataset.tpl]; P.theme = { id: t.theme }; P.bio = P.bio || t.bio; P.blocks = t.blocks.map(x => ({ id: nid(), on: true, ...JSON.parse(JSON.stringify(x)) })); save(true); history.replaceState(null, '', '/app'); vLinks(el); toast('Template added. Change the words and links to yours.'); return; }
    if (a.dataset.a === 'add') $('#pick').classList.toggle('hide'); if (a.dataset.a === 'ai') aiModal(); if (a.dataset.a === 'imp') importModal(); };
  $('#pick').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const t = b.dataset.k, blk = { id: nid(), t, on: true, title: { link: '', head: 'New section', sub: 'Join my list', tip: 'Buy me a coffee', prod: 'My product', book: 'Book a call', form: 'Get in touch', count: 'Coming soon', embed: '' }[t] || '' };
    if (t === 'tip') blk.amounts = [3, 5, 10]; if (t === 'prod') blk.price = 10; if (t === 'count') blk.at = Date.now() + 7 * DAY; if (t === 'book') blk.url = ''; if (t === 'text') blk.body = ''; if (t === 'faq') { blk.title = 'Questions'; blk.items = [{ q: '', a: '' }]; } if (t === 'gallery') blk.imgs = []; if (t === 'map') blk.addr = ''; if (t === 'vcard') { blk.title = 'Save my contact'; blk.name = P.name || ''; }
    P.blocks = [blk, ...(P.blocks || [])]; openId = blk.id; $('#pick').classList.add('hide'); save(); blocks();
    setTimeout(() => { const i = $(`[data-id="${blk.id}"] input, [data-id="${blk.id}"] textarea`); if (i) i.focus(); }, 30); };
  if (q.get('import')) { history.replaceState(null, '', '/app'); importModal(store.get('tapto_import') || ''); store.set('tapto_import', null); }
}
function socials() {
  const s = P.socials = P.socials || [], box = $('#soc'), add = $('#addsoc');
  box.innerHTML = s.length ? s.map((x, i) => `<div class="s" title="${esc(R.SOCIAL[x.k][0])}">${R.SOCIAL[x.k][1]}<input data-i="${i}" value="${esc(x.v)}" placeholder="${x.k === 'email' ? 'you@email.com' : x.k === 'whatsapp' ? 'Phone with country code' : x.k === 'website' ? 'yoursite.com' : '@yourname or link'}" aria-label="${esc(R.SOCIAL[x.k][0])}"><button class="icb" data-x="${i}" type="button" aria-label="Remove ${esc(R.SOCIAL[x.k][0])}">${IC.x}</button></div>`).join('') : '<span style="color:var(--mute);font-size:14px">Tap an icon below to add your profiles.</span>';
  add.innerHTML = Object.entries(R.SOCIAL).filter(([k]) => !s.some(x => x.k === k)).map(([k, v]) => `<button type="button" data-k="${k}" title="Add ${esc(v[0])}" aria-label="Add ${esc(v[0])}">${v[1]}</button>`).join('');
  box.oninput = e => { const i = e.target.dataset.i; if (i != null) { s[i].v = e.target.value; save(); } };
  box.onclick = e => { const b = e.target.closest('[data-x]'); if (b) { s.splice(+b.dataset.x, 1); save(); socials(); } };
  add.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; s.push({ k: b.dataset.k, v: '' }); socials(); $(`#soc [data-i="${s.length - 1}"]`).focus(); };
}
const dt = t => { if (!t) return ''; const d = new Date(t); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const fromDt = v => v ? new Date(v).getTime() : 0;
function blocks() {
  const list = $('#list'); if (!list) return; const B = P.blocks = P.blocks || [], cl = (STATS && STATS.blocks) || {};
  if (!B.length) { list.innerHTML = '<div class="card empty"><b>No blocks yet</b>Add your first link with the yellow button.</div>'; return; }
  list.innerHTML = B.map((b, i) => { const k = KINDS[b.t] || KINDS.link, sum = b.t === 'link' || b.t === 'embed' || b.t === 'book' || b.t === 'form' ? (b.url || 'Add a link') : b.t === 'prod' ? money(+b.price || 0) : b.t === 'text' ? (b.body || 'Write something') : b.t === 'count' ? (b.at ? new Date(b.at).toLocaleString() : 'Pick a date') : b.t === 'tip' ? (b.amounts || []).map(a => money(a)).join(' · ') : b.t === 'map' ? (b.addr || 'Add an address') : b.t === 'faq' ? `${(b.items || []).filter(x => x.q).length} questions` : b.t === 'gallery' ? `${(b.imgs || []).length} pictures` : k[1];
    const sched = (b.lock ? `<span class="cl">${b.lock === 'code' ? 'Code lock' : '18+'}</span>` : '') + (b.from || b.to ? `<span class="cl" title="Scheduled">Scheduled</span>` : '');
    return `<div class="blk${b.on === false ? ' off' : ''}" data-id="${esc(b.id)}" data-i="${i}"><div class="hd"><button class="grip" type="button" draggable="true" aria-label="Drag to reorder">${IC.grip}</button>${icBox(b.t)}<div class="tt" data-open><b>${esc(b.title || (b.t === 'div' ? 'Divider' : b.t === 'text' ? 'Text' : b.t === 'embed' ? 'Video or music' : b.t === 'image' ? 'Image' : 'Untitled'))}</b><small>${esc(sum)}</small></div>${sched}${cl[b.id] ? `<span class="cl">${fmt(cl[b.id])} clicks</span>` : ''}<button class="tog${b.on !== false ? ' on' : ''}" type="button" data-tog aria-label="Show on my page" aria-pressed="${b.on !== false}"></button></div>${openId === b.id ? `<div class="bd">${blockForm(b)}<div class="seg" style="justify-content:space-between"><span class="seg"><button type="button" class="icb" data-mv="-1" aria-label="Move up">${IC.up}</button><button type="button" class="icb" data-mv="1" aria-label="Move down">${IC.down}</button><button type="button" class="icb" data-dup aria-label="Duplicate">${IC.copy}</button></span><button type="button" class="btn sm red" data-del>${IC.trash}Delete</button></div></div>` : ''}</div>`; }).join('');
  list.oninput = e => { const w = e.target.closest('[data-id]'), f = e.target.dataset.f; if (!w || !f) return; const b = B.find(x => x.id === w.dataset.id), v = e.target.value;
    if (f === 'fq' || f === 'fa') { const i = +e.target.dataset.n; b.items[i][f === 'fq' ? 'q' : 'a'] = v; save(); return; }
    if (f === 'amounts') b.amounts = $$('[data-f=amounts]', w).map(x => +x.value).filter(n => n > 0); else if (f === 'from' || f === 'to' || f === 'at') b[f] = fromDt(v); else if (f === 'price') b.price = +v; else b[f] = v;
    const t = $('.tt b', w), s = $('.tt small', w); if (f === 'title') t.textContent = v || 'Untitled'; if (f === 'url') s.textContent = v; if (f === 'url' && b.t === 'embed') { const em = $('[data-emb]', w); if (em) em.textContent = R.embedOf(v) ? 'Shows as a ' + R.embedOf(v).kind + ' player.' : 'Paste a YouTube, Vimeo, TikTok, Spotify, SoundCloud, Loom or Apple Music link.'; } save(); };
  list.onchange = e => { const w = e.target.closest('[data-id]'), f = e.target.dataset.f; if (!w || !f) return; if (['layout', 'anim', 'lock'].includes(f)) { B.find(x => x.id === w.dataset.id)[f] = e.target.value; save(); if (f === 'lock') blocks(); } };
  list.onclick = async e => { const w = e.target.closest('[data-id]'); if (!w) return; const i = +w.dataset.i, b = B[i];
    if (e.target.closest('[data-open]')) { openId = openId === b.id ? null : b.id; blocks(); return; }
    if (e.target.closest('[data-tog]')) { b.on = b.on === false; save(); blocks(); return; }
    if (e.target.closest('[data-del]')) { const old = B.splice(i, 1)[0]; save(); blocks(); undoToast(() => { B.splice(i, 0, old); save(); blocks(); }); return; }
    if (e.target.closest('[data-dup]')) { B.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(b)), id: nid() }); save(); blocks(); return; }
    const mv = e.target.closest('[data-mv]'); if (mv) { const j = i + +mv.dataset.mv; if (j < 0 || j >= B.length) return; [B[i], B[j]] = [B[j], B[i]]; save(); blocks(); return; }
    const up = e.target.closest('[data-up]'); if (up) { const u = await pickImage(up.dataset.up === 'thumb' ? 400 : 1600); if (u) { b[up.dataset.up] = u; save(); blocks(); } return; }
    if (e.target.closest('[data-fadd]')) { (b.items = b.items || []).push({ q: '', a: '' }); save(); blocks(); return; }
    const fx = e.target.closest('[data-fx]'); if (fx) { b.items.splice(+fx.dataset.fx, 1); save(); blocks(); return; }
    if (e.target.closest('[data-gadd]')) { const u = await pickImage(1400); if (u) { (b.imgs = b.imgs || []).push(u); save(); blocks(); } return; }
    const gx = e.target.closest('[data-gx]'); if (gx) { b.imgs.splice(+gx.dataset.gx, 1); save(); blocks(); return; }
    const mt = e.target.closest('[data-meta]'); if (mt) { if (!b.url) return toast('Paste the link first.'); mt.disabled = true; mt.innerHTML = '<span class="spin"></span>'; try { const j = await api('meta', 'POST', { url: b.url }); if (j.title) b.title = j.title; if (j.image && !b.thumb) b.thumb = j.image; save(); blocks(); toast(j.title || j.image ? 'Filled in from the link' : 'That page shares no title or picture.'); } catch (x) { toast(x.message); mt.disabled = false; mt.textContent = 'Fill in from the link'; } return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { b[rm.dataset.rm] = ''; save(); blocks(); return; }
    if (e.target.closest('[data-needpro]')) { e.preventDefault(); go('/app/settings?upgrade=1'); } };
  let from = null; list.ondragstart = e => { const w = e.target.closest('.blk'); if (!w) return; from = +w.dataset.i; w.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(from)); e.dataTransfer.setDragImage(w, 20, 20); } catch (_) {} };
  list.ondragover = e => { const w = e.target.closest('.blk'); if (from == null || !w) return; e.preventDefault(); $$('.blk.over', list).forEach(x => x.classList.remove('over')); w.classList.add('over'); };
  list.ondrop = e => { const w = e.target.closest('.blk'); if (from == null || !w) return; e.preventDefault(); const to = +w.dataset.i; const [m] = B.splice(from, 1); B.splice(to, 0, m); from = null; save(); blocks(); };
  list.ondragend = () => { from = null; $$('.blk', list).forEach(x => x.classList.remove('drag', 'over')); };
}
function undoToast(undo) { const e = $('#toast'); e.innerHTML = 'Block deleted. <button type="button" style="background:none;border:0;color:var(--lemon);font-weight:800;pointer-events:auto;cursor:pointer;text-decoration:underline">Undo</button>'; e.classList.add('on'); e.style.pointerEvents = 'auto';
  e.querySelector('button').onclick = () => { undo(); e.classList.remove('on'); }; clearTimeout(toast.t); toast.t = setTimeout(() => { e.classList.remove('on'); e.style.pointerEvents = ''; }, 6000); }
function blockForm(b) {
  const inp = (f, l, ph = '', type = 'text', extra = '') => `<label><span class="lbl">${l}</span><input class="in2" data-f="${f}" type="${type}" value="${esc(type === 'datetime-local' ? dt(b[f]) : b[f] ?? '')}" placeholder="${esc(ph)}" ${extra}></label>`;
  const img = (f, l) => `<div><span class="lbl">${l}</span><div class="thumbrow"><span class="thumb" style="${b[f] ? `background-image:url('${esc(b[f])}')` : ''}"></span><button type="button" class="btn sm w" data-up="${f}">${b[f] ? 'Change' : 'Upload'}</button>${b[f] ? `<button type="button" class="btn sm ghost" data-rm="${f}">Remove</button>` : ''}</div></div>`;
  const lock = !pro() ? ' disabled' : '', pl = !pro() ? ` <a href="/app/settings?upgrade=1" data-needpro class="pro">Pro</a>` : '';
  const anim = `<label><span class="lbl">Make it stand out${pl}</span><select class="in2" data-f="anim"${lock}>${[['', 'No effect'], ['shake', 'Shake now and then'], ['pulse', 'Pulse'], ['glow', 'Glow']].map(([v, n]) => `<option value="${v}"${b.anim === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const cta = d => inp('cta', 'Button text', d, 'text', 'maxlength="30"');
  switch (b.t) {
    case 'link': return `${inp('title', 'Title', 'My latest video', 'text', 'maxlength="120"')}${inp('url', 'Link', 'https://', 'url')}<div><button type="button" class="btn sm w" data-meta>Fill in from the link</button> <span class="hint">Takes the page title and picture.</span></div><div class="g2">${img('thumb', 'Thumbnail')}<label><span class="lbl">Style</span><select class="in2" data-f="layout"><option value="classic"${b.layout !== 'feature' ? ' selected' : ''}>Button</option><option value="feature"${b.layout === 'feature' ? ' selected' : ''}>Big card with the thumbnail</option></select></label></div>
      <div class="g2"><label><span class="lbl">Lock</span><select class="in2" data-f="lock">${[['', 'Open to everyone'], ['code', 'Needs a code'], ['age', 'Ask if 18+']].map(([v, n]) => `<option value="${v}"${(b.lock || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>${b.lock === 'code' ? inp('code', 'The code', 'e.g. VIP2027', 'text', 'maxlength="40" autocomplete="off"') : '<span></span>'}</div>
      ${anim}<div class="g2">${inp('from', 'Show from' + pl, '', 'datetime-local', lock)}${inp('to', 'Hide after' + pl, '', 'datetime-local', lock)}</div>`;
    case 'head': return inp('title', 'Heading', 'New this week', 'text', 'maxlength="120"');
    case 'text': return `<label><span class="lbl">Text</span><textarea class="in2" data-f="body" rows="3" maxlength="1200">${esc(b.body || '')}</textarea></label>`;
    case 'div': return '<p style="margin:0;color:var(--mute);font-size:14px">A thin line to separate your blocks.</p>';
    case 'image': return `${img('img', 'Picture')}${inp('url', 'Link when tapped (optional)', 'https://', 'url')}${inp('alt', 'Describe the picture (for screen readers)', '')}`;
    case 'embed': return `${inp('url', 'Video or music link', 'https://youtube.com/watch?v=…', 'url')}<p class="hint" data-emb style="margin:-4px 0 0">${R.embedOf(b.url) ? 'Shows as a ' + R.embedOf(b.url).kind + ' player.' : 'Paste a YouTube, Vimeo, TikTok, Spotify, SoundCloud, Loom or Apple Music link.'}</p>${inp('title', 'Heading above it (optional)', '')}`;
    case 'sub': return `${inp('title', 'Title', 'Join my list')}${inp('desc', 'Short line', 'One email a week, no spam.')}${cta('Subscribe')}<p class="hint" style="margin:0">New sign-ups appear in <a href="/app/audience">Audience</a>.</p>`;
    case 'tip': return `${inp('title', 'Title', 'Buy me a coffee')}${inp('desc', 'Short line', 'It keeps the videos coming.')}<div><span class="lbl">Amounts (${esc((P.currency || INFO.currency).toUpperCase())})</span><div class="g3">${[0, 1, 2].map(i => `<input class="in2" data-f="amounts" type="number" min="1" max="1000" step="1" value="${(b.amounts || [])[i] || ''}" aria-label="Amount ${i + 1}">`).join('')}</div></div>${cta('Send tip')}${payHint()}`;
    case 'prod': return `${inp('title', 'Product name', 'My photo presets')}${inp('desc', 'Short description', '12 presets for Lightroom')}<div class="g2">${inp('price', `Price (${esc((P.currency || INFO.currency).toUpperCase())})`, '10', 'number', 'min="1" step="0.01"')}${img('img', 'Picture')}</div>
      ${inp('deliverUrl', 'Link the buyer gets after paying', 'https://drive.google.com/…', 'url')}${inp('deliverNote', 'Message for the buyer', 'Thanks! Here is your download.')}${cta('Buy')}${anim}${payHint()}`;
    case 'book': return `${inp('title', 'Title', 'Book a call')}${inp('desc', 'Short line', '30 minutes on Zoom')}${inp('url', 'Booking link', 'Your Slotly or Calendly link', 'url')}${cta('Pick a time')}<p class="hint" style="margin:0">No booking page yet? Make one free on <a href="https://slotly.shipvolta.com" target="_blank" rel="noopener">Slotly</a>.</p>`;
    case 'form': return `${inp('title', 'Title', 'Get in touch')}${inp('desc', 'Short line', '')}${inp('url', 'Form link', 'Your Formsmith or Google Forms link', 'url')}${cta('Open the form')}<p class="hint" style="margin:0">Make a form free on <a href="https://formsmith.shipvolta.com" target="_blank" rel="noopener">Formsmith</a>.</p>`;
    case 'map': return `${inp('addr', 'Address', '12 Rose Street, Austin TX')}${inp('title', 'Heading above it (optional)', 'Find us')}${cta('Get directions')}`;
    case 'faq': return `${inp('title', 'Heading', 'Questions')}${(b.items || []).map((x, n) => `<div class="card" style="margin:0;padding:12px;background:var(--wash)"><div class="g2" style="grid-template-columns:1fr auto"><input class="in2" data-f="fq" data-n="${n}" value="${esc(x.q)}" placeholder="Question" aria-label="Question ${n + 1}"><button type="button" class="icb" data-fx="${n}" aria-label="Remove question">${IC.x}</button></div><textarea class="in2" data-f="fa" data-n="${n}" rows="2" placeholder="Answer" style="margin-top:8px" aria-label="Answer ${n + 1}">${esc(x.a)}</textarea></div>`).join('')}<div><button type="button" class="btn sm w" data-fadd>${IC.plus}Add a question</button></div>`;
    case 'gallery': return `${inp('title', 'Heading (optional)', 'Recent work')}<div class="thumbrow" style="flex-wrap:wrap">${(b.imgs || []).map((u, n) => `<span class="thumb" style="background-image:url('${esc(u)}');position:relative"><button type="button" class="icb" data-gx="${n}" aria-label="Remove picture" style="position:absolute;top:-8px;right:-8px;background:#fff;border:1px solid var(--line);padding:2px">${IC.x}</button></span>`).join('')}<button type="button" class="btn sm w" data-gadd>${IC.plus}Add picture</button></div><p class="hint" style="margin:0">Up to 12 pictures. Visitors swipe through them.</p>`;
    case 'vcard': return `${inp('title', 'Button text', 'Save my contact')}<div class="g2">${inp('name', 'Name', 'Ana Silva')}${inp('org', 'Business (optional)', 'Silva Studio')}</div><div class="g2">${inp('phone', 'Phone', '+44 7700 900123', 'tel')}${inp('email', 'E-mail', 'hello@example.com', 'email')}</div><div class="g2">${inp('role', 'Job title (optional)', 'Photographer')}${inp('site', 'Website (optional)', 'https://…', 'url')}</div><p class="hint" style="margin:0">Visitors get a contact file that opens straight in their phone's contacts.</p>`;
    case 'count': return `${inp('title', 'Title', 'Coming soon')}${inp('at', 'Counts down to', '', 'datetime-local')}`;
  } return ''; }
const payHint = () => ME.stripe && ME.stripe.ready ? '' : `<p class="hint bad" style="margin:0">Connect Stripe in <a href="/app/earn">Earn</a> so people can pay you.</p>`;

function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener('keydown', k); }, k = e => { if (e.key === 'Escape') close(); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); }); document.addEventListener('keydown', k); setTimeout(() => { const f = m.querySelector('input,textarea'); f && f.focus(); }, 30); return { m, close }; }
function aiModal() {
  const { m, close } = modal(`<h3>${IC.spark.replace('<svg', '<svg style="width:22px;height:22px;vertical-align:-4px"')} Build my page with AI</h3><p class="note">Say who you are and what you want people to find. The AI writes your bio and adds the blocks. You can change everything after.</p>
    <textarea class="in2" id="aip" rows="4" maxlength="800" placeholder="I'm a personal trainer in Toronto. I sell 8-week programs, post on Instagram and YouTube, and want people to book a free intro call."></textarea>
    <div id="aio"></div><div class="row"><button class="btn ghost" data-close type="button">Cancel</button><button class="btn hard y" id="aig" type="button">Build it</button></div>`);
  $('#aig', m).onclick = async () => { const b = $('#aig', m), pr = $('#aip', m).value.trim(); if (pr.length < 8) return toast('Tell the AI a little more about yourself.');
    if (!INFO.ai) { $('#aio', m).innerHTML = '<div class="err" style="margin-top:12px">The AI builder is not switched on yet.</div>'; return; }
    b.disabled = true; b.innerHTML = '<span class="spin"></span> Building…';
    try { const { draft } = await api('ai', 'POST', { prompt: pr }); $('#aio', m).innerHTML = `<div class="card" style="margin-top:14px;background:var(--wash)"><b>${esc(draft.name || '')}</b><p style="margin:4px 0 8px;color:var(--ink2)">${esc(draft.bio || '')}</p><div style="font-size:14px">${(draft.blocks || []).map(x => '• ' + esc(x.title || KINDS[x.t][0])).join('<br>')}</div></div>`;
      b.disabled = false; b.textContent = 'Use this page'; b.onclick = () => { const keep = (P.blocks || []).length > 2;
        Object.assign(P, { name: draft.name || P.name, bio: draft.bio || P.bio, theme: draft.theme || P.theme, socials: (draft.socials || []).length ? draft.socials : P.socials, blocks: keep ? [...draft.blocks, ...P.blocks] : draft.blocks }); save(true); close(); openId = null; vLinks($('#view')); toast(keep ? 'Added. Your old blocks are below the new ones.' : 'Your page is ready. Change anything you like.'); }; }
    catch (e) { $('#aio', m).innerHTML = `<div class="err" style="margin-top:12px">${esc(e.message)}</div>`; b.disabled = false; b.textContent = 'Try again'; } };
}
function importModal(pre = '') {
  const { m, close } = modal(`<h3>Import your links</h3><p class="note">Paste your Linktree, Beacons, bio.link, Stan or Carrd page. We copy your links, photo and social icons.</p><input class="in2" id="imu" value="${esc(pre)}" placeholder="linktr.ee/yourname"><div id="imo"></div><div class="row"><button class="btn ghost" data-close type="button">Cancel</button><button class="btn hard y" id="img" type="button">Find my links</button></div>`);
  const run = async () => { const b = $('#img', m), u = $('#imu', m).value.trim(); if (!u) return; b.disabled = true; b.innerHTML = '<span class="spin"></span> Looking…';
    try { const g = await api('import', 'POST', { url: u }); $('#imo', m).innerHTML = `<div class="card" style="margin-top:14px;background:var(--wash)"><b>${esc(g.name || 'Your page')}</b> · ${g.links.filter(l => !l.head).length} links, ${g.socials.length} social icons<div style="font-size:14px;margin-top:8px;max-height:180px;overflow:auto">${g.links.map(l => '• ' + esc(l.title)).join('<br>')}</div></div>`;
      b.disabled = false; b.textContent = `Add ${g.links.filter(l => !l.head).length} links`; b.onclick = () => { if (!P.name || P.name === ME.handle) P.name = g.name || P.name; if (!P.bio) P.bio = g.bio || ''; if (!P.avatar && /^https:/.test(g.avatar || '')) P.avatar = g.avatar;
        const starter = (P.blocks || []).every(x => /example\.com|youtube\.com$/.test(x.url || '') || !x.url); P.blocks = [...g.links.map(l => l.head ? { id: nid(), t: 'head', title: l.title, on: true } : { id: nid(), t: 'link', title: l.title, url: l.url, thumb: l.thumb || '', on: true }), ...(starter ? [] : P.blocks || [])];
        for (const s of g.socials) if (!(P.socials || []).some(x => x.k === s.k)) (P.socials = P.socials || []).push(s); save(true); close(); vLinks($('#view')); toast('Imported. Have a look at the preview.'); }; }
    catch (e) { $('#imo', m).innerHTML = `<div class="err" style="margin-top:12px">${esc(e.message)}</div>`; b.disabled = false; b.textContent = 'Try again'; } };
  $('#img', m).onclick = run; $('#imu', m).onkeydown = e => { if (e.key === 'Enter') run(); }; if (pre) run();
}

// ----- Appearance -----
function vLook(el) {
  const T = P.theme = P.theme || { id: 'lemonade' }, L = R.look(P), set = (k, v) => { const [a, b] = k.split('.'); if (b) { T[a] = T[a] || {}; T[a][b] = v; } else T[a] = v; save(); };
  const bgs = [['solid', 'Colour'], ['grad', 'Gradient'], ['dots', 'Dots'], ['grid', 'Grid'], ['blobs', 'Blobs'], ['aura', 'Photo glow'], ['image', 'My picture']];
  const sty = [['fill', 'Filled'], ['outline', 'Outline'], ['hard', 'Hard shadow'], ['soft', 'Soft shadow'], ['glass', 'Glass'], ['glow', 'Glow']];
  const cp = (k, l, v) => `<label class="cpick"><input type="color" data-c="${k}" value="${esc(/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#ffffff')}">${l}</label>`;
  el.innerHTML = `<h1 class="h1 x">Appearance</h1><p class="lead">Pick a theme, then make it yours. Every option is free.</p>
    <div class="card"><h3>Themes</h3><div class="themes">${Object.entries(R.THEMES).map(([k, t]) => swatch(k, t, T.id === k)).join('')}</div></div>
    <div class="card"><h3>Background</h3><div class="seg" id="bgt">${bgs.map(([k, n]) => `<button type="button" data-v="${k}" class="${L.bg.type === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="colors" style="margin-top:12px">${cp('bg.c1', L.bg.type === 'grad' ? 'From' : 'Colour', L.bg.c1)}${['grad', 'dots', 'grid', 'blobs'].includes(L.bg.type) ? cp('bg.c2', L.bg.type === 'grad' ? 'To' : 'Pattern', L.bg.c2) : ''}${L.bg.type === 'blobs' ? cp('bg.c3', 'Blob 2', L.bg.c3) + cp('bg.c4', 'Blob 3', L.bg.c4) : ''}${cp('text', 'Text', L.text)}</div>
      ${L.bg.type === 'grad' ? `<label style="display:block;margin-top:12px"><span class="lbl">Direction</span><input type="range" min="0" max="360" value="${+L.bg.angle || 160}" data-r="bg.angle" style="width:100%"></label>` : ''}
      ${L.bg.type === 'image' ? `<div class="thumbrow" style="margin-top:12px"><span class="thumb" style="${L.bg.img ? `background-image:url('${esc(L.bg.img)}')` : ''}"></span><button type="button" class="btn sm w" id="bgi">${L.bg.img ? 'Change picture' : 'Upload a picture'}</button></div>` : ''}
      ${L.bg.type === 'aura' ? '<p class="hint">Uses your profile photo, softly blurred, as the background.</p>' : ''}</div>
    <div class="card"><h3>Buttons</h3><div class="bstyles" id="bst">${sty.map(([k, n]) => `<button type="button" class="bst${L.btn.style === k ? ' on' : ''}" data-v="${k}"><i style="${{ fill: 'background:var(--ink)', outline: 'border:2px solid var(--ink)', hard: 'background:#fff;border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink)', soft: 'background:#fff;box-shadow:0 4px 10px #0003', glass: 'background:#1a144622;border:1px solid #1a144644', glow: 'border:2px solid #3ec1ff;box-shadow:0 0 10px #3ec1ff' }[k]};border-radius:8px"></i>${n}</button>`).join('')}</div>
      <div class="seg" id="shp" style="margin-top:12px">${[['pill', 'Pill'], ['round', 'Rounded'], ['soft', 'Slightly round'], ['square', 'Square']].map(([k, n]) => `<button type="button" data-v="${k}" class="${L.btn.shape === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="colors" style="margin-top:12px">${cp('btn.c', 'Button', L.btn.c)}${cp('btn.tc', 'Button text', L.btn.tc)}${L.btn.style === 'hard' ? cp('btn.b', 'Shadow', L.btn.b || L.btn.tc) : ''}</div></div>
    <div class="card"><h3>Font</h3><div class="fonts" id="fnt">${Object.entries(R.FONTS).map(([k, f]) => `<button type="button" data-v="${k}" class="${L.font === k ? 'on' : ''}" style="font-family:${f.css}">${esc(f.name)}</button>`).join('')}</div></div>
    <div class="card"><h3>More</h3><div class="g2"><label><span class="lbl">Social icons</span><select class="in2" id="spos"><option value="top">Under my bio</option><option value="bottom"${P.socialPos === 'bottom' ? ' selected' : ''}>At the bottom</option></select></label>
      <label><span class="lbl">Motion</span><select class="in2" id="anim"><option value="1">Blocks slide in when the page opens</option><option value="0"${T.anim === false ? ' selected' : ''}>No motion</option></select></label></div></div>`;
  const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?' + Object.values(R.FONTS).map(f => 'family=' + f.q).join('&') + '&display=swap'; document.head.appendChild(fl);
  $('.themes', el).onclick = e => { const b = e.target.closest('.sw'); if (!b) return; P.theme = { id: b.dataset.t }; save(); vLook(el); };
  $('#bgt').onclick = async e => { const b = e.target.closest('[data-v]'); if (!b) return; set('bg.type', b.dataset.v); if (b.dataset.v === 'grad' && !(T.bg || {}).c2) set('bg.c2', '#ff7ab6'); vLook(el); };
  $('#bst').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { set('btn.style', b.dataset.v); vLook(el); } };
  $('#shp').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { set('btn.shape', b.dataset.v); vLook(el); } };
  $('#fnt').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { set('font', b.dataset.v); vLook(el); } };
  el.oninput = e => { if (e.target.dataset.c) set(e.target.dataset.c, e.target.value); if (e.target.dataset.r) set(e.target.dataset.r, +e.target.value); };
  $('#spos').onchange = e => { P.socialPos = e.target.value; save(); }; $('#anim').onchange = e => { T.anim = e.target.value === '1'; save(); };
  if ($('#bgi')) $('#bgi').onclick = async () => { const u = await pickImage(1800); if (u) { set('bg.img', u); vLook(el); } };
}

// ----- Analytics -----
async function vStats(el, days = 28) {
  el.innerHTML = `<h1 class="h1 x">Analytics</h1><p class="lead">How your page is doing. Times are in UTC.</p><div class="seg" id="rng" style="margin-bottom:14px">${[7, 28, 90, 365].map(d => `<button type="button" data-d="${d}" class="${d === days ? 'on' : ''}"${d > 28 && !pro() ? ' data-p' : ''}>${d === 365 ? '1 year' : d + ' days'}${d > 28 && !pro() ? ' <span class="pro">Pro</span>' : ''}</button>`).join('')}</div><div id="st"><span class="spin"></span></div>`;
  $('#rng').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; if (b.hasAttribute('data-p')) return go('/app/settings?upgrade=1'); vStats(el, +b.dataset.d); };
  let s; try { s = STATS = await api('stats?days=' + days); } catch (e) { $('#st').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
  const B = P.blocks || [], tot = Object.values(s.blocks).reduce((a, n) => a + n, 0), mx = Math.max(1, ...Object.values(s.blocks));
  const W = 640, H = 200, n = s.days.length, top = Math.max(4, ...s.days.map(d => d.v)), x = i => 30 + (W - 40) * (n === 1 ? .5 : i / (n - 1)), y = v => H - 24 - (H - 40) * v / top;
  const line = k => s.days.map((d, i) => `${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(' ');
  const ticks = [0, .5, 1].map(f => Math.round(top * f)), labels = [0, Math.floor((n - 1) / 2), n - 1].map(i => s.days[i].day.slice(5).replace('-', '/'));
  const rows = (arr, lab) => arr.length ? arr.map(([k, v]) => `<div class="r"><span>${esc(lab ? lab(k) : k)}</span><i style="width:${Math.max(4, v / arr[0][1] * 100)}%"></i><b>${fmt(v)}</b></div>`).join('') : '<p class="hint">No visits yet.</p>';
  const cname = c => { try { return c === '??' ? 'Unknown' : new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch (_) { return c; } };
  const lockBox = h => s.locked ? `<div class="locked">${h}<div class="lk"><div>See every source and country with Pro<br><a class="btn sm" href="/app/settings?upgrade=1" style="margin-top:10px">Upgrade</a></div></div></div>` : h;
  $('#st').innerHTML = `<div class="kpis"><div class="kpi"><b>${fmt(s.total.v)}</b><small>Views</small></div><div class="kpi"><b>${fmt(s.total.uv)}</b><small>Visitors</small></div><div class="kpi"><b>${fmt(s.total.c)}</b><small>Clicks</small></div><div class="kpi"><b>${s.ctr}%</b><small>Click rate</small></div></div>
    <div class="card"><h3>Views and clicks</h3><svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Views and clicks per day">${ticks.map(t => `<line x1="30" x2="${W - 10}" y1="${y(t)}" y2="${y(t)}" stroke="#e6e3f2"/><text x="24" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="#8984a8">${t}</text>`).join('')}
      <polyline fill="none" stroke="#1a1446" stroke-width="3" stroke-linejoin="round" points="${line('v')}"/><polyline fill="none" stroke="#ff7ab6" stroke-width="3" stroke-linejoin="round" points="${line('c')}"/>${labels.map((l, i) => `<text x="${[x(0), x(Math.floor((n - 1) / 2)), x(n - 1)][i]}" y="${H - 6}" font-size="11" text-anchor="${['start', 'middle', 'end'][i]}" fill="#8984a8">${l}</text>`).join('')}</svg>
      <div class="legend"><span><i style="background:#1a1446"></i>Views</span><span><i style="background:#ff7ab6"></i>Clicks</span><button type="button" class="btn sm w" id="scsv" style="margin-left:auto">Export CSV</button></div></div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><b>${money(s.earned)}</b><small>Earned (${s.sales} sales and tips)</small></div><div class="kpi"><b>${fmt(s.subs)}</b><small>New subscribers</small></div><div class="kpi"><b>${s.total.v ? (s.total.c / Math.max(1, s.total.uv)).toFixed(1) : '0'}</b><small>Clicks per visitor</small></div></div>
    <div class="card"><h3>Clicks per block</h3><div class="rows">${B.filter(b => ['link', 'book', 'form', 'image'].includes(b.t)).map(b => `<div class="r"><span>${esc(b.title || b.url || 'Untitled')}</span><i style="width:${Math.max(2, (s.blocks[b.id] || 0) / mx * 100)}%;background:var(--gum)"></i><b>${fmt(s.blocks[b.id] || 0)}</b></div>`).join('') || '<p class="hint">Add links to see their clicks.</p>'}</div>${tot ? '' : '<p class="hint">Share your link to start seeing clicks.</p>'}</div>
    <div class="g2c">${lockBox(`<div class="card"><h3>Where visitors come from</h3><div class="rows">${rows(s.refs)}</div></div>`)}${lockBox(`<div class="card"><h3>Countries</h3><div class="rows">${rows(s.countries, cname)}</div></div>`)}<div class="card"><h3>Devices</h3><div class="rows">${rows(Object.entries(s.devices).sort((a, b) => b[1] - a[1]), k => k[0].toUpperCase() + k.slice(1))}</div></div></div>`;
  $('#scsv').onclick = () => { const csv = 'day,views,visitors,clicks\n' + s.days.map(d => [d.day, d.v, d.uv, d.c].join(',')).join('\n') + '\n\nblock,clicks\n' + B.filter(b => s.blocks[b.id]).map(b => `"${String(b.title || b.url || '').replace(/"/g, '""')}",${s.blocks[b.id]}`).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `tapto-${ME.handle}-analytics.csv`; a.click(); };
}

// ----- Earn -----
async function vEarn(el) {
  const q = new URLSearchParams(location.search); if (q.get('stripe')) { history.replaceState(null, '', '/app/earn'); try { ME = await api('stripe/check', 'POST'); } catch (_) {} }
  const S = ME.stripe, fee = S && S.fee;
  el.innerHTML = `<h1 class="h1 x">Earn</h1><p class="lead">Take tips and sell products on your page. Money goes to your own Stripe account, and from there to your bank.</p>
    <div class="card" id="sc">${S && S.ready ? `<div class="stripe"><div style="flex:1;min-width:220px"><b><span class="dot"></span>Payments are on</b><div class="hint">${esc(S.name || 'Stripe')} · ${S.mode === 'connect' ? (fee ? `Tapto keeps ${fee}% of each sale. Pro pays 0%.` : 'No Tapto fee.') : 'Your own Stripe account, no Tapto fee.'}</div></div>${S.mode === 'connect' ? '<button class="btn sm w" id="sdash" type="button">Open Stripe</button>' : '<a class="btn sm w" href="https://dashboard.stripe.com" target="_blank" rel="noopener">Open Stripe</a>'}<button class="btn sm ghost" id="sdis" type="button">Disconnect</button></div>`
      : S && S.mode === 'connect' ? `<b><span class="dot w"></span>Finish setting up Stripe</b><p class="hint">Stripe needs a few more details before you can take payments.</p><button class="btn hard y" id="scon" type="button">Continue with Stripe</button>`
      : `<h3>Switch on payments</h3>${INFO.connect ? `<p style="margin:0 0 12px;color:var(--ink2)">Set up takes about five minutes. Stripe asks for your details and your bank account, then you can take payments.${INFO.fee ? ` Tapto keeps ${INFO.fee}% of each sale on Free and 0% on Pro.` : ''}</p><button class="btn hard y" id="scon" type="button">Connect with Stripe</button><details style="margin-top:14px"><summary style="cursor:pointer;font-weight:700">I already have a Stripe account</summary>${keyForm()}</details>` : `<p style="margin:0 0 4px;color:var(--ink2)">Paste a secret key from your Stripe account. Tapto takes no fee, payments go straight to you.</p>${keyForm()}`}`}</div>
    <div class="acts" style="grid-template-columns:1fr 1fr"><button class="btn w" data-add="tip" type="button">${IC.tip}Add a tip jar</button><button class="btn w" data-add="prod" type="button">${IC.prod}Sell a product</button></div>
    <div class="card"><h3>Sales and tips</h3><div id="ord"><span class="spin"></span></div></div>`;
  const on = (id, f) => { const x = $(id); if (x) x.onclick = f; };
  on('#scon', async () => { try { const j = await api('stripe/connect', 'POST'); location.href = j.url; } catch (e) { toast(e.message); } });
  on('#sdash', async () => { try { const j = await api('stripe/dashboard', 'POST'); window.open(j.url, '_blank', 'noopener'); } catch (e) { toast(e.message); } });
  on('#sdis', async () => { const { m, close } = modal(`<h3>Disconnect Stripe?</h3><p class="note">Tips and product sales stop working on your page until you connect again. Money already paid stays in your Stripe account.</p><div class="row"><button class="btn ghost" data-close type="button">Keep it</button><button class="btn red" id="ok" type="button">Disconnect</button></div>`);
    $('#ok', m).onclick = async () => { ME = await api('stripe', 'DELETE'); close(); vEarn(el); }; });
  on('#skey', async () => { const k = $('#sk').value.trim(); $('#skey').disabled = true; try { ME = await api('stripe/key', 'POST', { key: k }); toast('Payments are on'); vEarn(el); } catch (e) { toast(e.message); $('#skey').disabled = false; } });
  $$('[data-add]', el).forEach(b => b.onclick = () => { const t = b.dataset.add; P.blocks = [{ id: nid(), t, on: true, title: t === 'tip' ? 'Buy me a coffee' : 'My product', ...(t === 'tip' ? { amounts: [3, 5, 10] } : { price: 10 }) }, ...(P.blocks || [])]; openId = P.blocks[0].id; save(true); go('/app'); });
  try { const { orders } = await api('orders'); const tot = orders.reduce((a, o) => a + o.amount - o.fee, 0);
    $('#ord').innerHTML = orders.length ? `<p style="margin:0 0 10px"><b style="font-size:24px">${money(tot)}</b> <span class="hint">after Tapto fees, from ${orders.length} payments</span></p><div style="overflow:auto"><table class="tbl"><tr><th>Date</th><th>What</th><th>From</th><th>Amount</th></tr>${orders.map(o => `<tr><td>${new Date(o.at).toLocaleDateString()}</td><td>${esc(o.kind === 'tip' ? 'Tip' : o.title)}${o.note ? `<div class="hint">“${esc(o.note)}”</div>` : ''}</td><td>${esc(o.email || '')}</td><td><b>${R.money(o.amount, o.cur)}</b></td></tr>`).join('')}</table></div>` : '<div class="empty"><b>No payments yet</b>Add a tip jar or a product, then share your link.</div>'; }
  catch (e) { $('#ord').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
const keyForm = () => `<div style="margin-top:10px"><label><span class="lbl">Stripe secret key</span><input class="in2" id="sk" placeholder="sk_live_…" autocomplete="off" spellcheck="false"></label><p class="hint">In Stripe, open Developers, then API keys, and copy the secret key. Tip: a restricted key with Checkout Sessions write access also works.</p><button class="btn hard y" id="skey" type="button">Save and switch on</button></div>`;

// ----- Audience -----
async function vAudience(el) {
  el.innerHTML = `<h1 class="h1 x">Audience</h1><p class="lead">People who joined your email list from your page.</p><div class="card"><div class="stripe"><div style="flex:1"><b id="sn">…</b><div class="hint">subscribers</div></div><label class="cpick" style="cursor:pointer"><input type="checkbox" id="ntf"${P.notifySubs ? ' checked' : ''}> Email me for each new one</label><button class="btn sm w" id="csv" type="button">Export CSV</button></div></div><div class="card" id="sl"><span class="spin"></span></div>`;
  $('#ntf').onchange = e => { P.notifySubs = e.target.checked; save(); };
  let subs = []; try { subs = (await api('subs')).subs; } catch (e) { $('#sl').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
  $('#sn').textContent = fmt(subs.length);
  $('#csv').onclick = () => { if (!subs.length) return toast('No subscribers yet.'); const csv = 'email,joined\n' + subs.map(s => `${s.email},${new Date(s.at).toISOString()}`).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `tapto-${ME.handle}-subscribers.csv`; a.click(); };
  const hasSub = (P.blocks || []).some(b => b.t === 'sub' && b.on !== false);
  $('#sl').innerHTML = subs.length ? `<div style="overflow:auto"><table class="tbl"><tr><th>Email</th><th>Joined</th><th></th></tr>${subs.map(s => `<tr><td>${esc(s.email)}</td><td>${new Date(s.at).toLocaleDateString()}</td><td style="text-align:right"><button class="icb" data-e="${esc(s.email)}" aria-label="Remove ${esc(s.email)}">${IC.trash}</button></td></tr>`).join('')}</table></div>`
    : `<div class="empty"><b>No subscribers yet</b>${hasSub ? 'Your sign-up box is on your page. Share your link to grow your list.' : 'Add an email sign-up block so visitors can join.'}${hasSub ? '' : '<br><button class="btn hard y" id="addsub" type="button" style="margin-top:12px">Add a sign-up block</button>'}</div>`;
  if ($('#addsub')) $('#addsub').onclick = () => { P.blocks = [{ id: nid(), t: 'sub', on: true, title: 'Join my list', desc: 'News and new drops, now and then.' }, ...(P.blocks || [])]; save(true); toast('Sign-up block added'); vAudience(el); };
  $('#sl').onclick = async e => { const b = e.target.closest('[data-e]'); if (!b) return; await api('subs/' + encodeURIComponent(b.dataset.e), 'DELETE'); vAudience(el); };
}

// ----- Settings -----
async function vSettings(el) {
  const q = new URLSearchParams(location.search);
  if (q.get('pro')) { history.replaceState(null, '', '/app/settings'); try { ME = await api('billing/confirm', 'POST', { session: q.get('pro') }); toast('Welcome to Tapto Pro!'); appView('settings'); return; } catch (e) { toast(e.message); } }
  const D = ME.domain, url = pageUrl();
  el.innerHTML = `<h1 class="h1 x">Settings</h1><p class="lead">Your page address, plan and account.</p>
    <div class="card" id="plan">${pro() ? `<h3>Tapto Pro <span class="pro">ON</span></h3><p style="margin:0 0 12px;color:var(--ink2)">${ME.cancelled ? 'Pro ends on ' : 'Renews on '}${new Date(ME.planUntil).toLocaleDateString()}.</p>${ME.cancelled ? '' : '<button class="btn sm ghost" id="cancel" type="button">Cancel Pro</button>'}`
      : `<h3>Upgrade to Pro</h3><p style="margin:0 0 12px;color:var(--ink2)">Your own domain, 0% fees on sales, no Tapto badge, scheduled and animated links, and a year of analytics. ${R.money(INFO.pro, INFO.currency)} a month, cancel any time.</p><button class="btn hard y" id="up" type="button">Upgrade for ${R.money(INFO.pro, INFO.currency)}/month</button>`}</div>
    <div class="card"><h3>Share your page</h3><div class="stripe"><div class="qr" id="qr"></div><div style="flex:1;min-width:200px"><p style="margin:0 0 10px;color:var(--ink2)">Put this QR code on posters, menus, business cards and packaging. It always opens your page.</p><div class="seg"><button class="btn sm" id="qpng" type="button">Download PNG</button><button class="btn sm w" id="qsvg" type="button">Download SVG</button><a class="btn sm w" href="${esc(url)}" target="_blank" rel="noopener">${IC.ext}Open page</a></div></div></div></div>
    <div class="card"><h3>Page address</h3><div class="g2"><label><span class="lbl">tapto/</span><input class="in2" id="hd" value="${esc(ME.handle)}" maxlength="30" autocapitalize="off" spellcheck="false"></label><div style="align-self:end"><button class="btn sm" id="hds" type="button">Change address</button></div></div><p class="hint">Your old link stops working when you change it.</p></div>
    <div class="card"><h3>Your own domain ${pro() ? '' : '<span class="pro">Pro</span>'}</h3>${D ? `<p style="margin:0 0 10px"><b>${esc(D.name)}</b> · ${D.status === 'active' ? '<span class="yes">Live</span>' : '<span style="color:var(--tang);font-weight:800">Waiting for DNS</span>'}</p>${D.status !== 'active' ? `<p class="hint">Add this record at the company where you bought the domain, then check again. It can take up to an hour.</p><div class="rec">${(D.records || []).map(r => `${esc(r.type)} &nbsp; ${esc(r.name)} &nbsp; → &nbsp; ${esc(r.value)}`).join('<br>') || 'CNAME → shipvolta.com'}</div>${D.error ? `<p class="hint bad">${esc(D.error)}</p>` : ''}` : ''}<div class="seg" style="margin-top:10px">${D.status !== 'active' ? '<button class="btn sm" id="dv" type="button">Check again</button>' : ''}<button class="btn sm red" id="dx" type="button">Remove domain</button></div>`
      : `<p style="margin:0 0 10px;color:var(--ink2)">Show your page on your own address, like links.yourname.com. We set up HTTPS for you.</p><div class="g2"><input class="in2" id="dn" placeholder="links.yourname.com"${pro() ? '' : ' disabled'}><div><button class="btn sm" id="da" type="button">${pro() ? 'Connect domain' : 'Upgrade to use'}</button></div></div>`}</div>
    <div class="card"><h3>Search and sharing</h3><label><span class="lbl">Title in Google and when shared</span><input class="in2" data-seo="title" maxlength="70" value="${esc((P.seo || {}).title || '')}" placeholder="${esc((P.name || ME.handle) + ' | Tapto')}"></label><label style="display:block;margin-top:10px"><span class="lbl">Description</span><input class="in2" data-seo="desc" maxlength="160" value="${esc((P.seo || {}).desc || '')}" placeholder="${esc(P.bio || 'What people find on your page')}"></label></div>
    <div class="card"><h3>Page options</h3><div class="g2"><label><span class="lbl">Currency for tips and products</span><select class="in2" id="cur">${INFO.currencies.map(c => `<option value="${c}"${(P.currency || INFO.currency) === c ? ' selected' : ''}>${c.toUpperCase()}</option>`).join('')}</select></label>
      <div><span class="lbl">Explore</span><label class="cpick" style="cursor:pointer"><input type="checkbox" id="expl"${P.explore ? ' checked' : ''}> Show my page in <a href="/explore" target="_blank" rel="noopener">Tapto Explore</a> so new people find me</label><select id="xcat" aria-label="Category" style="margin-top:6px">${Object.entries(INFO.cats || {}).map(([k, l]) => `<option value="${k}" ${(P.cat || 'other') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><span class="lbl">Sensitive content</span><label class="cpick" style="cursor:pointer"><input type="checkbox" id="sens"${P.sensitive ? ' checked' : ''}> Ask visitors to confirm they are 18+</label></div>
      <div><span class="lbl">Tapto badge ${pro() ? '' : '<span class="pro">Pro</span>'}</span><label class="cpick" style="cursor:pointer"><input type="checkbox" id="brand"${P.branding !== false || !pro() ? ' checked' : ''}${pro() ? '' : ' disabled'}> Show "Make your own Tapto"</label></div></div></div>
    <div class="card"><h3>Account</h3><p style="margin:0 0 12px;color:var(--ink2)">${esc(ME.email)}</p><div class="g2"><input class="in2" type="password" id="pw0" placeholder="Current password" autocomplete="current-password"><input class="in2" type="password" id="pw1" placeholder="New password (8+ characters)" autocomplete="new-password"></div>
      <div class="seg" style="margin-top:12px"><button class="btn sm" id="pws" type="button">Change password</button><button class="btn sm w" id="out" type="button">Log out</button><button class="btn sm red" id="del" type="button">Delete my account</button></div></div>`;
  const qsvg = () => QR.svg(url, { fg: '#1a1446', bg: '#ffffff', style: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded', margin: 2 }); $('#qr').innerHTML = qsvg();
  $('#qsvg').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([qsvg()], { type: 'image/svg+xml' })); a.download = `tapto-${ME.handle}-qr.svg`; a.click(); };
  $('#qpng').onclick = () => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1200, 1200); x.drawImage(img, 0, 0, 1200, 1200); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `tapto-${ME.handle}-qr.png`; a.click(); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qsvg()); };
  const on = (id, f) => { const x = $(id); if (x) x.onclick = f; };
  on('#up', async () => { if (!INFO.payments) return toast('Payments are not switched on yet.'); $('#up').disabled = true; try { location.href = (await api('billing/checkout', 'POST')).url; } catch (e) { toast(e.message); $('#up').disabled = false; } });
  on('#cancel', () => { const { m, close } = modal(`<h3>Cancel Pro?</h3><p class="note">You keep Pro until ${new Date(ME.planUntil).toLocaleDateString()}. After that your page stays up on the Free plan.</p><div class="row"><button class="btn ghost" data-close type="button">Keep Pro</button><button class="btn red" id="ok" type="button">Cancel Pro</button></div>`); $('#ok', m).onclick = async () => { try { ME = await api('billing/cancel', 'POST'); close(); vSettings(el); } catch (e) { toast(e.message); } }; });
  on('#hds', async () => { try { ME = await api('me', 'PUT', { handle: $('#hd').value }); P = ME.page; toast('Your new address is ready'); appView('settings'); } catch (e) { toast(e.message); } });
  on('#da', async () => { if (!pro()) return go('/app/settings?upgrade=1'); try { ME = await api('me/domain', 'POST', { name: $('#dn').value }); vSettings(el); } catch (e) { toast(e.message); } });
  on('#dv', async () => { try { ME = await api('me/domain/verify', 'POST'); toast(ME.domain.status === 'active' ? 'Your domain is live' : 'Not ready yet. Try again in a few minutes.'); vSettings(el); } catch (e) { toast(e.message); } });
  on('#dx', async () => { ME = await api('me/domain', 'DELETE'); vSettings(el); });
  el.oninput = e => { const k = e.target.dataset.seo; if (k) { P.seo = P.seo || {}; P.seo[k] = e.target.value; save(); } };
  $('#cur').onchange = e => { P.currency = e.target.value; save(); }; $('#sens').onchange = e => { P.sensitive = e.target.checked; save(); }; $('#expl').onchange = e => { P.explore = e.target.checked; save(); if (e.target.checked && P.sensitive) toast('Pages marked sensitive are not shown in Explore.'); }; $('#xcat').onchange = e => { P.cat = e.target.value; save(); }; $('#brand').onchange = e => { P.branding = e.target.checked; save(); };
  on('#pws', async () => { try { await api('me', 'PUT', { current: $('#pw0').value, password: $('#pw1').value }); toast('Password changed'); $('#pw0').value = $('#pw1').value = ''; } catch (e) { toast(e.message); } });
  on('#out', async () => { try { await api('logout', 'POST'); } catch (_) {} TOKEN = null; ME = null; store.set('tapto_t', null); go('/'); });
  on('#del', () => { const { m, close } = modal(`<h3>Delete your account?</h3><p class="note">Your page, links, stats and subscriber list are deleted for good. ${pro() ? 'Pro is cancelled too. ' : ''}This cannot be undone.</p><input class="in2" type="password" id="dp" placeholder="Your password to confirm"><div class="row"><button class="btn ghost" data-close type="button">Keep my account</button><button class="btn red" id="ok" type="button">Delete for good</button></div>`);
    $('#ok', m).onclick = async () => { try { await api('me', 'DELETE', { password: $('#dp', m).value }); close(); TOKEN = null; ME = null; store.set('tapto_t', null); go('/'); toast('Your account is deleted'); } catch (e) { toast(e.message); } }; });
  if (q.get('upgrade') && !pro()) { history.replaceState(null, '', '/app/settings'); $('#plan').scrollIntoView({ block: 'center' }); $('#plan').style.boxShadow = '0 0 0 3px var(--lemon), 0 0 0 5px var(--ink)'; }
}

// ---------- routing ----------
async function route() {
  const p = location.pathname; let m;
  if (p === '/' || p === '') { if (TOKEN && new URLSearchParams(location.search).get('ref') == null && store.get('tapto_t')) { /* signed-in people still see the home page; the nav shows the way back */ } landing(); const r = new URLSearchParams(location.search).get('ref'); if (r) store.set('tapto_ref', r); $$('.lnav a[href="/login"]').forEach(a => { if (TOKEN) { a.textContent = 'My page'; a.href = '/app'; } }); return; }
  if (p === '/signup') return TOKEN ? go('/app', true) : signup(); if (p === '/login') return TOKEN ? go('/app', true) : login(); if (p === '/reset') return reset();
  if ((m = p.match(/^\/app(?:\/(\w+))?\/?$/))) return appView(m[1] || '');
  landing();
}
(async () => { try { INFO = { ...INFO, ...(await (await fetch('/api/info')).json()) }; } catch (_) {} route(); })();
