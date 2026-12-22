"""Visual checks on a private loopback game with deterministic demo hands. No production data."""
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

from layout_checks import choose_theme, overlaps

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
      return Object.fromEntries(['.floor','#desk','.turnIndicator','.riverCard','.handKey','[data-hand]','.move','.stat:not(.dragHint)','.at2','.rack','.brand','#create','.bamboo'].map(s=>[s,round(box(s))]))
    }"""),flush=True)
    qa=overlaps(p)
    if qa:
        print("OCCLUSION",name,qa,flush=True)
        issues.append((name,qa))
    out=Path('screens')/(name+'.jpg')
    p.screenshot(path=str(out),type="jpeg",quality=90,animations="disabled")

def inspect(page, url):
    page.goto(url)
    expect(page.locator('#create')).to_be_visible()
    capture(page,'lobby')
    choose_theme(page, 'jade', '.foyer button[data-ui=theme]')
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
    page.goto(url+'/practice')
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
        if short=='end':
            page.set_viewport_size(dict(width=932,height=269))
            capture(page,'compactEnd932')
            page.set_viewport_size(dict(width=852,height=274))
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
            assert page.locator('.handKey').evaluate_all("""keys=>keys.every(key=>{
              const b=key.getBoundingClientRect()
              return b.left>=59 && b.right<=innerWidth-59 && b.bottom<=innerHeight-18 &&
                     getComputedStyle(key).touchAction==='none'
            })""")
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
            choose_theme(page, 'moon')
            page.locator('[data-ui="close"]').tap()
            capture(page,'night')
            page.locator('.controls [data-ui="menu"]').tap()
            choose_theme(page, 'jade')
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
        p.locator('.profileTag').tap()
        p.locator('#profileName').fill(names[0])
        p.locator('.profileBox [data-ui=saveProfile]').tap()
        badge=p.locator('.profileTag small')
        expect(badge).to_have_text(names[0])
        assert badge.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        p.locator('#create').tap()
        p.locator('[data-ui=confirmRoom]').tap()
        expect(p.locator('.handKey')).to_have_count(len(hand))
        p.locator('#jade').evaluate("""el=>{
            el.style.setProperty('--safe-l','56px')
            el.style.setProperty('--safe-r','56px')
            el.style.setProperty('--safe-b','18px')
        }""")
        capture(p,scene)
        if scene=='dense':
            # Two or three public sets next to a long river. Test both
            # the narrow Safari layout and a display with room for backs.
            for room in ('moon','jade','pals','coast','silk'):
                p.locator('[data-ui=menu]').tap()
                choose_theme(p, room)
                p.locator('.menu [data-ui=close]').tap()
                for w,h,pad,foot in ((852,274,56,18),(852,371,0,0),(844,390,59,19),(1180,820,0,0)):
                    p.set_viewport_size(dict(width=w,height=h))
                    p.locator('#jade').evaluate("""(e,[pad,b])=>{
                      for (const side of ['l','r'])e.style.setProperty('--safe-'+side,pad+'px')
                      e.style.setProperty('--safe-b',b+'px')
                    }""",[pad,foot])
                    capture(p,room+'-dense'+str(h))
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

def settlement(browser,url,errors):
    """Projected final standings, with long scrollable receipts and simulated safe areas."""
    p=browser.new_page(viewport=dict(width=852,height=274),has_touch=True,is_mobile=True,reduced_motion='reduce')
    p.on('pageerror',lambda e:errors.append(str(e)))
    names=['山野有雾十里听风归来','竹影照青山','竹里茶客','夏夜流萤']
    scores=[-33,99,-33,-33]
    players=[dict(name=name,avatar=i,online=True,points=scores[i],total=scores[i]*16,
                  n=13,river=[],meld=[],won='自摸 · 清一色龙七对 +99' if i==1 else '')
             for i,name in enumerate(names)]
    win=dict(kind='胡牌',winner=1,payers=[0,2,3],self=True,name='清一色龙七对',base=32,amount=33,fan=7,paidFan=5)
    # Extra rows exercise scrolling on the tablet too. This is not a scoring fixture.
    g=dict(code='65743912',version=132,me=0,round=16,profileVersion=0,players=players,
           phase='end',turn=0,hand=[],left=0,actions=[],log=[],ledger=[win]*12,
           history=[dict(round=r,scores=scores,ledger=[win]) for r in range(1,16)],
           rules=dict(rounds=16,cumulative=True),final=True)
    p.route(url+'/api',lambda route:route.fulfill(json=dict(g,token='f'*64)))
    p.goto(url)
    p.locator('#create').tap()
    p.locator('[data-ui=confirmRoom]').tap()
    expect(p.locator('.scoreList strong')).to_have_count(8)
    for w,h,pad,foot in ((667,260,0,0),(812,258,44,21),(932,269,59,21),(1180,820,0,20)):
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#jade').evaluate("""(e,[pad,b])=>{
          for (const side of ['l','r'])e.style.setProperty('--safe-'+side,pad+'px')
          e.style.setProperty('--safe-b',b+'px')
        }""",[pad,foot])
        capture(p,'scores'+str(w))
        assert p.locator('.venue,.rosterActions button').evaluate_all("""(buttons,[pad,foot])=>buttons.every(e=>{
          const b=e.getBoundingClientRect()
          return b.left>=pad && b.right<=innerWidth-pad && b.bottom<=innerHeight-foot+1 && b.height>=36
        })""",[pad,foot]),w
        assert p.locator('.scoreList strong').evaluate_all("""cells=>cells.every(e=>{
          const box=e.getBoundingClientRect(),row=e.parentElement.getBoundingClientRect()
          return box.top>=row.top && box.bottom<=row.bottom && box.right<=row.right+1 && e.scrollWidth<=e.clientWidth+1
        })"""),w
        for panel in ('ledger','history'):
            p.locator('.rosterActions [data-ui='+panel+']').tap()
            box=p.locator('.'+panel+'Box')
            if panel=='history':
                box.locator('summary').first.tap()
                expect(box.locator('details[open] .bill')).to_have_count(1)
                assert box.locator('summary').first.bounding_box()['height']>=44
            capture(p,panel+str(w))
            assert box.evaluate("""(e,foot)=>{
              const read=e.querySelector('.read'),head=e.querySelector('.menuCap'),total=e.querySelector('.line')
              read.scrollTop=read.scrollHeight
              return read.scrollTop>0 && read.scrollWidth<=read.clientWidth+1 && e.scrollHeight<=e.clientHeight+1 &&
                     head.getBoundingClientRect().bottom<=read.getBoundingClientRect().top+1 &&
                     (!total || total.getBoundingClientRect().top>=read.getBoundingClientRect().bottom-1) &&
                     e.getBoundingClientRect().bottom<=innerHeight-foot+1
            }""",foot),(w,panel)
            box.locator('[data-ui=close]').tap()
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
            settlement(browser,url,errors)
            offline=Path('preview.html')
            if offline.is_file():
                sample=browser.new_page(viewport=dict(width=844,height=372),has_touch=True,is_mobile=True)
                sample.on('pageerror',lambda e:errors.append(str(e)))
                network=[]
                sample.on('request',lambda req:network.append(req.url) if req.url.startswith(('https:','http:')) else None)
                sample.context.set_offline(True)
                sample.goto(offline.resolve().as_uri())
                expect(sample.locator('#jade')).to_have_attribute('data-skin','moon')
                sample.get_by_role('button',name='直达牌桌',exact=True).tap()
                expect(sample.locator('.handKey')).to_have_count(14)
                for room in ('jade','silk','pals','coast','moon'):
                    sample.locator('.controls [data-ui="menu"]').tap()
                    choose_theme(sample, room)
                    sample.locator('.menu [data-ui="close"]').tap()
                    expect(sample.locator('#jade')).to_have_attribute('data-skin',room)
                    media = 'svg+xml,' if room in ('pals','coast') else 'webp;base64,'
                    assert sample.locator('.floor').evaluate("""async (e,media)=>{
                      const img=new Image()
                      img.src=getComputedStyle(e).backgroundImage.split('"')[1]
                      await img.decode()
                      return img.src.startsWith('data:image/'+media)&&img.naturalWidth>=1500
                    }""",media), room
                    sample.locator('.riverCard[data-side="3"]').first.tap()
                    expect(sample.locator('.oneSeat .publicTiles svg')).to_have_count(7)
                    sample.locator('.menu [data-ui="close"]').tap()
                sample.locator('[data-pick="8"]').tap()
                expect(sample.locator('.discardTile.match')).to_have_count(2)
                sample.locator('[data-pick="8"]').tap()
                expect(sample.locator('.handKey')).to_have_count(13)
                assert not network,network
                sample.context.close()
                print('PASS offline preview')
            assert not errors,errors
            assert not issues,issues
            browser.close()
    finally:
        proc.terminate()
