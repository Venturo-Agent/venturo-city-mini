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
                page.add_init_script('window.changesOnly=true;window.fakeViewer='+json.dumps(view(who)))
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
            # Keep the roster unchanged and withhold all viewer notifications.
            # Each room must render the current snapshot, including a return visit.
            jobs.clear()
            for name in ['cafe','library']:
                press(a,'room/'+name)
                expect(a.locator('.hint')).to_contain_text('1 人同房 · 2 人在線',timeout=9000)
                assert a.evaluate('window.VenturoRoom.room()')==dict(id=name,mask=0,mode='space')
                assert b.evaluate('window.VenturoRoom.room().mask')==5
            assert a.evaluate('window.snapshots')==2
            shot(a,'room-switch')
            press(a,'room/cafe');sync()
            assert a.evaluate('window.VenturoRoom.room().mask')==0
            assert b.evaluate('window.VenturoRoom.room().mask')==5
            press(a,'room/lodge')
            expect(a.locator('.hint')).to_contain_text('2 人同房 · 2 人在線',timeout=9000)
            sync();progress(a,5)
            print('stable presence through lodge / cafe / library / cafe / lodge passed',flush=True)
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

def roster_optional(browser):
    """A missing SDK roster never substitutes for authorization by the actual action."""
    with tempfile.TemporaryDirectory() as td:
        address=Path(td)/'fixture.html'
        host=subprocess.Popen(['node','tests/space-host.mjs',str(address)],cwd=ROOT,
            text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
        ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,locale='zh-TW')
        try:
            assert host.stdout.readline().strip()=='ready'
            calls=[];errors=[];failure=['read'];positions=[]
            def forward(method,args):
                calls.append(args.get('op',method))
                if args.get('op')=='pose':
                    positions.append((args['pose']['x'],args['pose']['z']))
                if method in failure:raise ValueError('private server detail')
                host.stdin.write(json.dumps({'who':'owner','role':'edit','method':method,'args':args})+'\n')
                host.stdin.flush()
                return json.loads(host.stdout.readline())['value']
            page=ctx.new_page()
            page.on('pageerror',lambda err:errors.append(str(err)))
            page.on('request',lambda req:errors.append('network') if req.url.startswith('http') else None)
            page.add_init_script('window.fakeViewer=null')
            page.expose_function('callAction',forward)
            page.goto(address.as_uri(),wait_until='domcontentloaded');ready(page)
            press(page,'people')
            expect(page.locator('dialog')).to_contain_text('邀請協作者')
            expect(page.locator('dialog')).to_contain_text('Can use')
            assert page.locator('dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
            shot(page,'invite')
            press(page,'join')
            expect(page.locator('[role=alert]')).to_contain_text('無法讀取')
            assert calls==['read'] and 'private server detail' not in page.locator('dialog').inner_text()
            press(page,'close');press(page,'people')
            expect(page.locator('[role=alert]')).to_be_visible()
            failure.clear()
            press(page,'join')
            expect(page.locator('.hint')).to_contain_text('名單暫缺')
            expect(page.locator('.num')).to_have_count(0)
            press(page,'people')
            press(page,'refresh-room')
            expect(page.locator('dialog .status')).to_have_text('已更新共同進度。')
            shot(page,'no-roster')
            assert len(positions)==1,positions
            press(page,'close')
            press(page,'find/0')
            page.wait_for_function('window.VenturoRoom.room().mask===1',timeout=30000)
            person={'id':'owner','role':'edit','owner':True}
            page.evaluate('(me)=>window.viewerEvent({you:me,host:me,present:[me]})',person)
            expect(page.locator('.num')).to_have_text('1')
            page.evaluate('window.viewerEvent(null)')
            expect(page.locator('.hint')).to_contain_text('名單暫缺')
            press(page,'people');press(page,'alone')
            page.wait_for_timeout(200)
            # Joining places one avatar. Walking to the first letter moves it once.
            assert calls[-1]=='leave' and calls.count('collect')==1,calls
            assert len(positions)==2 and positions[0]!=positions[1],positions
            assert page.evaluate('window.VenturoRoom.room()')==dict(mode='solo',id='lodge',mask=0)
            # A delayed snapshot must never replace a newer event or reopen a closed room.
            page.evaluate("""()=>{window.changesOnly=true;window.readPresence=()=>new Promise(r=>window.finishRead=r)}""")
            press(page,'people');press(page,'join')
            expect(page.locator('.hint')).to_contain_text('名單暫缺')
            page.wait_for_function('typeof window.finishRead==="function"',timeout=3000)
            page.evaluate('(me)=>window.viewerEvent({you:me,host:me,present:[me]})',person)
            expect(page.locator('.num')).to_have_text('1')
            page.evaluate("""me=>window.finishRead({you:me,host:me,present:[me,{id:'old',role:'use'}]})""",person)
            page.wait_for_timeout(250)
            expect(page.locator('.num')).to_have_text('1')
            page.evaluate('()=>{window.finishRead=null}')
            press(page,'room/library')
            page.wait_for_function('typeof window.finishRead==="function"',timeout=3000)
            expect(page.locator('.hint')).to_contain_text('名單暫缺')
            press(page,'people');press(page,'alone')
            page.wait_for_timeout(300)
            before=len(calls)
            page.evaluate('me=>window.finishRead({you:me,host:me,present:[me]})',person)
            page.wait_for_timeout(250)
            assert len(calls)==before and page.evaluate('window.VenturoRoom.room().mode')=='solo'
            assert page.evaluate('window.viewerEvent===null')
            print('late snapshot after live notification and after departure ignored',flush=True)
            assert not errors,errors
            print('denied read, manual retry, absent roster, manual refresh, collection, restored roster, exit passed',flush=True)
        finally:
            ctx.close()
            host.stdin.close()
            assert host.wait(timeout=10)==0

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
        try:roster_optional(browser);test(browser);tabs(browser)
        finally:browser.close()
