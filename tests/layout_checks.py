"""Shared browser assertions for generated, public-only test layouts."""

from playwright.sync_api import expect


def choose_theme(page, target=None, entry='.menuBox [data-ui=theme]'):
    """Choose a table or use Back, then check the originating screen."""
    button = page.locator(entry)
    expect(button).to_be_visible()
    table = page.locator('#jade')
    current = table.get_attribute('data-skin')
    button.tap()
    panel = page.locator('.themePicker')
    expect(panel).to_be_visible()
    options = panel.locator('[data-ui^="look-"]')
    expect(options).to_have_count(5)
    assert sorted(options.evaluate_all('els => els.map(e => e.dataset.ui)')) == [
        'look-coast', 'look-jade', 'look-moon', 'look-pals', 'look-silk']
    expect(panel.locator('[data-ui^="look-"][aria-pressed=true]')).to_have_attribute('data-ui', 'look-' + current)
    action = 'close' if target is None else 'look-' + target
    panel.locator(f'[data-ui="{action}"]').tap()
    expect(panel).to_be_hidden()
    expect(button).to_be_visible()
    expect(table).to_have_attribute('data-skin', current if target is None else target)


def overlaps(p):
    return p.evaluate("""()=>{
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
      collisions('.rack .standing','[data-seat],.move,.stat,.tips,.exposed',3)
      collisions('.riverCard','.exposed,.sceneSwitch',2)
      collisions('.fieldLayer .exposed','.controls,[data-seat],.move,.stat,.tips,.sceneSwitch',3)
      collisions('.foyer','.brand :is(h1,input,button),.soundspot',1)
      collisions('.salon .soundspot','.brand h1,.brand input,.brand button,.bamboo',1)
      collisions('.sceneSwitch','[data-seat],.move,.stat,.tips',2)
      collisions('.venue','.bamboo,.soundspot',1)
      collisions('.farHand','[data-seat],.riverCard',2)
      collisions('.handKey','.handKey')
      collisions('.exposed','.handKey',2)
      collisions('.menuCap h3','.menuCap button')
      collisions('[data-push]','.dragHint',1)
      const summary=document.querySelector('.bamboo')
      if(summary&&summary.scrollHeight>summary.clientHeight+2)problems.push('summary scroll '+summary.scrollHeight+' in '+summary.clientHeight)
      if(document.querySelector('.art #z0 text,.art #z1 text,.art #z2 text,.art #z8 text'))problems.push('system font in tile')
      if(document.querySelector('#overlay').hidden){
        for(const e of rows('.handKey')){
          const tile=document.querySelector('[data-hand="'+e.dataset.pick+'"]')
          const box=rect(e),face=rect(tile)
          const x=box.x+box.width/2,y=box.y+box.height/2
          if(document.elementFromPoint(x,y)!==e)problems.push('hit '+size(box)+' vs '+size(face))
          if(tile.hasAttribute('data-push')){
            // During pointer capture the tile follows the finger, while the
            // button remains over the original slot for a slide-back cancel.
            if(!document.querySelector('#jade[data-dragging]')||Math.abs(face.x+face.width/2-x)>box.width*.35||
               face.top<0||face.bottom>innerHeight||tile.dataset.push==='release'&&face.top>box.y-box.height*.25)
              problems.push('drag '+size(box)+' vs '+size(face))
          }else if(Math.abs(face.x+face.width/2-x)>2||y<face.top||y>face.bottom)
             problems.push('face '+size(box)+' vs '+size(face))
        }
        for(const e of rows('.controls button,.move button,.stat,.tips,.handKey,.boardFaces i,.brand :is(button,input),.bamboo :is(button,h2),.soundspot button,.foyer button,.venue')){
         const b=rect(e)
         if(b.top< -1||b.left< -1||b.bottom>innerHeight+1||b.right>innerWidth+1)
          problems.push('outside '+e.className+' '+size(b))
        }
      }
      return problems.slice(0,18)
    }""")
