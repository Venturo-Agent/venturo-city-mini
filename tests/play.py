"""Run a new isolated Chromium process against this project's offline bundle."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os,sys,json,hashlib

ROOT = Path(__file__).resolve().parents[1]
PROOF = Path(os.environ.get('MINI_PROOF','dist/proof')).resolve()
PROOF.mkdir(exist_ok=True,parents=True)
def shot(page,name):
    page.mouse.move(4,4)
    page.wait_for_timeout(450)
    page.screenshot(path=PROOF/(name+'.png'))
def press(page,cmd):
    page.locator('[data-do="'+cmd+'"]:visible').last.click(timeout=22000)
def ready(page):
    expect(page.locator('.vc')).to_have_attribute('data-ready','3d',timeout=55000)
def create(browser,w,h,touch=False):
    errors,urls=[],[]
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=touch,accept_downloads=True,locale='zh-TW')
    page=ctx.new_page()
    page.on('console',lambda m: errors.append(m.text[:320]) if m.type=='error' or 'unavailable' in m.text else None)
    page.on('pageerror',lambda e:errors.append(str(e)[:240]))
    page.on('request',lambda req:urls.append(req.url[:90]) if req.url.startswith(('https:','http:')) else None)
    page.set_default_timeout(20000)
    page.goto((ROOT/'index.html').as_uri(),wait_until='domcontentloaded')
    page.wait_for_selector('.vc[data-ready]',state='attached',timeout=45000)
    if errors:print('load errors',errors,flush=True)
    ready(page)
    return page,errors,urls

def preview(browser):
    page,errors,urls=create(browser,1300,822)
    page.wait_for_timeout(900)
    shot(page,'lodge')
    for key in ['cafe','library']:
        press(page,'room/'+key)
        shot(page,key)
    press(page,'sky');press(page,'sky')
    page.wait_for_timeout(1200)
    shot(page,'night')
    page.set_viewport_size({'width':390,'height':844})
    press(page,'room/lodge')
    shot(page,'mobile')
    print('offline',errors,urls,flush=True)
    assert not errors and not urls
    page.context.close()

if __name__=='__main__':
    print('source',hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest(),flush=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        try:preview(browser)
        finally:browser.close()
