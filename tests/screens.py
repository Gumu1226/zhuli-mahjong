"""Visual checks on a private loopback game with deterministic demo hands. No production data."""
import base64
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def capture(p, name):
    page_w=p.viewport_size['width']
    page_h=p.viewport_size['height']
    p.wait_for_function("""([w,h])=>{
        const floor=document.querySelector('.floor'),box=floor.getBoundingClientRect()
        const art=document.querySelector('.art'),desk=document.querySelector('#desk').getBoundingClientRect()
        return Math.abs(box.width-w)<1 && Math.abs(box.height-h)<1 &&
          (!document.querySelector('.handKey') || Math.abs(art.viewBox.baseVal.height*desk.width/1600-desk.height)<1)
    }""",arg=[page_w,page_h],timeout=4200)
    p.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    print("MEASURE",name,p.evaluate("""()=> {
      const box=s=>document.querySelector(s)?.getBoundingClientRect(),round=b=>b&&[b.x,b.y,b.width,b.height].map(n=>Math.round(n))
      return Object.fromEntries(['.floor','#desk','.turnIndicator','.riverCard','.handKey','[data-hand]','.move','.stat','.at2','.rack','.brand','#create','.bamboo'].map(s=>[s,round(box(s))]))
    }"""),flush=True)
    out=Path('screens')/(name+'.jpg')
    data=p.screenshot(path=str(out),type="jpeg",quality=88,animations="disabled")
    if os.getenv('BROWSER')=='webkit':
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
    page.get_by_role('button',name='试一局',exact=True).tap()
    expect(page.locator('.scenes')).to_be_visible()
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
        bar.evaluate('(e)=>e.hidden=false')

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
            assert not errors,errors
            browser.close()
    finally:
        proc.terminate()
