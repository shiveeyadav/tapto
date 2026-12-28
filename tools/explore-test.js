// Explore: only pages that opt in (and are not sensitive, and have a link) are listed; categories and search work.
const { spawn } = require('child_process'), fs = require('fs'); const PORT = 4335, B = 'http://localhost:' + PORT, D = '/tmp/tapto-ex'; fs.rmSync(D, { recursive: true, force: true });
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT, DATA_DIR: D }, stdio: 'ignore' }); let P = 0, F = 0; const ok = (c, m) => { c ? P++ : F++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const api = async (p, m = 'GET', b, t) => { const r = await fetch(B + '/api/' + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const mk = async (h, page) => { const r = await api('register', 'POST', { email: h + '@t.dev', password: 'goodpass123', handle: h, name: h }); const T = r.j.token; await api('page', 'PUT', page, T); return T; };
setTimeout(async () => { try {
  await mk('bakerbea', { name: 'Bea Bakes', bio: 'Sourdough in Leeds', explore: true, cat: 'food', blocks: [{ t: 'link', title: 'Order bread', url: 'https://bea.example' }] });
  await mk('djmax', { name: 'DJ Max', bio: 'House and disco', explore: true, cat: 'music', blocks: [{ t: 'link', title: 'Mixes', url: 'https://max.example' }] });
  await mk('hidden1', { name: 'Not listed', explore: false, blocks: [{ t: 'link', title: 'x', url: 'https://x.example' }] });
  await mk('adult1', { name: 'Adult page', explore: true, sensitive: true, blocks: [{ t: 'link', title: 'x', url: 'https://x.example' }] });
  await mk('empty1', { name: 'No links yet', explore: true });
  let h = await (await fetch(B + '/explore')).text(); ok(h.includes('Bea Bakes') && h.includes('DJ Max'), 'opted-in pages listed');
  ok(!h.includes('Not listed'), 'opted-out page not listed'); ok(!h.includes('Adult page'), 'sensitive page not listed'); ok(!h.includes('No links yet'), 'page without links not listed');
  h = await (await fetch(B + '/explore?c=music')).text(); ok(h.includes('DJ Max') && !h.includes('Bea Bakes'), 'category filter');
  h = await (await fetch(B + '/explore?q=sourdough')).text(); ok(h.includes('Bea Bakes') && !h.includes('DJ Max'), 'search by bio');
  h = await (await fetch(B + '/explore?q=%3Cscript%3E')).text(); ok(!h.includes('<script>alert') && h.includes('&lt;script&gt;'), 'search text is escaped');
  ok((await fetch(B + '/bakerbea')).status === 200, 'the page itself still works');
  const sm = await (await fetch(B + '/sitemap.xml')).text(); ok(sm.includes('/explore'), 'explore in the sitemap');
  const i = await api('info'); ok(i.j.cats && i.j.cats.food, 'categories in /api/info');
} catch (e) { console.error(e); F++; } srv.kill(); console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0); }, 1000);
