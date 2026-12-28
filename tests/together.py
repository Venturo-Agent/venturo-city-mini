"""Two fresh browser contexts, an SDK test double, and the actual Space actions."""
from play import *
import subprocess,tempfile
def test(browser):
    with tempfile.TemporaryDirectory() as td:
        address=Path(td)/'fixture.html'
        host=subprocess.Popen(['node','tests/space-host.mjs',str(address)],cwd=ROOT,
            text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
        try:
            assert host.stdout.readline().strip()=='ready'
            identities={'owner':{'id':'owner','name':'Host','owner':True,'role':'edit'},
                        'friend':{'id':'friend','name':'Guest','owner':False,'role':'use'}}
            pages={}; jobs=[]; errors=[];sent=[]
            def view(who):
                return {'you':identities[who],'host':identities['owner'],'present':list(identities.values())}
            def forward(who,method,args):
                sent.append([who,method,args])
                value={'who':who,'role':identities[who]['role'],'method':method,'args':args}
                host.stdin.write(json.dumps(value)+'\n');host.stdin.flush()
                r=json.loads(host.stdout.readline())
                if 'error' in r:raise ValueError(r['error'])
                if r['change']:jobs.append(who)
                return r['value']
            def sync(cycles=3):
                for i in range(cycles):
                    for p in pages.values():p.wait_for_timeout(210)
                    notify=set(jobs);jobs.clear()
                    for who,page in pages.items():
                        if notify-{who}:page.evaluate("(v)=>window.viewerEvent?.(v,{type:'change'})",view(who))
            def progress(page,n):
                for i in range(18):
                    sync(1)
                    if page.evaluate('window.VenturoRoom.room().mask')==n:return
                raise AssertionError((n,page.evaluate('window.VenturoRoom.room()'),sent[-4:]))
            for who in identities:
                ctx=browser.new_context(viewport={'width':970,'height':780} if who=='owner' else {'width':390,'height':844},locale='zh-TW')
                page=ctx.new_page();pages[who]=page
                page.on('pageerror',lambda err:errors.append(str(err)))
                page.on('request',lambda req:errors.append(req.url) if req.url.startswith('http') else None)
                page.add_init_script('window.fakeViewer='+json.dumps(view(who)))
                page.expose_function('callAction',lambda method,args,name=who:forward(name,method,args))
                page.goto(address.as_uri(),wait_until='domcontentloaded');ready(page)
            a,b=pages.values()
            assert not sent,'Space actions should not run on mount'
            for p in [a,b]:
                press(p,'people');press(p,'join')
                expect(p.locator('.num')).to_have_text('2',timeout=22000)
            sync()
            for p in [a,b]:expect(p.locator('.hint')).to_contain_text('2 人同房')
            press(b,'outfit');press(b,'color/1');press(b,'close')
            press(a,'find/0');progress(a,1);progress(b,1)
            press(b,'find/2');progress(b,5);progress(a,5)
            press(b,'wave');sync()
            shot(a,'together');shot(b,'together-phone')
            print('cross-context',a.evaluate('window.VenturoRoom.room()'),b.evaluate('window.VenturoRoom.room()'),flush=True)
            assert any(data.get('op')=='pose' and data['pose']['palette']==1 and data['pose']['wave']>0 for who,_,data in sent if who=='friend')
            press(a,'room/cafe');sync()
            assert a.evaluate('window.VenturoRoom.room().mask')==0
            assert b.evaluate('window.VenturoRoom.room().mask')==5
            press(a,'room/lodge');sync();progress(a,5)
            identities['friend']['role']='view'
            b.evaluate("(v)=>window.viewerEvent(v,{type:'change'})",view('friend'))
            sync()
            assert b.locator('.spot:visible').count()==0
            expect(b.locator('.hint')).to_contain_text('旁觀')
            before=len(sent)
            press(b,'quest')
            assert b.locator('dialog [data-do="find/1"]').is_disabled()
            shot(b,'watch')
            press(b,'close');press(b,'wave');sync()
            assert not any(who=='friend' and method=='act' for who,method,_ in sent[before:])
            press(a,'find/1');progress(a,7);progress(b,7)
            for page in [a,b]:
                if page.locator('dialog[open]').count():press(page,'close')
                press(page,'people');press(page,'alone')
                assert page.evaluate('window.VenturoRoom.room().mode')=='solo'
                assert page.evaluate('window.VenturoRoom.room().mask')==0
            for who,method,data in sent:
                assert not set(data)-{'op','item','room','round','pose'}
                if 'pose' in data:assert set(data['pose'])=={'x','z','palette','wave'}
            assert not errors,errors
            print('2 isolated worlds, roles, room changes and privacy passed',len(sent),flush=True)
        finally:
            host.stdin.close()
            assert host.wait(timeout=10)==0
            for page in pages.values():page.context.close()

def tabs(browser):
    a,errors,urls=create(browser,960,710)
    press(a,'people')
    with a.context.expect_page() as incoming:press(a,'pair')
    b=incoming.value;ready(b)
    for p in [a,b]:expect(p.locator('.num')).to_have_text('2',timeout=22000)
    press(b,'find/0')
    for p in [a,b]:p.wait_for_function('window.VenturoRoom.room().mask===1',timeout=30000)
    press(a,'find/1')
    for p in [a,b]:p.wait_for_function('window.VenturoRoom.room().mask===3',timeout=30000)
    shot(a,'pair')
    press(a,'people');press(a,'alone')
    assert a.evaluate('window.VenturoRoom.room().mask')==0
    assert not errors and not urls,(errors,urls)
    print('two local tabs passed',flush=True)
    a.context.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        try:test(browser);tabs(browser)
        finally:browser.close()
