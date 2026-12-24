# Full UI test: python3 tools/ui-test.py  (needs Playwright and Google Chrome)
import subprocess, time, os, shutil, re
from playwright.sync_api import sync_playwright
D='/tmp/tapto-ui'; shutil.rmtree(D, ignore_errors=True); B='http://localhost:4330'
mk=subprocess.Popen(['node','tools/mocks.js'])
sv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'4330','DATA_DIR':D,'STRIPE_SECRET_KEY':'sk_test_p','STRIPE_API':'http://localhost:4311/v1/','IMPORT_TEST_URL':'http://localhost:4312/'})
time.sleep(1); P=F=0; errs=[]
def ok(c,m):
    global P,F
    if c: P+=1
    else: F+=1; print('FAIL',m)
try:
  with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def ctx(**k):
        c=br.new_context(user_agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36',**k); c.add_init_script("window.__t=1")
        c.route('**/*', lambda r: r.abort() if re.search(r'fonts\.g|shipvolta|youtube|spotify|google\.com', r.request.url) else r.continue_()); return c
    c=ctx(viewport={'width':1400,'height':900}); pg=c.new_page()
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); ok(pg.is_visible('#landing h1'),'landing')
    pg.click('[data-import] input'); pg.fill('[data-import] input','linktr.ee/zoe'); pg.click('[data-import] button'); pg.wait_for_url('**/signup?import=1')
    pg.fill('[name=handle]','zoe.clay'); pg.wait_for_timeout(400); ok('yours' in pg.inner_text('#hh'),'handle free')
    pg.fill('[name=name]','Zoe'); pg.fill('[name=email]','zoe@ex.com'); pg.fill('[name=password]','password123'); pg.click('#af button')
    pg.wait_for_selector('.modal'); pg.wait_for_selector('#img:has-text("Add")',timeout=8000); ok('2 links' in pg.inner_text('#imo') or 'links' in pg.inner_text('#imo'),'import preview')
    pg.click('#img'); pg.wait_for_timeout(700); ok(pg.locator('.blk').count()==2 and 'My shop' in pg.inner_text('#list'),'imported blocks replaced starter')
    ok(pg.locator('#soc .s').count()==1,'instagram imported')
    pg.click('[data-a=add]'); pg.click('#pick [data-k=tip]'); pg.wait_for_timeout(200); ok(pg.locator('.blk').count()==3,'tip added')
    pg.fill('.blk[data-i="0"] [data-f=title]','Buy me clay')
    pg.click('[data-a=add]'); pg.click('#pick [data-k=prod]'); pg.fill('.blk[data-i="0"] [data-f=title]','Glaze guide'); pg.fill('.blk[data-i="0"] [data-f=price]','9'); pg.fill('.blk[data-i="0"] [data-f=deliverUrl]','https://drive.example.com/g')
    pg.click('[data-a=add]'); pg.click('#pick [data-k=sub]')
    pg.click('[data-a=add]'); pg.click('#pick [data-k=count]')
    pg.wait_for_timeout(900); n=pg.locator('.blk').count(); ok(n==6,'6 blocks %d'%n)
    # toggle, move, delete and undo
    pg.click('.blk[data-i="0"] [data-tog]'); ok('off' in pg.get_attribute('.blk[data-i="0"]','class'),'toggled off')
    pg.click('.blk[data-i="1"] [data-open]'); pg.click('.blk[data-i="1"] [data-mv="1"]'); ok('Glaze guide' in pg.inner_text('.blk[data-i="1"]') and 'Join my list' in pg.inner_text('.blk[data-i="2"]'),'moved down')
    pg.click('.blk[data-i="2"] [data-del]'); ok(pg.locator('.blk').count()==5,'deleted'); pg.click('#toast button'); ok(pg.locator('.blk').count()==6,'undo')
    pg.wait_for_timeout(900); ok(pg.inner_text('#saved')=='All changes saved','saved')
    pv=pg.frame_locator('#pv'); ok('Glaze guide' in pv.locator('body').inner_text(),'preview shows product')
    # AI without key
    pg.click('.acts [data-a=ai]'); pg.fill('#aip','I am a potter in Kyoto selling classes'); pg.click('#aig'); pg.wait_for_timeout(300); ok('not switched on' in pg.inner_text('#aio'),'ai off message'); pg.keyboard.press('Escape')
    # appearance
    pg.click('.side [data-nv=look]'); pg.click('.themes .sw[data-t=forest]'); pg.click('#bgt [data-v=grad]'); pg.click('#bst [data-v=hard]'); pg.click('#fnt [data-v=serif]'); pg.wait_for_timeout(900)
    me=pg.evaluate("fetch('/api/me',{headers:{Authorization:'Bearer '+localStorage.getItem('tapto_t')}}).then(r=>r.json())")
    t=me['page']['theme']; ok(t['id']=='forest' and t['bg']['type']=='grad' and t['btn']['style']=='hard' and t['font']=='serif','theme saved %s'%t)
    # earn with own key
    pg.click('.side [data-nv=earn]'); pg.fill('#sk','sk_test_abcdefghijkl'); pg.click('#skey'); pg.wait_for_selector('text=Payments are on'); ok('Zoe Studio' in pg.inner_text('#sc'),'stripe on')
    # settings: QR + sensitive off + rename
    pg.click('.side [data-nv=settings]'); ok(pg.locator('#qr svg').count()==1,'qr')
    with pg.expect_download() as d: pg.click('#qpng')
    ok(d.value.suggested_filename.endswith('.png'),'qr png')
    pg.fill('[data-seo=title]','Zoe Clay Studio'); pg.wait_for_timeout(700)
    # pro upgrade through fake checkout
    pg.click('#up'); pg.wait_for_url('**/app/settings**'); pg.wait_for_selector('text=Tapto Pro'); ok('ON' in pg.inner_text('#plan'),'pro on')
    pg.uncheck('#brand'); pg.wait_for_timeout(700)
    # public page
    q=c.new_page(); q.on('pageerror',lambda e:errs.append('pub '+str(e))); q.goto(B+'/zoe.clay'); ok(q.title()=='Zoe Clay Studio','seo title')
    body=q.inner_text('body'); ok('Glaze guide' in body and 'Buy me clay' in body and 'Coming soon' not in body and 'Make your own' not in body,'public: hidden tip, no badge')
    ok(q.locator('[data-count]').count()==0,'hidden countdown not on page')
    q.fill('[data-act=sub] input','fan@ex.com'); q.click('[data-act=sub] button'); q.wait_for_selector('text=You are in'); ok(True,'subscribed')
    q.click('[data-act=prod] [data-pay]'); q.fill('[name=pe]','buyer@ex.com'); q.click('[data-go]'); q.wait_for_selector('text=Payment received',timeout=8000)
    ok(q.locator('#tp-modal a[href="https://drive.example.com/g"]').count()==1,'delivery link after paying')
    ok(q.get_attribute('.tp-btn >> nth=0','href').startswith('/go/zoe.clay/'),'links count clicks')
    # stats/audience/orders
    pg.click('.side [data-nv=audience]'); pg.wait_for_timeout(500); ok('fan@ex.com' in pg.inner_text('#sl'),'audience lists fan')
    pg.click('.side [data-nv=earn]'); pg.wait_for_timeout(700); ok('Glaze guide' in pg.inner_text('#ord'),'order listed')
    pg.click('.side [data-nv=stats]'); pg.wait_for_timeout(700); ok(pg.inner_text('.kpi b >> nth=0')!='0','views counted')
    # sensitive gate
    pg.click('.side [data-nv=settings]'); pg.check('#sens'); pg.wait_for_timeout(800); q.goto(B+'/zoe.clay'); ok(q.is_visible('#tp-gate'),'gate shown'); q.click('[data-act=gate]'); ok(not q.is_visible('#tp-gate'),'gate passed')
    # mobile editor
    m=ctx(viewport={'width':390,'height':844},is_mobile=True,has_touch=True); mp=m.new_page(); mp.on('pageerror',lambda e:errs.append('m '+str(e)))
    mp.goto(B+'/login'); mp.fill('[name=email]','zoe@ex.com'); mp.fill('[name=password]','password123'); mp.click('#af button'); mp.wait_for_url('**/app'); mp.wait_for_selector('.app')
    ok(mp.is_visible('.mnav'),'mobile nav'); mp.click('#pvb'); ok(mp.is_visible('#prev'),'mobile preview'); mp.click('#pvb'); ok(not mp.is_visible('#prev'),'back to edit')
    ok(mp.evaluate('document.documentElement.scrollWidth')<=392,'no sideways scroll'); mp.screenshot(path='/tmp/ts/m_app.png',full_page=True)
    mp.click('.mnav [data-nv=look]'); ok(mp.evaluate('document.documentElement.scrollWidth')<=392,'look fits')
    # logout, bad login, forgot without mail
    pg.click('.side [data-nv=settings]'); pg.click('#out'); pg.wait_for_url(B+'/'); pg.goto(B+'/login'); pg.fill('[name=email]','zoe@ex.com'); pg.fill('[name=password]','wrongpass'); pg.click('#af button'); pg.wait_for_selector('.err'); ok('Wrong' in pg.inner_text('.err'),'bad login')
    pg.click('#fg'); pg.wait_for_timeout(300); ok('not switched on' in pg.inner_text('#aerr'),'forgot without mail')
    br.close()
finally:
    sv.kill(); mk.kill()
print('errors',errs); print(P,'passed',F,'failed')
