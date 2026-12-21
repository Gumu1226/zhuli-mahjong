"""Verify the three selectable rooms against the actual entry and demo UI."""
import base64
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

photos=Path("screens/rooms")
photos.mkdir(parents=True,exist_ok=True)
from layout_checks import overlaps

issues=[]
errors=[]
themes=("jade","moon","silk")

def snap(p,name):
    p.evaluate("""()=>document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))""")
    p.wait_for_function("""()=>Array.from(document.images).every(i=>i.complete)""")
    p.evaluate("""async () => {
        const bg=getComputedStyle(document.querySelector('.floor')).backgroundImage
        const path=bg.match(/url\\("([^"]+)"\\)/)
        if(!path)throw new Error('No scenery '+bg)
        const img=new Image();img.src=path[1]
        await img.decode()
        if(img.naturalWidth<1500)throw new Error('Invalid room art')
    }""")
    problems=overlaps(p)
    if problems:
        print('OCCLUSION',name,problems,flush=True)
        issues.append((name,problems))
    data=p.screenshot(type='jpeg',quality=91,animations="disabled")
    (photos/(name+'.jpg')).write_bytes(data)
    print("ROOM",name,len(data),flush=True)
    if name in os.environ.get('REPORT_FRAMES','').split(' '):
        b=base64.b64encode(data).decode('ascii')
        for i in range(0,len(b),6500):
            print('PREVIEW/'+name+'/'+str(i)+'/'+b[i:i+6500],flush=True)

def scene(p,key):
    if not p.locator('.scenes').is_visible():
        p.get_by_role('button',name='展开底栏').tap()
        expect(p.locator('.scenes')).to_be_visible()
    p.locator('.scenes [data-ui="'+key+'"]').tap()
    if key not in ('wait','end','home'):
        p.get_by_role('button',name='收起底栏').tap()
        expect(p.locator('.scenes')).to_be_hidden()

def frame(p,w,h,l=0,r=0,b=0):
    p.set_viewport_size(dict(width=w,height=h))
    p.locator('#jade').evaluate("""(e,[l,r,b])=>{
       e.style.setProperty('--safe-l',l+'px')
       e.style.setProperty('--safe-r',r+'px')
       e.style.setProperty('--safe-b',b+'px')
    }""",[l,r,b])
    p.wait_for_function("""()=>Math.abs(document.querySelector('.floor').clientHeight-innerHeight)<1 &&
     Math.abs(document.querySelector('#desk').getBoundingClientRect().width-innerWidth)<1""")

def check_room(p,origin,skin):
    p.goto(origin)
    tab=p.locator('.foyer [data-ui="look-'+skin+'"]')
    p.locator('#name').fill('山岚')
    tab.tap()
    expect(tab).to_have_attribute('aria-pressed','true')
    expect(p.locator('#name')).to_have_value('山岚')
    p.reload()
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    frame(p,852,371)
    await_ready(p)
    snap(p,skin+'-home')
    p.locator('#name').fill('清风')
    p.locator('#create').tap()
    expect(p.locator('[data-ui=invite]')).to_be_visible()
    expect(p.locator('.guest .vacant')).to_have_count(3)
    snap(p,skin+'-friends')
    p.locator('[data-ui=leaveConfirm]').tap()
    p.locator('[data-ui=leave]').tap()
    await_ready(p)
    p.reload()
    await_ready(p)
    frame(p,844,283,59,59,19)
    snap(p,skin+'-tinyhome')
    p.get_by_role('button',name='试一局',exact=True).tap()
    expect(p.locator('.scenes')).to_be_visible()
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    scene(p,'play')
    expect(p.locator('.handKey')).to_have_count(14)
    frame(p,852,371)
    snap(p,skin+'-table')
    frame(p,844,283,59,59,19)
    snap(p,skin+'-short')
    for side in (3,1,2,0):
        p.locator('.riverCard[data-side="'+str(side)+'"]').first.tap()
        expect(p.locator('.oneSeat .publicRow')).to_have_count(1)
        expect(p.locator('.oneSeat .publicTiles svg')).to_have_count(7)
        if side==3:
            snap(p,skin+'-loupe')
            p.locator('.riverBox [data-ui=river]').tap()
            expect(p.locator('.publicRow')).to_have_count(4)
            p.locator('.publicRow [data-ui=river3]').tap()
            expect(p.locator('.oneSeat .publicRow')).to_contain_text('上家')
        p.locator('.riverBox [data-ui=close]').tap()
    frame(p,1180,820)
    snap(p,skin+'-tablet')
    frame(p,852,371)
    fixed=p.locator('.riverCard').first.element_handle()
    p.locator('[data-pick="8"]').tap()
    expect(p.locator('.discardTile.match[data-kind="9"]')).to_have_count(2)
    assert fixed.evaluate('e=>e.isConnected'), 'tap must keep the on-table pieces'
    p.locator('[data-pick="13"]').tap()
    expect(p.locator('.discardTile.match')).to_have_count(0)
    p.locator('[data-ui="menu"]').tap()
    expect(p.locator('.choices [aria-pressed="true"]')).to_have_attribute('data-ui','look-'+skin)
    snap(p,skin+'-menu')
    for target in (*themes,skin):
        p.locator('.choices [data-ui="look-'+target+'"]').tap()
        expect(p.locator('#jade')).to_have_attribute('data-skin',target)
        expect(p.locator('.handKey[aria-pressed="true"]')).to_have_count(1)
    p.locator('.menu [data-ui="close"]').tap()
    snap(p,skin+'-selection')
    p.locator('.readRiver').tap()
    expect(p.locator('.publicTiles svg')).to_have_count(28)
    snap(p,skin+'-river')
    p.locator('.menu [data-ui="close"]').tap()
    for key in ['wait','swap','choose','ask','watch','end']:
        scene(p,key)
        if key=='swap':
            for i in [11,12,13]:
                p.locator('[data-pick="'+str(i)+'"]').tap()
        snap(p,skin+'-'+key)
    p.goto(origin+'/practice?table='+skin+'&scene=play')
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    expect(p.locator('.scenes')).to_be_hidden()
    expect(p.locator('.handKey')).to_have_count(14)
    p.locator('[data-pick="8"]').tap()
    for label in ('展开底栏','收起底栏'):
        p.get_by_role('button',name=label).tap()
        expect(p.locator('.handKey[aria-pressed="true"]')).to_have_count(1)
    p.locator('[data-ui=undo]').tap()
    assert p.locator('.discardTile.match').count()==0
    p.emulate_media(reduced_motion='no-preference')
    metrics=p.evaluate("""async () => {
        const table=document.querySelector('.fieldLayer')
        const first=table.querySelector('.riverCard')
        const probe=document.querySelector('[data-pick="13"]')
        const times=[]
        for(let j=0;j<10;j++){
            const t=performance.now()
            probe.click()
            document.querySelector('[data-ui=undo]').click()
            times.push((performance.now()-t)/2)
            await new Promise(ready=>requestAnimationFrame(ready))
        }
        if(!first.isConnected||!probe.isConnected) throw Error('tap replaced a stable element')
        const chosen=document.querySelector('[data-pick="4"]')
        chosen.click()
        chosen.click()
        const animationCount=[...document.querySelectorAll('.handLayer .grip')].filter(g=>g.getAnimations().length>0).length
        const flights=document.querySelectorAll('.discardTile.toss0').length
        return [animationCount,flights,times.sort((a,b)=>a-b)[5]]
    }""")
    assert metrics[0]==13 and metrics[1]==1,metrics
    print('PASS motion, retained nodes, median click JS ms',skin,metrics,flush=True)
    print('PASS skin, preference, play, selection, river, room',skin,flush=True)

def await_ready(p):
    expect(p.locator('#create')).to_be_visible()
    expect(p.locator('.foyer button')).to_have_count(3)

with subprocess.Popen(['node','server.mjs'],env=dict(os.environ,PORT="17849"),stdout=subprocess.PIPE,text=True) as proc:
    try:
        origin=proc.stdout.readline().strip()
        assert origin.startswith("http://127.0.0.1:")
        with sync_playwright() as pw:
            browser=getattr(pw,os.getenv('BROWSER','webkit')).launch()
            for theme in themes:
                p=browser.new_page(viewport=dict(width=852,height=371),is_mobile=True,has_touch=True,reduced_motion='reduce')
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.set_default_timeout(6800)
                try:
                    check_room(p,origin,theme)
                except Exception:
                    print('ERRORS',errors,flush=True)
                    print('PAGE',p.locator('body').inner_text()[:320],flush=True)
                    raise
                finally:p.context.close()
            browser.close()
            assert not errors,errors
            assert not issues,issues
    finally:proc.terminate()
