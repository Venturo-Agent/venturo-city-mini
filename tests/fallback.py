"""WebGL-free environment and storage denial. Poster targets must remain playable."""
from play import *
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--disable-webgl'])
    page=browser.new_page(viewport={'width':390,'height':800},has_touch=True,offline=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}})")
    page.goto((ROOT/'index.html').as_uri(),wait_until='domcontentloaded')
    expect(page.locator('.vc')).to_have_attribute('data-ready','light')
    for room in ['lodge','cafe','library']:
        press(page,'room/'+room)
        page.wait_for_function('document.querySelector(".alt img").naturalWidth>0')
        if room=='cafe':shot(page,'poster')
        for k in range(3):press(page,'find/'+str(k))
        assert page.evaluate('window.VenturoRoom.room().mask')==7
        press(page,'close')
    press(page,'bag')
    assert page.locator('.badge.won').count()==3
    assert not errors,errors
    print('WebGL disabled, no storage, offline, all nine objects and three badges passed',flush=True)
    browser.close()
