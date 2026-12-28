"""Complete all three rooms, save a postcard, revisit, and check real input on mobile."""
from play import *

def test(browser):
    page,errors,urls=create(browser,1260,810)
    c=page.context
    def state():return page.evaluate('window.VenturoRoom.room()')
    def obtain(i):
        press(page,'find/'+str(i))
        page.wait_for_function('(i)=>Boolean(window.VenturoRoom.room().mask & (1<<i))',arg=i,timeout=28000)
    def close():
        if page.locator('dialog[open]').count():press(page,'close')
    press(page,'outfit');press(page,'pet/1');press(page,'color/2')
    shot(page,'clothes');close()
    for index,key in enumerate(['lodge','cafe','library']):
        if index:press(page,'room/'+key)
        assert state()['id']==key
        expect(page.locator('.tabs button[aria-pressed=true]')).to_have_attribute('data-do','room/'+key)
        assert state()['mask']==0
        shot(page,key+'-start')
        for i in [0,2,1]:obtain(i)
        expect(page.locator('dialog[open]')).to_be_visible()
        assert state()['mask']==7
        shot(page,key+'-win')
        print(key,state(),flush=True)
        close()
        shot(page,key+'-prize')
    press(page,'photo')
    shot(page,'postcard')
    with page.expect_download() as info:page.locator('dialog a').click()
    info.value.save_as(PROOF/'postcard-export.png')
    assert (PROOF/'postcard-export.png').stat().st_size>20000
    close()
    page.reload();ready(page)
    assert state()['mask']==7 and state()['id']=='library'
    press(page,'quest');press(page,'reset')
    assert state()['mask']==0
    press(page,'room/lodge')
    assert state()['mask']==7
    press(page,'bag')
    assert page.locator('.badge.won').count()==3
    close()
    press(page,'sky');press(page,'sky')
    page.wait_for_timeout(1400)
    shot(page,'lodge-night')
    press(page,'view');shot(page,'overhead')
    page.keyboard.press('j')
    press(page,'write')
    page.locator('#vc-text').fill('茶壺放在窗台 · <svg onload=bad()>')
    press(page,'review');press(page,'send')
    assert '茶壺放在窗台' in page.locator('.records').inner_text()
    assert page.locator('.records svg').count()==0
    close()
    assert not errors and not urls,(errors,urls)
    c.close()
    print('desktop postcard, progress, journal markup, reset passed',flush=True)

def mobile(browser):
    page,errors,urls=create(browser,390,844,True)
    page.wait_for_timeout(500)
    shot(page,'phone')
    page.locator('[data-do="find/1"]').tap()
    page.wait_for_function('window.VenturoRoom.room().mask===2')
    page.locator('[data-do="room/cafe"]').tap()
    page.locator('[data-do="quest"]').tap();shot(page,'phone-quest')
    page.locator('dialog [data-do="find/0"]').tap()
    page.wait_for_function('window.VenturoRoom.room().mask===1')
    press(page,'room/lodge')
    assert page.evaluate('window.VenturoRoom.room().mask')==2
    press(page,'photo');shot(page,'phone-photo')
    press(page,'close')
    page.set_viewport_size({'width':844,'height':390})
    shot(page,'landscape')
    page.set_viewport_size({'width':320,'height':640})
    shot(page,'small')
    assert not errors and not urls,(errors,urls)
    print('mobile touch + independent rooms passed',flush=True)
    page.context.close()

if __name__=='__main__':
    print('bundle',hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest(),flush=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        try:
            test(browser)
            mobile(browser)
        finally:browser.close()
