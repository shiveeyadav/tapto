// Tapto page renderer. The same code draws the public page on the server (Node) and the live preview in the editor
// (browser, window.TaptoRender), so what the owner sees is exactly what visitors get.
(function (root) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (/^(https?:|mailto:|tel:|sms:)/i.test(u)) return u; if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u)) return 'https://' + u; if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(u)) return 'mailto:' + u; return ''; };
  const color = (c, d) => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : d;

  // ---------- fonts ----------
  const FONTS = {
    archivo: { name: 'Archivo', css: "'Archivo',system-ui,sans-serif", q: 'Archivo:wdth,wght@62..125,400..900' },
    grotesk: { name: 'Space Grotesk', css: "'Space Grotesk',system-ui,sans-serif", q: 'Space+Grotesk:wght@400;600;700' },
    rounded: { name: 'Nunito', css: "'Nunito',system-ui,sans-serif", q: 'Nunito:wght@400;700;900' },
    serif: { name: 'Fraunces', css: "'Fraunces',Georgia,serif", q: 'Fraunces:opsz,wght@9..144,400..800' },
    elegant: { name: 'Playfair', css: "'Playfair Display',Georgia,serif", q: 'Playfair+Display:wght@400;700;800' },
    hand: { name: 'Kalam', css: "'Kalam',cursive", q: 'Kalam:wght@400;700' },
    mono: { name: 'DM Mono', css: "'DM Mono',ui-monospace,monospace", q: 'DM+Mono:wght@400;500' },
  };

  // ---------- themes ----------
  // bg: solid | grad | dots | grid | blobs | aura (the profile photo, blurred) | image
  const THEMES = {
    lemonade: { name: 'Lemonade', bg: { type: 'solid', c1: '#ffd23f' }, text: '#1a1446', btn: { style: 'hard', shape: 'soft', c: '#ffffff', tc: '#1a1446', b: '#1a1446' }, font: 'archivo' },
    midnight: { name: 'Midnight', bg: { type: 'grad', c1: '#14112e', c2: '#2b2770', angle: 170 }, text: '#ffffff', btn: { style: 'glass', shape: 'pill', c: '#ffffff', tc: '#ffffff' }, font: 'grotesk' },
    pool: { name: 'Pool', bg: { type: 'dots', c1: '#3ec1ff', c2: '#7ad6ff' }, text: '#062a3d', btn: { style: 'soft', shape: 'round', c: '#ffffff', tc: '#062a3d' }, font: 'rounded' },
    sunset: { name: 'Sunset', bg: { type: 'grad', c1: '#ff6b35', c2: '#ff7ab6', angle: 160 }, text: '#ffffff', btn: { style: 'fill', shape: 'pill', c: '#ffffff', tc: '#b8325a' }, font: 'archivo' },
    forest: { name: 'Forest', bg: { type: 'grad', c1: '#0f3d2e', c2: '#185a43', angle: 180 }, text: '#eafff4', btn: { style: 'outline', shape: 'round', c: '#8ff0c4', tc: '#eafff4' }, font: 'serif' },
    paper: { name: 'Paper', bg: { type: 'solid', c1: '#f2efe8' }, text: '#222222', btn: { style: 'fill', shape: 'square', c: '#222222', tc: '#f2efe8' }, font: 'elegant' },
    mono: { name: 'Mono', bg: { type: 'solid', c1: '#ffffff' }, text: '#111111', btn: { style: 'outline', shape: 'square', c: '#111111', tc: '#111111' }, font: 'mono' },
    neon: { name: 'Neon', bg: { type: 'dots', c1: '#0a0a12', c2: '#1d1d33' }, text: '#ffffff', btn: { style: 'glow', shape: 'pill', c: '#3ef5c8', tc: '#3ef5c8' }, font: 'grotesk' },
    peach: { name: 'Peach', bg: { type: 'solid', c1: '#ffd9c7' }, text: '#5a2314', btn: { style: 'fill', shape: 'pill', c: '#ff6b35', tc: '#ffffff' }, font: 'rounded' },
    blueprint: { name: 'Blueprint', bg: { type: 'grid', c1: '#eef3ff', c2: '#c9d6ff' }, text: '#1a1446', btn: { style: 'hard', shape: 'square', c: '#ffffff', tc: '#1a1446', b: '#1a1446' }, font: 'mono' },
    candy: { name: 'Candy', bg: { type: 'blobs', c1: '#fff7fb', c2: '#ff7ab6', c3: '#3ec1ff', c4: '#ffd23f' }, text: '#1a1446', btn: { style: 'glass', shape: 'round', c: '#ffffff', tc: '#1a1446' }, font: 'archivo' },
    aura: { name: 'Aura', bg: { type: 'aura', c1: '#2a2440' }, text: '#ffffff', btn: { style: 'glass', shape: 'round', c: '#ffffff', tc: '#ffffff' }, font: 'grotesk' },
  };
  // the page's look: its theme, with the owner's own changes on top
  function look(p) {
    const t = THEMES[(p.theme && p.theme.id) || 'lemonade'] || THEMES.lemonade, o = p.theme || {};
    const bg = { ...t.bg, ...(o.bg || {}) }, btn = { ...t.btn, ...(o.btn || {}) };
    return { bg, btn, text: color(o.text, t.text), font: FONTS[o.font] ? o.font : t.font, anim: o.anim !== false };
  }

  // ---------- social icons (simple glyphs, drawn in the page's text colour) ----------
  const G = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, T = (t, s = 11) => G(`<text x="12" y="16" text-anchor="middle" font-size="${s}" font-weight="800" font-family="Arial,sans-serif" fill="currentColor">${t}</text>`);
  const SOCIAL = {
    instagram: ['Instagram', G('<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor"/>'), 'instagram.com/'],
    tiktok: ['TikTok', G('<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M14 3c.4 2.6 2.2 4.4 5 4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'), 'tiktok.com/@'],
    youtube: ['YouTube', G('<rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>'), 'youtube.com/@'],
    x: ['X', G('<path d="M5 4l14 16M19 4L5 20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'), 'x.com/'],
    facebook: ['Facebook', T('f', 16), 'facebook.com/'],
    linkedin: ['LinkedIn', T('in', 12), 'linkedin.com/in/'],
    threads: ['Threads', T('@', 15), 'threads.net/@'],
    spotify: ['Spotify', G('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 9.5c3-1 6.5-.8 9 .6M8 12.6c2.5-.7 5.2-.5 7.2.6M8.6 15.4c1.9-.5 3.8-.3 5.4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'), 'open.spotify.com/'],
    soundcloud: ['SoundCloud', G('<path d="M8 17h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2M5 11v6M2.5 13v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'), 'soundcloud.com/'],
    twitch: ['Twitch', G('<path d="M5 3h15v10l-4 4h-4l-3 3v-3H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 8v4M15 8v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'), 'twitch.tv/'],
    discord: ['Discord', G('<path d="M6 7c4-2 8-2 12 0l2 9c-2 2-4 2.5-5 2.5l-1-2c-1.4.3-2.6.3-4 0l-1 2C8 18.5 6 18 4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="9.5" cy="12" r="1.3" fill="currentColor"/><circle cx="14.5" cy="12" r="1.3" fill="currentColor"/>'), 'discord.gg/'],
    pinterest: ['Pinterest', T('P', 15), 'pinterest.com/'],
    snapchat: ['Snapchat', G('<path d="M12 3.5c3 0 5 2.2 5 5v2.3l2 .7-1.6 1.6c.6 1.5 1.8 2.4 3 2.8-1.4.9-3 .9-3.6 1.8-.9 1.2-2.5.6-4.8 2.3-2.3-1.7-3.9-1.1-4.8-2.3-.6-.9-2.2-.9-3.6-1.8 1.2-.4 2.4-1.3 3-2.8L5 11.5l2-.7V8.5c0-2.8 2-5 5-5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'), 'snapchat.com/add/'],
    telegram: ['Telegram', G('<path d="M3 11.5L20.5 4l-3 16-5.5-4.5-3 3v-4.5L17 7l-10 6.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'), 't.me/'],
    whatsapp: ['WhatsApp', G('<path d="M4 20l1.3-4A8.5 8.5 0 1 1 8.4 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1.2-.6-2.2-1.6-2.8-2.8l.9-1-1-2z" fill="currentColor"/>'), 'wa.me/'],
    github: ['GitHub', T('&lt;/&gt;', 9), 'github.com/'],
    patreon: ['Patreon', G('<circle cx="14.5" cy="9.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 4v16" stroke="currentColor" stroke-width="3"/>'), 'patreon.com/'],
    substack: ['Substack', G('<path d="M5 5h14M5 9h14M5 13h14v7l-7-4-7 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'), ''],
    email: ['Email', G('<rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="currentColor" stroke-width="2"/>'), 'mailto:'],
    website: ['Website', G('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" stroke="currentColor" stroke-width="1.6"/>'), ''],
  };
  // turn what the owner typed (a full link, @handle or a bare name) into a link
  function socialUrl(k, v) {
    v = String(v || '').trim(); if (!v) return ''; if (/^https?:\/\//i.test(v) || /^mailto:/i.test(v)) return safeUrl(v);
    const s = SOCIAL[k]; if (!s) return safeUrl(v);
    if (k === 'email') return /@/.test(v) ? 'mailto:' + v : '';
    if (k === 'whatsapp') return 'https://wa.me/' + v.replace(/[^\d]/g, '');
    if (!s[2] || /\.[a-z]{2,}\//i.test(v)) return safeUrl(v);
    return 'https://' + s[2] + encodeURIComponent(v.replace(/^@/, ''));
  }

  // ---------- embeds ----------
  function embedOf(u) {
    u = safeUrl(u); if (!u) return null; let m;
    if ((m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/))) return { kind: 'YouTube', src: 'https://www.youtube-nocookie.com/embed/' + m[1], ratio: '16/9' };
    if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return { kind: 'Vimeo', src: 'https://player.vimeo.com/video/' + m[1], ratio: '16/9' };
    if ((m = u.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/))) return { kind: 'Spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, h: /track|episode/.test(m[1]) ? 152 : 352 };
    if (/soundcloud\.com\//.test(u)) return { kind: 'SoundCloud', src: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(u) + '&visual=true', h: 300 };
    if ((m = u.match(/tiktok\.com\/@[\w.-]+\/video\/(\d+)/))) return { kind: 'TikTok', src: 'https://www.tiktok.com/embed/v2/' + m[1], ratio: '9/16', max: 325 };
    if ((m = u.match(/loom\.com\/share\/(\w+)/))) return { kind: 'Loom', src: 'https://www.loom.com/embed/' + m[1], ratio: '16/9' };
    if ((m = u.match(/music\.apple\.com\/(.+)/))) return { kind: 'Apple Music', src: 'https://embed.music.apple.com/' + m[1], h: 175 };
    return null;
  }

  const money = (n, cur) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: (cur || 'usd').toUpperCase(), maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch (_) { return '$' + n; } };
  // a link only shows between its start and end times, when it has them
  const visible = (b, now) => b.on !== false && !(b.from && now < b.from) && !(b.to && now > b.to);

  // ---------- CSS ----------
  function css(p, L) {
    const { bg, btn, text } = L, F = FONTS[L.font];
    const rad = { pill: '999px', round: '16px', soft: '10px', square: '0px' }[btn.shape] || '16px';
    let back;
    if (bg.type === 'grad') back = `linear-gradient(${+bg.angle || 160}deg,${color(bg.c1, '#ff6b35')},${color(bg.c2, '#ff7ab6')})`;
    else if (bg.type === 'dots') back = `radial-gradient(${color(bg.c2, '#ffffff33')} 1.5px,transparent 1.6px) 0 0/22px 22px,${color(bg.c1, '#3ec1ff')}`;
    else if (bg.type === 'grid') back = `linear-gradient(${color(bg.c2, '#c9d6ff')} 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,${color(bg.c2, '#c9d6ff')} 1px,transparent 1px) 0 0/28px 28px,${color(bg.c1, '#eef3ff')}`;
    else if (bg.type === 'image' && bg.img) back = `center/cover no-repeat url("${esc(bg.img)}"),${color(bg.c1, '#222')}`;
    else back = color(bg.c1, '#ffd23f');
    const b = color(btn.c, '#fff'), tc = color(btn.tc, '#111'), bd = color(btn.b, tc);
    const styles = {
      fill: `background:${b};color:${tc};border:2px solid ${b}`,
      outline: `background:transparent;color:${tc};border:2px solid ${b}`,
      hard: `background:${b};color:${tc};border:2px solid ${bd};box-shadow:4px 4px 0 ${bd}`,
      soft: `background:${b};color:${tc};border:0;box-shadow:0 8px 22px -10px rgba(0,0,0,.35)`,
      glass: `background:${b}26;color:${tc};border:1px solid ${b}55;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)`,
      glow: `background:transparent;color:${tc};border:2px solid ${b};box-shadow:0 0 18px ${b}88,inset 0 0 12px ${b}44`,
    };
    const lum = h => { h = h.replace('#', ''); if (h.length < 6) h = h.split('').map(c => c + c).join(''); const [r, g, bl] = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); return (0.299 * r + 0.587 * g + 0.114 * bl) / 255; };
    const gt = lum(tc) > 0.55 ? '#16132b' : '#ffffff'; // text on a button drawn in the card's text colour
    const S = '.tp';
    return `${S}{--t:${text};--b:${b};--tc:${tc};--r:${rad};position:relative;min-height:100%;color:${text};font-family:${F.css};background:${back};${bg.type === 'image' || bg.type === 'aura' ? '' : 'background-attachment:fixed;'}overflow:hidden;isolation:isolate}
${S} *{box-sizing:border-box}${S} a{color:inherit}
${S} .tp-bgfx{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
${S} .tp-aura{position:absolute;inset:-60px;background:center/cover ${color(bg.c1, '#2a2440')};filter:blur(48px) saturate(1.4) brightness(.72);transform:scale(1.2)}
${S} .tp-blob{position:absolute;width:62%;aspect-ratio:1;border-radius:50%;filter:blur(40px);opacity:.75}
${S} .tp-blob.a{background:${color(bg.c2, '#ff7ab6')};top:-14%;left:-18%}${S} .tp-blob.b{background:${color(bg.c3, '#3ec1ff')};top:34%;right:-24%}${S} .tp-blob.c{background:${color(bg.c4, '#ffd23f')};bottom:-18%;left:6%}
${L.anim ? `@media (prefers-reduced-motion:no-preference){${S} .tp-blob{animation:tpdrift 16s ease-in-out infinite alternate}${S} .tp-blob.b{animation-delay:-5s}${S} .tp-blob.c{animation-delay:-10s}
${S} .tp-in>*{animation:tpup .5s cubic-bezier(.2,.8,.3,1) both}${[...Array(12)].map((_, i) => `${S} .tp-in>*:nth-child(${i + 1}){animation-delay:${i * 45}ms}`).join('')}}` : ''}
@keyframes tpdrift{to{transform:translate(12%,10%) scale(1.15)}}@keyframes tpup{from{opacity:0;transform:translateY(14px)}}
${S} .tp-col{max-width:580px;margin:0 auto;padding:44px 18px 30px;display:flex;flex-direction:column;align-items:stretch}
${S} .tp-top{display:flex;justify-content:flex-end;gap:8px;position:absolute;top:12px;right:12px;left:12px;z-index:2}
${S} .tp-ico{width:38px;height:38px;border-radius:50%;border:0;display:grid;place-items:center;background:${text}1f;color:${text};cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
${S} .tp-ico svg{width:18px;height:18px}
${S} .tp-av{width:104px;height:104px;border-radius:50%;margin:0 auto 14px;overflow:hidden;display:grid;place-items:center;font-weight:800;font-size:40px;background:${text};color:${lum(text) > .55 ? '#16132b' : '#ffffff'};box-shadow:0 0 0 4px ${text}22}
${S} .tp-av img{width:100%;height:100%;object-fit:cover}
${S} h1.tp-name{font-size:23px;line-height:1.15;margin:0;text-align:center;font-weight:800;letter-spacing:-.01em;${L.font === 'archivo' ? 'font-stretch:112%;' : ''}}
${S} .tp-ver{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:${text};color:${lum(text) > .55 ? '#16132b' : '#fff'};font-size:11px;vertical-align:3px;margin-left:5px}
${S} .tp-bio{text-align:center;margin:8px auto 0;max-width:30em;opacity:.86;font-size:15.5px;line-height:1.45;white-space:pre-line}
${S} .tp-soc{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:16px 0 4px}
${S} .tp-soc a{width:40px;height:40px;display:grid;place-items:center;border-radius:50%;transition:transform .15s}${S} .tp-soc a:hover{transform:translateY(-2px);background:${text}18}
${S} .tp-soc svg{width:24px;height:24px}
${S} .tp-blocks{display:flex;flex-direction:column;gap:14px;margin-top:22px}
${S} .tp-btn{${styles[btn.style] || styles.fill};border-radius:var(--r);min-height:58px;padding:14px 56px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:700;font-size:15.5px;line-height:1.25;text-decoration:none;position:relative;transition:transform .15s,box-shadow .15s;width:100%;cursor:pointer;font-family:inherit}
${S} .tp-btn:hover{transform:translateY(-2px)}${btn.style === 'hard' ? `${S} .tp-btn:active{transform:translate(4px,4px);box-shadow:0 0 0 ${bd}}` : ''}
${S} .tp-btn .tp-th{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:calc(var(--r) * .6);object-fit:cover;background:#0001}
${S} .tp-card{${styles[btn.style] || styles.fill};border-radius:var(--r);padding:16px;text-align:left;width:100%;font-family:inherit}
${S} .tp-card h3{margin:0 0 4px;font-size:16px;font-weight:800}${S} .tp-card p{margin:0 0 10px;opacity:.8;font-size:14px;line-height:1.4}
${S} .tp-feat{display:block;text-decoration:none;overflow:hidden;padding:0}${S} .tp-feat img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}${S} .tp-feat b{display:block;padding:13px 16px;font-size:15.5px}
${S} .tp-lk{position:absolute;right:18px;top:50%;transform:translateY(-50%);width:18px;height:18px;opacity:.8}
${S} .tp-faq details{border-top:1px solid currentColor;border-color:color-mix(in srgb,currentColor 22%,transparent);padding:10px 0}${S} .tp-faq details:first-of-type{border-top:0}${S} .tp-faq summary{cursor:pointer;font-weight:700;font-size:15px}${S} .tp-faq details p{margin:8px 0 0}
${S} .tp-gal{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px;scrollbar-width:thin}${S} .tp-gal img{flex:0 0 78%;aspect-ratio:4/5;object-fit:cover;border-radius:min(var(--r),18px);scroll-snap-align:center}
${S} .tp-head{text-align:center;font-weight:800;font-size:17px;margin:10px 0 -2px}
${S} .tp-text{text-align:center;opacity:.88;font-size:15px;line-height:1.5;white-space:pre-line}
${S} .tp-img{display:block;border-radius:var(--r);overflow:hidden}${S} .tp-img img{display:block;width:100%}
${S} .tp-emb{border-radius:min(var(--r),18px);overflow:hidden;background:#0002}${S} .tp-emb iframe{display:block;width:100%;height:100%;border:0}
${S} .tp-div{height:1px;background:${text};opacity:.22;margin:6px 20%}
${S} .tp-row{display:flex;gap:8px;flex-wrap:wrap}
${S} .tp-chip{flex:1;min-width:64px;padding:10px;border-radius:calc(var(--r) * .7);border:2px solid currentColor;background:transparent;color:inherit;font-weight:800;cursor:pointer;font-family:inherit;font-size:15px}
${S} .tp-chip.on{background:currentColor}${S} .tp-chip.on span{color:${gt}}
${S} .tp-in2{flex:1;min-width:0;padding:12px 14px;border-radius:calc(var(--r) * .7);border:2px solid currentColor;background:#ffffff14;color:inherit;font:inherit;font-size:15px}
${S} .tp-in2::placeholder{color:inherit;opacity:.6}
${S} .tp-go{padding:12px 18px;border-radius:calc(var(--r) * .7);border:0;background:currentColor;font-weight:800;cursor:pointer;font-family:inherit;font-size:15px}${S} .tp-go span{color:${gt}}
${S} .tp-prod{display:grid;grid-template-columns:92px 1fr;gap:14px;align-items:center}${S} .tp-prod img,${S} .tp-prod .ph{width:92px;height:92px;border-radius:calc(var(--r) * .7);object-fit:cover;background:currentColor;opacity:1}
${S} .tp-price{font-weight:900;font-size:18px}
${S} .tp-count{display:flex;justify-content:center;gap:10px;margin-top:6px}${S} .tp-count div{text-align:center;min-width:54px}${S} .tp-count b{display:block;font-size:26px;font-variant-numeric:tabular-nums}${S} .tp-count small{opacity:.7;font-size:11px}
${S} .tp-anim-shake{animation:tpshake 3.2s ease-in-out infinite}${S} .tp-anim-pulse{animation:tppulse 1.8s ease-in-out infinite}${S} .tp-anim-glow{box-shadow:0 0 0 3px ${text}55,0 0 26px ${b}cc!important}
@keyframes tpshake{0%,86%,100%{transform:none}88%{transform:rotate(-2.5deg)}91%{transform:rotate(2.5deg)}94%{transform:rotate(-1.5deg)}97%{transform:rotate(1deg)}}@keyframes tppulse{50%{transform:scale(1.035)}}
@media (prefers-reduced-motion:reduce){${S} .tp-anim-shake,${S} .tp-anim-pulse{animation:none}}
${S} .tp-foot{text-align:center;margin-top:34px;font-size:13px}${S} .tp-foot a{display:inline-flex;align-items:center;gap:7px;padding:9px 15px;border-radius:999px;background:${text}1c;text-decoration:none;font-weight:700}
${S} .tp-foot i{width:16px;height:16px;border-radius:5px;background:${text};display:inline-block;transform:rotate(-8deg)}
${S} .tp-modal{position:fixed;inset:0;z-index:50;background:#0008;display:grid;place-items:end center;padding:12px}${S} .tp-modal[hidden]{display:none}
${S} .tp-sheet{width:100%;max-width:440px;background:#fff;color:#16132b;border-radius:22px;padding:22px;font-family:${F.css};max-height:90vh;overflow:auto}
${S} .tp-sheet h3{margin:0 0 6px;font-size:20px}${S} .tp-sheet p{margin:0 0 14px;color:#57536b;font-size:14.5px}${S} .tp-sheet .tp-go{background:#16132b;width:100%;padding:14px}${S} .tp-sheet .tp-go span{color:#fff}${S} .tp-sheet .tp-in2{border-color:#d8d5e6;background:#fff;color:#16132b;width:100%;margin-bottom:10px}
${S} .tp-sheet .x{float:right;border:0;background:#f0eef7;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:18px;color:#16132b}
${S} .tp-gate{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:20px;background:${back.startsWith('#') ? back : '#222'};-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px)}${S} .tp-gate[hidden]{display:none}
${S} .tp-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#16132b;color:#fff;padding:11px 16px;border-radius:12px;font-size:14px;z-index:70;max-width:90%}
@media (max-width:420px){${S} .tp-btn{padding:14px 52px;font-size:15px}}`;
  }

  // ---------- page ----------
  // opts: { live: true on the real page (links count clicks), now: ms, pro: bool, home: url of Tapto, here: base path }
  function render(p, opts = {}) {
    p = p || {}; const L = look(p), now = opts.now || Date.now(), cur = p.currency || 'usd', live = !!opts.live, H = esc(p.handle || '');
    const go = b => live ? `/go/${H}/${esc(b.id)}` : esc(safeUrl(b.url) || '#');
    const tgt = live ? '' : ' target="_blank" rel="noopener"';
    const ini = esc(String(p.name || p.handle || '?').trim().charAt(0).toUpperCase() || '?');
    const out = [];
    for (const b of (p.blocks || []).filter(x => visible(x, now))) {
      const anim = opts.pro && b.anim ? ` tp-anim-${esc(b.anim)}` : '', title = esc(b.title || '');
      if (b.t === 'link') { if (!safeUrl(b.url)) continue;
        if (b.layout === 'feature' && b.thumb) out.push(`<a class="tp-card tp-feat${anim}" href="${go(b)}"${tgt} data-b="${esc(b.id)}"><img src="${esc(b.thumb)}" alt="" loading="lazy"><b>${title || esc(b.url)}</b></a>`);
        else if (b.lock) out.push(`<a class="tp-btn${anim}" href="${go(b)}"${tgt} data-b="${esc(b.id)}" data-lock="${esc(b.lock)}">${b.thumb ? `<img class="tp-th" src="${esc(b.thumb)}" alt="" loading="lazy">` : ''}<span>${title || 'Locked link'}</span><svg class="tp-lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-label="Locked"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></a>`);
        else out.push(`<a class="tp-btn${anim}" href="${go(b)}"${tgt} data-b="${esc(b.id)}">${b.thumb ? `<img class="tp-th" src="${esc(b.thumb)}" alt="" loading="lazy">` : ''}<span>${title || esc(b.url)}</span></a>`); }
      else if (b.t === 'head') out.push(`<h2 class="tp-head">${title}</h2>`);
      else if (b.t === 'text') out.push(`<p class="tp-text">${esc(b.body || '')}</p>`);
      else if (b.t === 'div') out.push('<div class="tp-div" role="separator"></div>');
      else if (b.t === 'image') { if (!b.img) continue; const im = `<img src="${esc(b.img)}" alt="${esc(b.alt || '')}" loading="lazy">`; out.push(safeUrl(b.url) ? `<a class="tp-img" href="${go(b)}"${tgt} data-b="${esc(b.id)}">${im}</a>` : `<div class="tp-img">${im}</div>`); }
      else if (b.t === 'embed') { const e = embedOf(b.url); if (!e) { if (safeUrl(b.url)) out.push(`<a class="tp-btn" href="${go(b)}"${tgt}>${title || esc(b.url)}</a>`); continue; }
        out.push(`${b.title ? `<h2 class="tp-head">${title}</h2>` : ''}<div class="tp-emb" style="${e.ratio ? `aspect-ratio:${e.ratio};` : `height:${e.h}px;`}${e.max ? `max-width:${e.max}px;margin:0 auto;width:100%;` : ''}"><iframe src="${esc(e.src)}" title="${esc(e.kind)}" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" allowfullscreen></iframe></div>`); }
      else if (b.t === 'sub') out.push(`<form class="tp-card" data-act="sub" data-b="${esc(b.id)}"><h3>${title || 'Join my list'}</h3>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}<div class="tp-row"><input class="tp-in2" type="email" name="email" required placeholder="Your email" aria-label="Your email"><button class="tp-go"><span>${esc(b.cta || 'Subscribe')}</span></button></div></form>`);
      else if (b.t === 'tip') { const am = (Array.isArray(b.amounts) && b.amounts.length ? b.amounts : [3, 5, 10]).slice(0, 4);
        out.push(`<div class="tp-card" data-act="tip" data-b="${esc(b.id)}"><h3>${title || 'Buy me a coffee'}</h3>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}<div class="tp-row">${am.map((a, i) => `<button type="button" class="tp-chip${i === 1 || am.length === 1 ? ' on' : ''}" data-amt="${+a}"><span>${money(+a, cur)}</span></button>`).join('')}</div><button type="button" class="tp-go" data-pay style="width:100%;margin-top:10px"><span>${esc(b.cta || 'Send tip')}</span></button></div>`); }
      else if (b.t === 'prod') out.push(`<div class="tp-card tp-prod${anim}" data-act="prod" data-b="${esc(b.id)}">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : '<div class="ph" style="opacity:.18"></div>'}<div><h3>${title || 'My product'}</h3>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}<div class="tp-row" style="align-items:center;justify-content:space-between"><span class="tp-price">${money(+b.price || 0, cur)}</span><button type="button" class="tp-go" data-pay><span>${esc(b.cta || 'Buy')}</span></button></div></div></div>`);
      else if (b.t === 'book' || b.t === 'form') { if (!safeUrl(b.url)) continue; out.push(`<a class="tp-card${anim}" href="${go(b)}"${tgt} data-b="${esc(b.id)}" style="display:block;text-decoration:none"><h3>${title || (b.t === 'book' ? 'Book a call with me' : 'Get in touch')}</h3>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}<span class="tp-go" style="display:inline-block"><span>${esc(b.cta || (b.t === 'book' ? 'Pick a time' : 'Open the form'))}</span></span></a>`); }
      else if (b.t === 'map') { if (!b.addr) continue; out.push(`${b.title ? `<h2 class="tp-head">${title}</h2>` : ''}<div class="tp-emb" style="height:240px"><iframe src="https://maps.google.com/maps?q=${encodeURIComponent(b.addr)}&z=15&output=embed" title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div><a class="tp-btn" style="min-height:46px;padding:10px 20px" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.addr)}" target="_blank" rel="noopener">${esc(b.cta || 'Get directions')}</a>`); }
      else if (b.t === 'vcard') { if (!b.name || !(b.phone || b.email)) continue; const v = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, ' ');
        const card = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${v(b.name)}`, `N:${v(b.name.split(' ').slice(-1)[0])};${v(b.name.split(' ').slice(0, -1).join(' '))};;;`, b.org ? `ORG:${v(b.org)}` : '', b.role ? `TITLE:${v(b.role)}` : '', b.phone ? `TEL;TYPE=CELL:${v(b.phone)}` : '', b.email ? `EMAIL:${v(b.email)}` : '', safeUrl(b.site) ? `URL:${v(b.site)}` : '', 'END:VCARD'].filter(Boolean).join('\r\n');
        out.push(`<a class="tp-btn" data-b="${esc(b.id)}" href="data:text/vcard;charset=utf-8,${encodeURIComponent(card)}" download="${esc(b.name.replace(/[^\w ]+/g, '').trim() || 'contact')}.vcf"><span>${title || 'Save my contact'}</span></a>`); }
      else if (b.t === 'faq') { const it = (b.items || []).filter(x => x && x.q); if (!it.length) continue; out.push(`<div class="tp-card tp-faq">${b.title ? `<h3>${title}</h3>` : ''}${it.map(x => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a || '')}</p></details>`).join('')}</div>`); }
      else if (b.t === 'gallery') { const im = (b.imgs || []).filter(Boolean); if (!im.length) continue; out.push(`${b.title ? `<h2 class="tp-head">${title}</h2>` : ''}<div class="tp-gal" tabindex="0" aria-label="Pictures">${im.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>`); }
      else if (b.t === 'count') { if (!b.at) continue; out.push(`<div class="tp-card" style="text-align:center" data-count="${+b.at}"><h3>${title || 'Coming soon'}</h3><div class="tp-count">${['days', 'hrs', 'min', 'sec'].map(u => `<div><b>00</b><small>${u}</small></div>`).join('')}</div></div>`); }
    }
    const soc = (p.socials || []).map(s => ({ ...s, u: socialUrl(s.k, s.v) })).filter(s => SOCIAL[s.k] && s.u)
      .map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener me" aria-label="${SOCIAL[s.k][0]}" title="${SOCIAL[s.k][0]}">${SOCIAL[s.k][1]}</a>`).join('');
    const socHtml = soc ? `<nav class="tp-soc" aria-label="Social links">${soc}</nav>` : '';
    const fx = L.bg.type === 'aura' ? `<div class="tp-bgfx"><div class="tp-aura"${p.avatar ? ` style="background-image:url('${esc(p.avatar)}')"` : ''}></div></div>` : L.bg.type === 'blobs' ? `<div class="tp-bgfx" style="background:${color(L.bg.c1, '#fff')}"><div class="tp-blob a"></div><div class="tp-blob b"></div><div class="tp-blob c"></div></div>` : '';
    const share = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>`;
    const home = esc(opts.home || 'https://tapto.shipvolta.com');
    const html = `<div class="tp">${fx}<div class="tp-top"><button class="tp-ico" type="button" data-act="share" aria-label="Share this page">${share}</button></div>
<main class="tp-col tp-in"><div class="tp-av">${p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : ini}</div><h1 class="tp-name">${esc(p.name || '@' + (p.handle || ''))}${p.verified ? '<span class="tp-ver" title="Pro creator">✓</span>' : ''}</h1>${p.bio ? `<p class="tp-bio">${esc(p.bio)}</p>` : ''}
${p.socialPos === 'bottom' ? '' : socHtml}<div class="tp-blocks tp-in">${out.join('')}</div>${p.socialPos === 'bottom' ? socHtml : ''}
${opts.branding === false ? '' : `<footer class="tp-foot"><a href="${home}/?ref=${H}" target="_blank" rel="noopener"><i></i>Make your own Tapto</a></footer>`}</main>
<div class="tp-modal" id="tp-modal" hidden></div>${p.sensitive ? `<div class="tp-gate" id="tp-gate"><div class="tp-sheet" style="text-align:center"><h3>Sensitive content</h3><p>This page may not be suitable for everyone. You must be 18 or older to continue.</p><button class="tp-go" type="button" data-act="gate"><span>I'm 18 or older, continue</span></button></div></div>` : ''}</div>`;
    return { css: css(p, L), html, font: FONTS[L.font], look: L };
  }

  // the small script that makes the public page work (tips, products, subscribe, share, countdown, the age check)
  const SCRIPT = `(()=>{const R=document.querySelector('.tp'),H=R.dataset.h,live=R.dataset.live==='1',M=document.getElementById('tp-modal');
const toast=t=>{const d=document.createElement('div');d.className='tp-toast';d.textContent=t;R.appendChild(d);setTimeout(()=>d.remove(),3200)};
const api=(u,b)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Something went wrong. Try again.');return j});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sheet=h=>{M.innerHTML='<div class="tp-sheet" role="dialog" aria-modal="true"><button class="x" type="button" aria-label="Close" data-x>×</button>'+h+'</div>';M.hidden=false;const f=M.querySelector('input');if(f)f.focus()};
M.addEventListener('click',e=>{if(e.target===M||e.target.closest('[data-x]'))M.hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape')M.hidden=true});
if(live)try{navigator.sendBeacon('/api/v/'+H,new Blob([JSON.stringify({r:document.referrer,s:new URLSearchParams(location.search).get('utm_source')||''})],{type:'application/json'}))}catch(_){}
const pay=async(card,amt)=>{if(!live)return toast('Payments work on your live page.');const email=card.querySelector('[name=pe]');sheet('<h3>'+(amt?'Send a tip':'Checkout')+'</h3><p>You pay securely with Stripe. Your receipt goes to your email.</p><input class="tp-in2" type="email" name="pe" placeholder="Your email" required aria-label="Your email">'+(amt?'<input class="tp-in2" name="pm" maxlength="200" placeholder="Say something nice (optional)" aria-label="Message">':'')+'<button class="tp-go" type="button" data-go><span>Continue to payment</span></button>');
M.querySelector('[data-go]').onclick=async e=>{const em=M.querySelector('[name=pe]').value.trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(em))return toast('Enter your email.');e.currentTarget.disabled=true;try{const j=await api('/api/pay/'+H+'/'+card.dataset.b,{amount:amt,email:em,note:(M.querySelector('[name=pm]')||{}).value||''});location.href=j.url}catch(x){toast(x.message);e.currentTarget.disabled=false}}};
R.addEventListener('click',e=>{const l=e.target.closest('[data-lock]');if(!l)return;e.preventDefault();e.stopImmediatePropagation();if(!live)return toast('Locked links ask visitors first on your live page.');
if(l.dataset.lock==='age'){sheet('<h3>Are you 18 or older?</h3><p>This link may not be suitable for everyone.</p><button class="tp-go" type="button" data-ok><span>Yes, continue</span></button>');M.querySelector('[data-ok]').onclick=()=>{M.hidden=true;location.href=l.getAttribute('href')};return}
sheet('<h3>This link is locked</h3><p>Enter the code to open it.</p><input class="tp-in2" name="lc" autocomplete="off" aria-label="Code"><button class="tp-go" type="button" data-ok><span>Unlock</span></button>');const go=async()=>{try{const j=await api('/api/unlock/'+H+'/'+l.dataset.b,{code:M.querySelector('[name=lc]').value});M.hidden=true;location.href=j.url}catch(x){toast(x.message)}};M.querySelector('[data-ok]').onclick=go;M.querySelector('[name=lc]').onkeydown=ev=>{if(ev.key==='Enter')go()}},true);
R.addEventListener('click',async e=>{const c=e.target.closest('.tp-chip');if(c){c.parentNode.querySelectorAll('.tp-chip').forEach(x=>x.classList.toggle('on',x===c));return}
const p=e.target.closest('[data-pay]');if(p){const card=p.closest('[data-act]');if(card.dataset.act==='tip'){let a=+(card.querySelector('.tp-chip.on')||{dataset:{}}).dataset.amt||0;pay(card,a)}else pay(card,0);return}
const a=e.target.closest('[data-act]');if(!a)return;
if(a.dataset.act==='share'){const u=location.href.split('?')[0];if(navigator.share)navigator.share({title:document.title,url:u}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(u);toast('Link copied')}}
if(a.dataset.act==='gate'){document.getElementById('tp-gate').hidden=true;try{sessionStorage.setItem('tp-gate-'+H,'1')}catch(_){}}});
R.addEventListener('submit',async e=>{const f=e.target.closest('[data-act=sub]');if(!f)return;e.preventDefault();if(!live)return toast('Sign-ups work on your live page.');const b=f.querySelector('button');b.disabled=true;
try{await api('/api/sub/'+H,{email:f.email.value,b:f.dataset.b});f.innerHTML='<h3>You are in. Thank you!</h3><p>Check your inbox soon.</p>'}catch(x){toast(x.message);b.disabled=false}});
const g=document.getElementById('tp-gate');try{if(g&&sessionStorage.getItem('tp-gate-'+H))g.hidden=true}catch(_){}
const cd=[...R.querySelectorAll('[data-count]')];const tick=()=>cd.forEach(c=>{let s=Math.max(0,Math.floor((+c.dataset.count-Date.now())/1e3));const v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];c.querySelectorAll('b').forEach((b,i)=>b.textContent=String(v[i]).padStart(2,'0'))});if(cd.length){tick();setInterval(tick,1000)}
const q=new URLSearchParams(location.search);if(live&&q.get('paid')){history.replaceState(null,'',location.pathname);api('/api/paid/'+H,{session:q.get('paid')}).then(j=>sheet('<h3>'+(j.kind==='tip'?'Thank you for the tip!':'Payment received')+'</h3><p>'+(j.kind==='tip'?'It really helps. A receipt is on its way to your email.':'A receipt and your order details are on their way to your email.')+'</p>'+(j.deliver&&j.deliver.note?'<p>'+esc(j.deliver.note)+'</p>':'')+(j.deliver&&j.deliver.url?'<a class="tp-go" style="display:block;text-align:center;text-decoration:none" href="'+esc(j.deliver.url)+'" target="_blank" rel="noopener"><span>Open your purchase</span></a>':''))).catch(x=>toast(x.message))}
if(live&&q.get('cancelled'))history.replaceState(null,'',location.pathname);
window.__tpToast=toast})();`;

  const api = { render, THEMES, FONTS, SOCIAL, embedOf, socialUrl, safeUrl, esc, money, visible, look, SCRIPT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TaptoRender = api;
})(typeof window !== 'undefined' ? window : globalThis);
