"""Verify the three selectable rooms against the actual entry and demo UI."""
import base64
import os
import re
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
    report(name,data)

def report(name,data):
    print("ROOM",name,len(data),flush=True)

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

def compare(browser,view):
    """Build a shareable contact sheet exclusively from local test fixtures."""
    heading='三款横屏牌桌' if view=='table' else '三款游戏大厅'
    rooms=[('jade','A','竹影茶庭','#8de2be','绿绒桌面，立体青玉牌背','竹林茶亭，清晨湖面'),
           ('moon','B','月下锦鲤','#a3dfff','四家正向横排，适合手机','月下泛舟，蓝白主色'),
           ('silk','C','锦城灯火','#f4c080','按各自座位朝向摆牌','锦城夜色，灯火沿江')]
    page=browser.new_page(viewport=dict(width=932,height=800),device_scale_factor=1)
    body=''
    for key,letter,title,color,desk,home in rooms:
        pic=base64.b64encode((photos/(key+'-'+view+'.jpg')).read_bytes()).decode('ascii')
        badge='<b>推荐</b>' if key=='moon' else ''
        caption=desk if view=='table' else home
        body+=f'<section style="--ink:{color}"><div><i>{letter}</i><strong>{title}</strong>{badge}<span>{caption}</span></div><img src="data:image/jpeg;base64,{pic}" width="852" height="371" alt="{title}"></section>'
    page.set_content("""<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>
       *{box-sizing:border-box}
       body{width:932px;margin:0;padding:32px 40px 44px;color:#eef6ff;background:#0a1320;font:25px/1.4 system-ui,sans-serif}
       header,div{display:flex;align-items:center}
       header{border-bottom:1px solid #ffffff26;justify-content:space-between;padding-bottom:21px;color:#c5d4e6;letter-spacing:2px}
       h1{font-size:36px;margin:0;letter-spacing:4px;font-family:'Noto Serif CJK SC',serif;color:#ffedc8}
       section div{height:82px;gap:14px}
       strong{font-size:30px;color:var(--ink);letter-spacing:2px}
       i,b{font-style:normal;border:1px solid var(--ink);color:var(--ink);border-radius:8px;padding:2px 10px;font-weight:600}
       b{background:var(--ink);color:#061a2c;font-size:21px;padding:2px 11px}
       span{margin-left:auto;color:#c4d3e1;font-size:24px;letter-spacing:.04em}
       img{display:block;box-shadow:0 0 0 1px #fff3}
       </style><header><h1>竹里川麻</h1>"""+heading+'</header>'+body+'</html>')
    page.evaluate('()=>Promise.all([...document.images].map(i=>i.decode()))')
    name='compare-'+view
    data=page.screenshot(path=str(photos/(name+'.jpg')),full_page=True,type='jpeg',quality=94)
    report(name,data)
    page.close()

def check_setup(p,skin):
    def seen():
        box=p.locator('.setupBox')
        expect(box).to_be_visible()
        errors=box.evaluate("""el=>{
          const inner=el.getBoundingClientRect()
          const problems=[]
          if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)problems.push(['scroll',el.scrollHeight,el.clientHeight,el.scrollWidth,el.clientWidth])
          for(const b of el.querySelectorAll('button')){
            const r=b.getBoundingClientRect()
            if(r.left<inner.left||r.right>inner.right+1||r.bottom>inner.bottom+1||r.height<28||b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2)problems.push([b.innerText,r.width,r.height,b.scrollHeight])
            if(!b.disabled&&!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))problems.push(b.innerText+' covered')
          }
          return problems
        }""")
        assert not errors,errors
    def choose(code):p.locator('[data-ui="cfg-'+code+'"]').tap()
    if skin=='jade':
        p.evaluate("localStorage.setItem('zhuli-room-rules',JSON.stringify({rounds:8}))")
    p.locator('#create').tap()
    seen()
    if skin=='jade':
        expect(p.locator('[data-ui=cfg-rounds-2]')).to_have_attribute('aria-pressed','true')
    expect(p.locator('[data-ui=cfg-basePoints-0]')).to_have_attribute('aria-pressed','true')
    if skin=='moon':snap(p,'setup')
    for index,n in enumerate((1,5,10)):
        choose('basePoints-'+str(index))
        expect(p.locator('.setupTop [role=status]')).to_contain_text(f'底分 {n} 分')
        expect(p.locator('[data-ui=cfg-self-0]')).to_contain_text(f'每家 +{n} 分')
    choose('rounds-0')
    expect(p.locator('[data-ui=cfg-cumulative-0]')).to_be_disabled()
    choose('rounds-3')
    choose('cap-2')
    choose('self-1')
    choose('page-1')
    seen()
    expect(p.locator('[data-ui=cfg-kong]')).to_contain_text('直杠 20，暗杠各 20，补杠各 10')
    choose('kong')
    expect(p.locator('[data-ui=cfg-transfer]')).to_be_disabled()
    expect(p.locator('[data-ui=cfg-refund]')).to_have_attribute('aria-pressed','false')
    if skin=='moon':snap(p,'extras')
    choose('page-2')
    seen()
    choose('sea')
    if skin=='moon':snap(p,'fans')
    if skin=='moon':
        for w,h,l,b in [(844,283,59,19),(932,269,59,21),(568,235,0,0),(568,320,0,0),(667,260,0,0),(1180,820,0,20)]:
            frame(p,w,h,l,l,b)
            for tab in (0,1,2):
                choose('page-'+str(tab))
                seen()
                if (w,tab)==(844,0):snap(p,'tinyRules')
        frame(p,852,371)
    choose('default')
    expect(p.locator('[data-ui=cfg-rounds-1]')).to_have_attribute('aria-pressed','true')
    expect(p.locator('[data-ui=cfg-basePoints-0]')).to_have_attribute('aria-pressed','true')
    p.locator('.setupBox [data-ui=close]').tap()
    expect(p.locator('[data-ui=confirmRoom]')).to_have_count(0)
    print('PASS rules editor layout, base points, dependencies, cancel and reset',skin,flush=True)

def check_materials(p,skin):
    # Decode all three active maps. The suit art must remain vector paths,
    # including when a skin is changed or the layout has just been rebuilt.
    specs=p.evaluate("""async () => {
        const ids=['resinMap','resinBackMap','penumbraMap']
        return Promise.all(ids.map(async id=>{
            const bitmap=document.querySelector('.art pattern#'+id+' image')
            const im=new Image()
            im.src=bitmap.href.baseVal
            await im.decode()
            const surface=document.createElement('canvas')
            surface.width=im.width;surface.height=im.height
            const ctx=surface.getContext('2d')
            ctx.drawImage(im,0,0)
            const pixel=(x,y)=>[...ctx.getImageData(x*im.width,y*im.height,1,1).data]
            return {size:[im.width,im.height],corner:pixel(0,0),face:pixel(.5,.42),base:pixel(.5,.957)}
        }))
    }""")
    front,back,shadow=specs
    assert [m['size'] for m in specs]==[[320,440],[160,220],[224,300]]
    assert all(m['corner'][3]<8 for m in specs),specs
    assert min(front['face'][:3])>200 and shadow['face'][3]>185,specs
    # Read the coloured layer on the shell, and its matching reverse.
    for color in [front['base'],back['face']]:
        assert max(range(3),key=color.__getitem__)=={'jade':1,'moon':2,'silk':0}[skin],(skin,color)
    expect(p.locator('.art [id^="suit"]')).to_have_count(27)
    expect(p.locator('.handLayer [data-cast]')).to_have_count(14)

def check_lobby_links(p):
    expect(p.locator('[data-ui=practice], a[href^="/practice"]')).to_have_count(0)
    expect(p.get_by_text('试一局',exact=True)).to_have_count(0)
    row=p.locator('.quickLinks')
    expect(row.locator('button')).to_have_text(['玩法','战绩'])
    rules=row.get_by_role('button',name='玩法',exact=True)
    archive=row.get_by_role('button',name='战绩',exact=True)
    for button in (rules,archive):
        expect(button).to_be_visible()
    a,b,box=rules.bounding_box(),archive.bounding_box(),row.bounding_box()
    assert all(abs(a[k]-b[k])<1 for k in ('width','height','y')),(a,b)
    left=a['x']-box['x']
    right=box['x']+box['width']-b['x']-b['width']
    assert abs(left-right)<1,(left,right)
    for button,selector in ((rules,'.rulesBox'),(archive,'.archiveBox')):
        button.tap()
        panel=p.locator(selector)
        expect(panel).to_be_visible()
        panel.locator('[data-ui=close]').tap()
        expect(panel).to_be_hidden()

def check_room(p,origin,skin):
    assets=[]
    def observe(req):
        if req.url.startswith(origin+'/art/'):
            assets.append(req.url)
    p.on('request',observe)
    p.goto(origin)
    await_ready(p)
    # A fresh profile should load the chosen lobby and the portrait atlas.
    # Additional cloth and lobby choices are fetched only when shown.
    expect(p.locator('#jade')).to_have_attribute('data-skin','moon')
    p.wait_for_function("""()=>document.readyState==='complete' &&
          getComputedStyle(document.querySelector('.portrait')).backgroundImage.includes('/art/')""")
    p.evaluate("""async ()=>Promise.all(['.portrait','.floor'].map(async sel=>{
        const el=document.querySelector(sel),img=new Image()
        img.src=getComputedStyle(el).backgroundImage.split('"')[1]
        await img.decode()
        return img.naturalWidth
    }))""")
    assert len(set(assets))==2,assets
    p.remove_listener('request',observe)
    print('PASS cold lobby loads exactly two distinct images',flush=True)
    tab=p.locator('.foyer [data-ui="look-'+skin+'"]')
    expect(p.locator('#name')).to_have_count(0)
    expect(p.locator('.brand input')).to_have_count(1)
    expect(p.locator('#code')).to_be_visible()
    nickname=p.locator('.profileTag small').inner_text()
    assert re.fullmatch('竹友[0-9]{2}',nickname)
    tab.tap()
    expect(tab).to_have_attribute('aria-pressed','true')
    expect(p.locator('.profileTag small')).to_have_text(nickname)
    p.reload()
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    frame(p,852,371)
    await_ready(p)
    snap(p,skin+'-home')
    check_lobby_links(p)
    check_setup(p,skin)
    expect(p.locator('.profileTag small')).to_have_text(nickname)
    if skin=='moon':
        p.locator('.profileTag').tap()
        expect(p.locator('#profileName')).to_have_value(nickname)
        # Both sheets must decode, with one distinct crop per choice.
        assert p.locator('#avatarOptions .portrait').evaluate_all("""async faces=>{
          const cells=new Set(),images=new Set()
          for(const el of faces){
            const {backgroundImage,backgroundPosition}=getComputedStyle(el)
            cells.add(backgroundImage+backgroundPosition)
            images.add(backgroundImage.split('"')[1])
          }
          for(const src of images){const img=new Image();img.src=src;await img.decode()}
          return [images.size,cells.size]
        }""")==[2,12]
        for dims in [(932,269,59,59,21),(568,235),(852,371)]:
            frame(p,*dims)
            p.wait_for_function("""()=>{
              const d=document.querySelector('.profileBox')
              return d.scrollHeight<=d.clientHeight+1 && d.scrollWidth<=d.clientWidth+1 &&
                [...d.querySelectorAll('.avatarChoice,[data-ui=saveProfile]')].every(b=>{
                  const r=b.getBoundingClientRect()
                  return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                })
            }""",timeout=3000)
        p.locator('.avatarChoice').nth(2).tap()
        snap(p,'guest-profile')
        p.locator('#profileName').fill('未保存')
        p.locator('.profileBox [data-ui=close]').tap()
        expect(p.locator('.profileTag small')).to_have_text(nickname)
        expect(p.locator('.profileTag .p0')).to_be_visible()
    p.locator('#create').tap()
    if skin=='moon':p.locator('[data-ui=cfg-basePoints-1]').tap()
    p.locator('[data-ui=confirmRoom]').tap()
    expect(p.locator('[data-ui=invite]')).to_be_visible()
    expect(p.locator('.guest .vacant')).to_have_count(3)
    expect(p.locator('.guest').first).to_contain_text(nickname)
    snap(p,skin+'-friends')
    if skin=='moon':
        snap(p,'friends')
        p.locator('[data-ui=rules]').tap()
        expect(p.locator('.roomCard')).to_contain_text('4 局累计')
        expect(p.locator('.roomCard')).to_contain_text('底分 5 分')
        snap(p,'ruleSheet')
        p.locator('.rulesBox [data-ui=close]').tap()
    p.locator('.guest.empty').first.tap(position={'x':15,'y':16})
    expect(p.locator('[data-ui=copyCode]')).to_contain_text(p.url.split('#')[1])
    # Capture clipboard writes inside the isolated test page only.
    p.evaluate("""() => {Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async t=>{window.copiedText=t}}});return true}""")
    p.locator('.inviteBox [data-ui=copyCode]').tap()
    assert p.evaluate('window.copiedText')==p.url.split('#')[1]
    p.locator('.inviteBox [data-ui=copy]').tap()
    assert p.evaluate('window.copiedText')==p.url
    p.locator('.inviteBox [data-ui=close]').tap()
    p.locator('.venue').tap()
    expect(p.locator('#jade')).not_to_have_attribute('data-skin',skin)
    for _ in range(2):
        p.locator('.venue').tap()
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    p.locator('[data-ui=leaveConfirm]').tap()
    p.locator('[data-ui=leave]').tap()
    await_ready(p)
    p.reload()
    await_ready(p)
    expect(p.locator('.profileTag small')).to_have_text(nickname)
    if skin=='moon':
        p.locator('#create').tap()
        expect(p.locator('[data-ui=cfg-basePoints-1]')).to_have_attribute('aria-pressed','true')
        p.locator('.setupBox [data-ui=close]').tap()
    frame(p,844,283,59,59,19)
    snap(p,skin+'-tinyhome')
    check_lobby_links(p)
    p.goto(origin+'/practice')
    expect(p.locator('.scenes')).to_be_visible()
    expect(p.locator('#jade')).to_have_attribute('data-skin',skin)
    scene(p,'play')
    expect(p.locator('.handKey')).to_have_count(14)
    frame(p,852,371)
    def bright_tiles():
        return p.locator('.echo').evaluate_all("els=>els.filter(e=>getComputedStyle(e).opacity==='1').length")
    assert bright_tiles()==0
    snap(p,skin+'-table')
    check_materials(p,skin)
    if skin=='moon':
        expect(p.locator('.rack')).to_have_count(0)
    if skin!='silk':
        for side in (1,3):
            row=p.locator('.riverCard[data-side="'+str(side)+'"]')
            left=row.first.bounding_box()
            next_tile=row.nth(1).bounding_box()
            assert abs(left['y']-next_tile['y'])<1 and left['x']+left['width']<next_tile['x']+2
    if skin!='moon':
        for side in (1,3):
            tiles=p.locator('.side'+str(side)+' .standing')
            expect(tiles).to_have_count(13)
            a,b=tiles.first.bounding_box(),tiles.last.bounding_box()
            assert abs(b['x']-a['x'])>60 and b['y']-a['y']>83
            assert b['width']>a['width'] and b['height']>a['height']
    p.set_viewport_size(dict(width=393,height=852))
    expect(p.locator('.rotate')).to_be_visible()
    expect(p.locator('.floor')).to_be_hidden()
    for w,h,pad,foot in ((568,320,0,0),(667,265,0,0),(812,304,44,18),
                          (852,262,59,21),(852,265,59,19),(852,273,59,19),(844,311,59,19),
                          (932,326,55,21),(1024,700,0,20),
                          (1366,1024,0,18),(1440,900,0,0)):
        frame(p,w,h,pad,pad,foot)
        expect(p.locator('.rotate')).to_be_hidden()
        expect(p.locator('.handKey')).to_have_count(14)
        p.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
        problems=overlaps(p)
        safe=p.evaluate("""([side,foot])=>{
            const result=[]
            for(const e of document.querySelectorAll('.handKey,.controls button,.move button,.boardFaces i,.sceneSwitch')){
                const b=e.getBoundingClientRect()
                if(b.left<side-1||b.right>innerWidth-side+1||b.bottom>innerHeight-foot+1)
                  result.push('unsafe: '+e.className+' '+Math.round(b.left)+','+Math.round(b.top))
            }
            return result
        }""",[pad,foot])
        if safe or problems:
            name=skin+'-'+str(w)+'x'+str(h)
            print('OCCLUSION',name,problems+safe,flush=True)
            issues.append((name,problems+safe))
    print('PASS rotation, eleven landscape sizes, safe area',skin,flush=True)
    frame(p,844,283,59,59,19)
    snap(p,skin+'-short')
    if skin=='moon':
        assert p.locator('[data-side="3"].riverCard').first.bounding_box()['width']>=29
    for side in (3,1,2,0):
        p.locator('.riverCard[data-side="'+str(side)+'"]').first.tap()
        expect(p.locator('.oneSeat .publicRow')).to_have_count(1)
        expect(p.locator('.oneSeat .publicTiles svg')).to_have_count(7)
        if side==3:
            snap(p,skin+'-loupe')
            p.locator('.riverBox [data-ui=river]').tap()
            expect(p.locator('.publicRow')).to_have_count(4)
            p.locator('.publicRow').filter(has=p.locator('[data-ui=river3]')).tap()
            expect(p.locator('.oneSeat .publicRow')).to_contain_text('上家')
        p.locator('.riverBox [data-ui=close]').tap()
    frame(p,852,371,59,59,21)
    snap(p,skin+'-safe')
    if skin=='moon':
        assert p.locator('[data-side="3"].riverCard').first.bounding_box()['width']>=30
    frame(p,1180,820)
    snap(p,skin+'-tablet')
    frame(p,852,371)
    for size,suffix in [((844,283,59,59,19),'-short-stroke'),((852,371),'-stroke')]:
        frame(p,*size)
        p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
        key=p.locator('[data-pick="13"]')
        box=key.bounding_box()
        x,y=box['x']+.5*box['width'],box['y']+.5*box['height']
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x-4,y-70,steps=6)
        expect(p.locator('.dragHint')).to_contain_text('松手打出')
        assert p.locator('[data-cast="13"]').get_attribute('transform').startswith('translate(')
        assert p.locator('.dragHint').bounding_box()['x']<x/2
        snap(p,skin+suffix)
        p.mouse.move(x,y,steps=7)
        expect(p.locator('.dragHint')).to_contain_text('松手取消')
        p.mouse.up()
        expect(p.locator('#jade[data-drag-edge]')).to_have_count(0)
        expect(p.locator('.handKey')).to_have_count(14)
    fixed=p.locator('.riverCard').first.element_handle()
    untouched=p.locator('[data-hand="0"]').element_handle()
    assert not p.locator('[data-cast="13"]').get_attribute('transform')
    p.locator('[data-pick="8"]').tap()
    assert untouched.evaluate('e=>e.isConnected'), 'tap must retain untouched hand tiles'
    expect(p.locator('.discardTile.match[data-kind="9"]')).to_have_count(2)
    assert bright_tiles()==2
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
    check_materials(p,skin)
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
    assert bright_tiles()==0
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

def check_guests(browser,origin):
    """Force a collision in four isolated profiles, using the normal live entry."""
    names=['竹友98','竹友99','竹友00','竹友01']
    pages=[]
    def new_page():
        p=browser.new_page(viewport=dict(width=852,height=371),is_mobile=True,has_touch=True,reduced_motion='reduce')
        pages.append(p)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(6800)
        return p
    try:
        for i,nickname in enumerate(names):
            p=new_page()
            p.add_init_script("if(!localStorage.getItem('bamboo-guest'))localStorage.setItem('bamboo-guest','竹友98')")
            p.goto(origin if i in (0,2) else pages[0].url)
            await_ready(p)
            expect(p.locator('.profileTag small')).to_have_text('竹友98')
            expect(p.locator('.salon input')).to_have_count(1)
            if i:
                if i==2:p.locator('#code').fill(code)
                expect(p.locator('#code')).to_have_value(code)
                if i==3:
                    p.locator('.profileTag').tap()
                    expect(p.locator('#profileName')).to_have_value('竹友98')
                    p.locator('.avatarChoice').nth(2).tap()
                    p.locator('.profileBox [data-ui=saveProfile]').tap()
                    expect(p.locator('#code')).to_have_value(code)
                    expect(p.locator('.profileTag .p2')).to_be_visible()
            p.locator('#join' if i else '#create').tap()
            if not i:
                p.locator('[data-ui=cfg-basePoints-2]').tap()
                p.locator('[data-ui=confirmRoom]').tap()
            expect(p.locator('.guest').nth(i)).to_contain_text(nickname+'（我）')
            if not i:code=p.url.split('#')[1]
            assert p.evaluate("localStorage.getItem('bamboo-guest')")==nickname
            assert p.evaluate("localStorage.getItem('bamboo-nick')") is None
        for i,p in enumerate(pages):
            expect(p.locator('.guest:not(.empty)')).to_have_count(4)
            for j,nickname in enumerate(names):
                expect(p.locator('.guest').nth(j)).to_contain_text(nickname)
            p.locator('.rosterActions [data-ui=rules]').tap()
            card=p.locator('.roomCard')
            for phrase in ('底分 10 分','庄家摇骰','首胡坐庄','首批多响由点炮者坐庄','流局连庄'):
                expect(card).to_contain_text(phrase)
            p.locator('.rulesBox [data-ui=close]').tap()
        p=pages[3]
        seat=p.evaluate("localStorage.getItem('bamboo-'+location.hash.slice(1))")
        p.reload()
        expect(p.locator('.guest').nth(3)).to_contain_text('竹友01（我）')
        expect(p.locator('.guest').nth(3).locator('.p2')).to_be_visible()
        assert seat and seat==p.evaluate("localStorage.getItem('bamboo-'+location.hash.slice(1))")
        assert p.evaluate("localStorage.getItem('bamboo-nick')") is None
        # Use two of the same browsers at a second table, then restore their
        # original seats. The custom name below deliberately looks generated.
        p.goto(origin)
        p.locator('.profileTag').tap()
        p.locator('#profileName').fill('竹友98')
        p.locator('#profileName').press('Enter')
        expect(p.locator('.profileTag small')).to_have_text('竹友98')
        p.locator('#create').tap()
        p.locator('[data-ui=confirmRoom]').tap()
        expect(p.locator('.guest').first).to_contain_text('竹友98（我）')
        a=pages[0]
        a.goto(p.url.replace('/#','/?from=second#'))
        a.locator('#code').press('Enter')
        expect(a.locator('.guest').nth(1)).to_contain_text('竹友99（我）')
        for tab in (a,p):tab.goto(origin+'/?from=first#'+code)
        expect(a.locator('.guest').first).to_contain_text('竹友98（我）')
        expect(p.locator('.guest').nth(3)).to_contain_text('竹友01（我）')
        assert a.evaluate("localStorage.getItem('bamboo-nick')") is None
        assert p.evaluate("localStorage.getItem('bamboo-nick')")=='竹友98'
        print('PASS guest and custom names stay distinct across two rooms',flush=True)
        for p in pages:p.get_by_role('button',name='准备',exact=True).tap()
        for i,p in enumerate(pages):
            expect(p.locator('.handKey')).to_have_count(13+(i==0))
            p.locator('.controls [data-ui=menu]').tap()
            p.locator('.menuBox [data-ui=rules]').tap()
            expect(p.locator('.roomCard')).to_contain_text('底分 10 分')
        print('PASS all four seats see the same base points before and after the deal',flush=True)
        print('PASS four guest seats, collision, avatar, refresh and deal',flush=True)
    finally:
        for p in pages:p.context.close()

    pages.clear()
    try:
        for i in range(2):
            p=new_page()
            p.goto(origin)
            if i:p.locator('#code').fill(code)
            p.locator('.profileTag').tap()
            p.locator('#profileName').fill('晚风')
            p.locator('.profileBox [data-ui=saveProfile]').tap()
            expect(p.locator('.profileTag small')).to_have_text('晚风')
            if not i:
                p.reload()
                expect(p.locator('.profileTag small')).to_have_text('晚风')
                p.locator('#create').tap()
                p.locator('[data-ui=confirmRoom]').tap()
                expect(p.locator('.guest').first).to_contain_text('晚风')
                code=p.url.split('#')[1]
        expect(p.locator('#code')).to_have_value(code)
        p.locator('#join').tap()
        expect(p.locator('#profileHint')).to_contain_text('同桌')
        expect(p.locator('#profileName')).to_have_value('晚风')
        assert p.evaluate("localStorage.getItem('bamboo-nick')")=='晚风'
        expect(pages[0].locator('.guest:not(.empty)')).to_have_count(1)
        p.locator('#profileName').fill('清风')
        p.locator('.profileBox [data-ui=saveProfile]').tap()
        expect(p.locator('#code')).to_have_value(code)
        p.locator('#join').tap()
        expect(p.locator('.guest').nth(1)).to_contain_text('清风（我）')
        expect(pages[0].locator('.guest').nth(1)).to_contain_text('清风')
        print('PASS custom nickname saved, conflict prompts edit, room code retained',flush=True)
        p.goto(origin)
        p.locator('.profileTag').tap()
        p.locator('#profileName').fill('山野有雾十里听风归来')
        p.locator('.profileBox [data-ui=saveProfile]').tap()
        badge=p.locator('.profileTag small')
        expect(badge).to_have_text('山野有雾十里听风归来')
        for w,h,l,b in [(667,260,0,0),(844,283,59,19),(1180,820,0,20)]:
            frame(p,w,h,l,l,b)
            assert badge.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            assert not overlaps(p)
        print('PASS full ten-character nickname in phone and tablet lobbies',flush=True)
    finally:
        for p in pages:p.context.close()

def await_ready(p):
    expect(p.locator('#create')).to_be_visible()
    expect(p.locator('.foyer button')).to_have_count(3)

def high_density(browser,origin):
    retina=browser.new_page(viewport=dict(width=852,height=371),is_mobile=True,has_touch=True,device_scale_factor=3,reduced_motion='reduce')
    try:
        for skin in themes:
            retina.goto(origin+'/practice?table='+skin+'&scene=play')
            expect(retina.locator('#jade')).to_have_attribute('data-skin',skin)
            expect(retina.locator('.handKey')).to_have_count(14)
            snap(retina,skin+'-retina')
    finally:
        retina.context.close()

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
            check_guests(browser,origin)
            high_density(browser,origin)
            for view in ('home','table'):
                compare(browser,view)
            browser.close()
            assert not errors,errors
            assert not issues,issues
    finally:proc.terminate()
