"""Visual checks on a private loopback game with deterministic demo hands. No production data."""
import base64
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

issues=[]

def capture(p, name):
    page_w=p.viewport_size['width']
    page_h=p.viewport_size['height']
    p.wait_for_function("""([w,h])=>{
        const floor=document.querySelector('.floor'),box=floor.getBoundingClientRect()
        const art=document.querySelector('.art'),desk=document.querySelector('#desk').getBoundingClientRect()
        return Math.abs(box.width-w)<1 && Math.abs(box.height+(document.querySelector('.scenes')?.getBoundingClientRect().height||0)-h)<1 &&
          (!document.querySelector('.handKey') || Math.abs(art.viewBox.baseVal.height*desk.width/1600-desk.height)<1)
    }""",arg=[page_w,page_h],timeout=4200)
    p.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    print("MEASURE",name,p.evaluate("""()=> {
      const box=s=>document.querySelector(s)?.getBoundingClientRect(),round=b=>b&&[b.x,b.y,b.width,b.height].map(n=>Math.round(n))
      return Object.fromEntries(['.floor','#desk','.turnIndicator','.riverCard','.handKey','[data-hand]','.move','.stat','.at2','.rack','.brand','#create','.bamboo'].map(s=>[s,round(box(s))]))
    }"""),flush=True)
    qa=p.evaluate("""()=>{
      const rows=s=>Array.from(document.querySelectorAll(s))
      const rect=e=>e.getBoundingClientRect()
      const problems=[]
      const size=b=>[b.left,b.top,b.width,b.height].map(Math.round).join(',')
      const collisions=(a,b,n=1)=>{
         for(const e of rows(a))for(const f of rows(b)){
            const x=rect(e),y=rect(f)
            if(e!==f&&Math.min(x.right,y.right)-Math.max(x.left,y.left)>n&&
               Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>n)
               problems.push(a+' '+size(x)+' vs '+b+' '+size(y))
         }
      }
      collisions('.riverCard','[data-seat],.move,.controls,.tips,.stat,.rack',2)
      collisions('.riverCard','.turnIndicator',2)
      collisions('.move,.stat,.tips','.handKey',2)
      collisions('[data-seat]','[data-seat],.controls,.move,.stat,.tips',4)
      collisions('.controls','.rack',3)
      collisions('.handKey','.handKey')
      collisions('.exposed','.handKey',2)
      collisions('.menuCap h3','.menuCap button')
      const summary=document.querySelector('.bamboo')
      if(summary&&summary.scrollHeight>summary.clientHeight+2)problems.push('summary scroll '+summary.scrollHeight+' in '+summary.clientHeight)
      if(document.querySelector('.art #z0 text,.art #z1 text,.art #z2 text,.art #z8 text'))problems.push('system font in tile')
      if(document.querySelector('#overlay').hidden){
        for(const e of rows('.handKey')){
          const box=rect(e),face=rect(document.querySelector('[data-hand="'+e.dataset.pick+'"]'))
          const x=box.x+box.width/2,y=box.y+box.height/2
          if(Math.abs(face.x+face.width/2-x)>2||y<face.top||y>face.bottom||document.elementFromPoint(x,y)!==e)
           problems.push('hit '+size(box)+' vs '+size(face))
        }
        for(const e of rows('.controls button,.move button,.stat,.tips,.handKey,.boardFaces i,.brand :is(button,input),.bamboo :is(button,h2),.soundspot button')){
         const b=rect(e)
         if(b.top< -1||b.left< -1||b.bottom>innerHeight+1||b.right>innerWidth+1)
          problems.push('outside '+e.className+' '+size(b))
        }
      }
      return problems.slice(0,18)
    }""")
    if qa:
        print("OCCLUSION",name,qa,flush=True)
        issues.append((name,qa))
    out=Path('screens')/(name+'.jpg')
    data=p.screenshot(path=str(out),type="jpeg",quality=90,animations="disabled")
    if os.getenv('BROWSER')=='webkit' and name in ['lobby','invited','compactwait','compactend','compactchoose','readySwap','notch','table852x371','table1180x820','river','dense','wait']:
        # Small previews in collapsed CI groups for source reviews without ZIP extraction.
        print("::group::Screenshot "+name,flush=True)
        txt=base64.b64encode(data).decode()
        for i in range(0,len(txt),6500):
            print("PREVIEW/"+name+"/"+str(i)+"/"+txt[i:i+6500],flush=True)
        print("::endgroup::",flush=True)

def inspect(page, url):
    page.goto(url)
    expect(page.locator('#create')).to_be_visible()
    capture(page,'lobby')
    for w,h in [(844,390),(1180,820),(667,260),(852,274)]:
        page.set_viewport_size(dict(width=w,height=h))
        if w!=852:capture(page,'home'+str(w))
    page.locator('#code').evaluate("""e=>{
        const ev=new Event('paste',{cancelable:true})
        Object.defineProperty(ev,'clipboardData',{value:{getData:()=>location.origin+'/?from=share#86753091'}})
        e.dispatchEvent(ev)
    }""")
    expect(page.locator('#code')).to_have_value('86753091')
    expect(page.locator('#jade[data-invited]')).to_have_count(1)
    capture(page,'invited')
    page.locator('#code').fill('')
    page.locator('.profileTag').tap()
    capture(page,'profile')
    page.locator('.profileBox [data-ui=close]').tap()
    page.get_by_role('button',name='试一局',exact=True).tap()
    expect(page.locator('.scenes')).to_be_visible()
    capture(page,'demoHome')
    page.locator('#jade').evaluate("""el=>{
        el.style.setProperty('--safe-l','59px')
        el.style.setProperty('--safe-r','59px')
        el.style.setProperty('--safe-b','19px')
    }""")
    for short in ('wait','end','play','ask','choose','swap'):
        page.locator('.scenes [data-ui="'+short+'"]').tap()
        capture(page,'compact'+short)
    page.locator('#jade').evaluate("""el=>{
       for(const k of ['l','r','b'])el.style.removeProperty('--safe-'+k)
    }""")
    for scene in ['play','ask','swap','choose','watch','kong','end','wait']:
        page.locator('.scenes [data-ui="'+scene+'"]').tap()
        # Use the same viewport as the live table. The controls for jumping
        # to individual demo scenarios are separate from the table.
        bar=page.locator('.scenes')
        bar.evaluate('(e)=>e.hidden=true')
        page.wait_for_function('()=>document.fonts.status==="loaded"')
        if scene in ['play','ask','swap','end','wait','choose','watch','kong']:
            capture(page,scene)
        if scene=='play':
            for w,h in [(852,371),(1180,820),(667,268),(852,274)]:
                page.set_viewport_size(dict(width=w,height=h))
                page.wait_for_function('() => document.documentElement.clientWidth===innerWidth')
                capture(page,'table'+str(w)+'x'+str(h))
            page.locator('#jade').evaluate("""el=>{
             el.style.setProperty('--safe-l','59px')
             el.style.setProperty('--safe-r','59px')
             el.style.setProperty('--safe-b','19px')
            }""")
            page.set_viewport_size(dict(width=844,height=283))
            capture(page,'notch')
            page.locator('#jade').evaluate("""el=>{
             for(const k of ['l','r','b'])el.style.removeProperty('--safe-'+k)
            }""")
            page.set_viewport_size(dict(width=852,height=274))
            page.locator('.readRiver').tap()
            expect(page.locator('.riverView')).to_be_visible()
            expect(page.locator('.publicTiles svg')).to_have_count(28)
            capture(page,'river')
            if not page.locator('.riverView').evaluate('e=>e.scrollHeight<=e.clientHeight+1'):
                issues.append('short discard panel should fit seven tiles per player without scrolling')
            page.locator('[data-ui="close"]').tap()
            page.locator('.handKey').last.tap()
            expect(page.locator('.handKey[aria-pressed=true]')).to_have_count(1)
            capture(page,'picked')
            page.locator('button.tips').tap()
            expect(page.locator('.waitingBox .waitTile')).to_have_count(2)
            capture(page,'waitOptions')
            page.locator('.waitingBox [data-ui="close"]').tap()
            page.set_viewport_size(dict(width=932,height=269))
            capture(page,'pickedSmall')
            expect(page.locator('.handKey[aria-pressed=true]')).to_have_count(1)
            page.set_viewport_size(dict(width=852,height=274))
            page.locator('[data-ui="undo"]').tap()
            page.locator('.controls [data-ui="menu"]').tap()
            capture(page,'menu')
            page.locator('.menu [data-ui="tiles"]').tap()
            capture(page,'tiles')
            page.locator('.menu [data-ui="close"]').tap()
            page.locator('[data-ui="theme"]').tap()
            page.locator('[data-ui="close"]').tap()
            capture(page,'night')
            page.locator('.controls [data-ui="menu"]').tap()
            page.locator('[data-ui="theme"]').tap()
            page.locator('[data-ui="close"]').tap()
        if scene=='swap':
            for i in [11,12,13]:page.locator('[data-pick="'+str(i)+'"]').tap()
            expect(page.locator('.handKey[aria-pressed=true]')).to_have_count(3)
            page.set_viewport_size(dict(width=844,height=390))
            capture(page,'readySwap')
            expect(page.locator('.handKey[aria-pressed=true]')).to_have_count(3)
            page.set_viewport_size(dict(width=852,height=274))
        if scene=='ask':
            page.locator('[data-a="碰"]').tap()
            capture(page,'meld')
        bar.evaluate('(e)=>e.hidden=false')


def stress(browser,url,errors):
    """Layout-only projections, separate from four-player gameplay tests.

    Force rare UI combinations without introducing a test mode on the server.
    No game in these examples is played or used as a scoring fixture.
    """
    for scene in ('multiple','dense','replies'):
        p=browser.new_page(viewport=dict(width=852,height=274),has_touch=True,is_mobile=True,reduced_motion='reduce')
        p.on('pageerror',lambda e:errors.append(str(e)))
        names=['山野有雾十里听风归来','竹影照青山','竹里茶客','夏夜流萤']
        players=[dict(name=name,avatar=i,online=True,points=[18,-24,0,6][i],n=13,
                      river=[(i*9+k)%27 for k in range([13,16,11,17][i])],missing=i%3,meld=[])
                 for i,name in enumerate(names)]
        actions=['自摸','暗杠0','暗杠1','暗杠2','打2']
        hand=[0,1,2]*4+[9,9]
        if scene=='dense':
            for i,q in enumerate(players):
                q['meld']=[dict(kind='碰',t=i),dict(kind='暗杠'),dict(kind='杠',t=i+10)][:3-(i%2)]
                q['n']=13-3*len(q['meld'])
            hand=[0,1,2,9,9]
            actions=['打0','打1','打2','打9']
            players[3]['online']=False
        if scene=='replies':
            hand=[0,1,2]*3+[6,7,8,9]
            actions=['胡','杠','碰','过']
        players[0]['n']=len(hand)
        last=players[3]['river'][-1]
        g=dict(code='65743912',version=132,me=0,round=3,profileVersion=0,players=players,
               phase='ask' if scene=='replies' else 'play',turn=3 if scene=='replies' else 0,
               hand=hand,left=3,actions=actions,log=[names[3]+' 打出 示例牌'],last=dict(i=3,t=last),ledger=[])
        def projected(route):
            fresh=route.request.post_data_json['op']=='create'
            route.fulfill(json=dict(g,token='f'*64) if fresh else g)
        p.route(url+'/api',projected)
        p.goto(url)
        p.locator('#name').fill(names[0])
        p.locator('#create').tap()
        expect(p.locator('.handKey')).to_have_count(len(hand))
        p.locator('#jade').evaluate("""el=>{
            el.style.setProperty('--safe-l','56px')
            el.style.setProperty('--safe-r','56px')
            el.style.setProperty('--safe-b','18px')
        }""")
        capture(p,scene)
        if scene=='multiple':
            p.locator('[data-ui="chooseKong"]').tap()
            expect(p.locator('.chooseKongBox .waitTile')).to_have_count(3)
            capture(p,'kongOptions')
        if scene=='replies':
            p.locator('.controls [data-ui="book"]').tap()
            p.locator('.bookBox [data-ui="river"]').tap()
            expect(p.locator('.riverView')).to_be_visible()
            p.locator('.riverView').evaluate('e=>e.scrollTop=e.scrollHeight')
            assert p.locator('.riverView').evaluate('e=>e.scrollTop>0')
            p.locator('.riverBox [data-ui="close"]').tap()
            expect(p.locator('.bookBox')).to_be_visible()
        p.context.close()

Path('screens').mkdir(exist_ok=True)
with subprocess.Popen(['node','server.mjs'],env=dict(os.environ,PORT='17845'),stdout=subprocess.PIPE,text=True) as proc:
    try:
        url=proc.stdout.readline().strip()
        assert url.startswith('http://127.0.0.1:')
        with sync_playwright() as pw:
            browser=getattr(pw,os.getenv('BROWSER','chromium')).launch()
            page=browser.new_page(viewport=dict(width=852,height=274),has_touch=True,is_mobile=True,reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            inspect(page,url)
            stress(browser,url,errors)
            offline=Path('preview.html')
            if offline.is_file() and os.getenv('CI')=='true':
                sample=browser.new_page(viewport=dict(width=844,height=372),has_touch=True,is_mobile=True)
                sample.on('pageerror',lambda e:errors.append(str(e)))
                sample.goto(offline.resolve().as_uri())
                sample.get_by_role('button',name='直达牌桌',exact=True).tap()
                expect(sample.locator('.handKey')).to_have_count(14)
                sample.context.close()
                print('PASS offline preview')
            assert not errors,errors
            assert not issues,issues
            browser.close()
    finally:
        proc.terminate()
