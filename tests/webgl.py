"""Check physical animation poses, mobile controls and WebGL fallback locally."""
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import check_gl, loopback

photos = Path('screens/webgl')
photos.mkdir(parents=True, exist_ok=True)

# Observe the dynamic instance stream in the test browser. Tile 16 occurs
# exactly once in the practice deal. This verifies actual GPU input, including
# changes in depth and rotation, independently of CSS or animation labels.
inspect_poses = """
window.poses = []
window.draws = 0
const gl2 = WebGL2RenderingContext.prototype
const upload = gl2.bufferData
gl2.bufferData = function(target, data, mode, ...rest) {
    if(mode === this.DYNAMIC_DRAW && data.length && data[8] === 0) {
        window.draws++
        for (let i=0; i<data.length; i+=12) {
            if(data[i+7] === 16) window.poses.push(Array.from(data.slice(i,i+7)))
        }
    }
    return upload.call(this, target, data, mode, ...rest)
}
"""


def idle(page):
    expect(page.locator('canvas.table3d')).to_have_attribute('data-motion', 'idle', timeout=15000)


def wait_for_poses(page):
    for _ in range(50):
        if page.evaluate('window.poses.length') >= 2:
            return
        page.wait_for_timeout(50)
    raise AssertionError(page.evaluate('({frames:window.draws, poses:window.poses})'))


def frame(page, name):
    page.screenshot(path=photos / (name+'.png'))


def hit_areas(page):
    assert page.locator('.handKey').evaluate_all("""keys => keys.length > 0 && keys.every(k=>{
        const r=k.getBoundingClientRect()
        return r.x >= -1 && r.right <= innerWidth+1 && r.bottom <= innerHeight+1 &&
               document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === k
    })""")


def check_partial_display(browser,url):
    # Exercise the slow-compositor path independently of the test machine.
    # Only this correctness check delays RAF. The performance probe never does.
    p=browser.new_page(viewport={'width':740,'height':345},device_scale_factor=2,has_touch=True)
    p.add_init_script("""const originalRAF=window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame=callback=>setTimeout(()=>originalRAF(callback),42)""")
    # Hold the pixel grid fixed while comparing two frames. The automatic
    # controller is tested separately, including its deliberate size changes.
    p.goto(url+'&quality=high')
    check_gl(p)
    idle(p)
    if not p.locator('canvas.tableSurface').count():
        # A heavily loaded browser may have skipped nearly the whole first
        # animation while compiling shaders. Measure a warm replay as well.
        p.locator('[data-ui=replayDraw]').tap()
    expect(p.locator('canvas.tableSurface')).to_be_visible(timeout=10000)
    idle(p)
    p.wait_for_timeout(250)
    p.evaluate("""()=>{
        const layer=document.querySelector('.tableSurface')
        const ctx=layer.getContext('2d')
        window.pixels=()=>ctx.getImageData(0,0,layer.width,layer.height).data
        window.before=pixels()
        const canvas=document.querySelector('.table3d')
        const steam=document.querySelector('.gardenBreath')
        window.atmosphere=[]
        new MutationObserver(()=>{
            const nodes=steam.querySelectorAll('g,i')
            const states=Array.from(nodes,n=>getComputedStyle(n).animationPlayState)
            atmosphere.push([canvas.dataset.motion,...states])
        }).observe(canvas,{attributes:true,attributeFilter:['data-motion']})
    }""")
    p.locator('[data-ui=replayDraw]').tap()
    expect(p.locator('.table3d')).to_have_attribute('data-motion','draw')
    idle(p)
    states=p.evaluate('atmosphere')
    assert ['draw']+['paused']*6 in states and ['idle']+['running']*6 in states, states
    mismatches=p.evaluate("""()=>{
        const data=pixels()
        let wrong=0, ivory=0
        for(let j=0;j<data.length;j+=4){
            if(Math.abs(data[j]-before[j])>6 || Math.abs(data[j+1]-before[j+1])>6)wrong++
            if(data[j]>210&&data[j+1]>210)ivory++
        }
        return {wrong,ivory}
    }""")
    assert mismatches['wrong']<40 and mismatches['ivory']>5000, mismatches
    p.locator('.handKey').first.tap()
    p.locator('.handKey').first.tap()
    expect(p.locator('.handKey')).to_have_count(13)
    idle(p)
    p.set_viewport_size({'width':852,'height':393})
    expect(p.locator('.tableSurface')).to_have_attribute('width','1704')
    expect(p.locator('.tableSurface')).to_have_attribute('height','786')
    idle(p)
    hit_areas(p)
    lost=p.locator('canvas.table3d').evaluate("""el=>{
        const ext=el.getContext('webgl2').getExtension('WEBGL_lose_context')
        if(ext)ext.loseContext()
        return !!ext
    }""")
    if lost:
        expect(p.locator('.tableSurface')).to_have_count(0)
        expect(p.locator('.handLayer')).to_have_css('opacity','1')
    print('PASS 局部更新、重演前后像素核对、尺寸切换、回退',mismatches)
    p.close()


def view_switch(browser, origin):
    p=browser.new_page(viewport={'width':852,'height':393},has_touch=True)
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(origin+'/')
    toggle=p.get_by_role('button', name='3D 牌桌', exact=True)
    expect(toggle).to_have_attribute('aria-pressed','false')
    p.locator('#code').fill('12345678')
    toggle.tap()
    expect(p.locator('#code')).to_have_value('12345678')
    p.goto(origin+'/')
    expect(toggle).to_have_attribute('aria-pressed','true')
    p.goto(origin+'/practice?scene=play')
    check_gl(p)
    p.locator('.handKey').last.tap()
    for enabled in (False,True,False):
        p.locator('[data-ui=menu]').tap()
        toggle.tap()
        expect(toggle).to_have_attribute('aria-pressed',str(enabled).lower())
        p.locator('[data-ui=close]').tap()
        if enabled:
            check_gl(p)
            expect(p.locator('.handLayer')).to_have_css('opacity','0')
        else:
            expect(p.locator('canvas.table3d,canvas.tableSurface')).to_have_count(0)
            expect(p.locator('.handLayer')).to_have_css('opacity','1')
        expect(p.locator('.handKey').last).to_have_attribute('aria-pressed','true')
        hit_areas(p)
    p.reload()
    expect(p.locator('.handKey')).to_have_count(14)
    expect(p.locator('canvas.table3d')).to_have_count(0)
    p.goto(origin+'/?view=3d')
    expect(toggle).to_have_attribute('aria-pressed','true')
    p.goto(origin+'/')
    expect(toggle).to_have_attribute('aria-pressed','false')
    assert not errors,errors
    p.close()
    print('PASS 大厅切换、保留房号、偏好记忆、对局反复切换、保留选牌和直达链接')


def run(browser, origin, name):
    view_switch(browser,origin)
    page = browser.new_page(viewport={'width':852, 'height':393}, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(inspect_poses)
    url = origin+'/practice?view=3d&table=jade&scene=play'
    page.goto(url)
    check_gl(page)
    idle(page)
    hit_areas(page)
    frame(page, name+'-phone')
    expect(page.locator('.handLayer')).to_have_css('opacity', '0')
    page.evaluate('window.poses=[]')
    page.locator('[data-ui=replayDraw]').tap()
    wait_for_poses(page)
    idle(page)
    draw = page.evaluate('window.poses')
    assert min(p[4] for p in draw) < -1.4 and draw[-1][4] > -.6, draw
    assert max(p[2] for p in draw) > draw[-1][2]+20, draw
    assert abs(draw[-1][1]-draw[0][1]) > 80, draw
    print(name, '摸牌采样', len(draw), '帧')
    # A cancelled swipe must not become a discard.
    tile = page.locator('.handKey[data-pick="13"]')
    rect = tile.bounding_box()
    x,y = rect['x']+rect['width']/2,rect['y']+rect['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x,y-65,steps=4)
    expect(page.locator('.dragHint')).to_contain_text('松手打出')
    page.mouse.move(x,y-12,steps=3)
    page.mouse.up()
    expect(page.locator('.handKey')).to_have_count(14)
    tile.tap()
    expect(tile).to_have_attribute('aria-pressed','true')
    idle(page)
    frame(page, name+'-lift')
    page.evaluate('window.poses=[]')
    tile.tap()
    expect(page.locator('.handKey')).to_have_count(13)
    wait_for_poses(page)
    idle(page)
    cast = page.evaluate('window.poses')
    assert cast[0][1]-cast[-1][1] > 80 and max(p[2] for p in cast) > cast[-1][2]+35, cast
    expect(page.locator('.riverCard[data-side="0"]')).to_have_count(8)
    expect(page.locator('.handLayer use,.riverCard use')).to_have_count(0)
    for side in (3, 1, 2, 0):
        page.locator(f'.riverCard[data-side="{side}"]').first.tap()
        expect(page.locator('.oneSeat .publicRow')).to_have_count(1)
        page.locator('.riverBox [data-ui=close]').tap()
    print(name, '出牌采样', len(cast), '帧')
    page.locator('.replayDraw[data-ui="play"]').tap()
    expect(page.locator('.handKey')).to_have_count(14)
    idle(page)
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x,y-79,steps=5)
    page.mouse.up()
    expect(page.locator('.handKey')).to_have_count(13)
    idle(page)
    frame(page, name+'-discard')
    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width':1180,'height':820})
    for skin in ('jade','moon','pals','coast','silk'):
        page.goto(url.replace('jade',skin))
        check_gl(page)
        idle(page)
        hit_areas(page)
        expect(page.locator('[data-ui=replayDraw]')).to_be_hidden()
        page.wait_for_timeout(280)
        frame(page,name+'-'+skin+'-tablet')
        n = page.evaluate('window.draws')
        page.wait_for_timeout(240)
        assert page.evaluate('window.draws') == n, '空闲时仍在持续绘制'
    # Rebuild the UI on a viewport change without replacing the GL context.
    page.set_viewport_size({'width':740,'height':315})
    expect(page.locator('canvas.table3d')).to_have_attribute('width','740')
    check_gl(page)
    hit_areas(page)
    # Exercise context loss and the no-context startup path independently.
    lost = page.locator('canvas.table3d').evaluate("""c=>{
        const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context')
        if(ext)ext.loseContext()
        return !!ext
    }""")
    if lost:
        expect(page.locator('canvas.table3d')).to_have_count(0)
        expect(page.locator('.handLayer')).to_have_css('opacity','1')
        expect(page.locator('.handLayer use').first).to_be_attached()
        expect(page.locator('.riverCard use').first).to_be_attached()
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(type,...opts){
          return type==='webgl2'?null:get.call(this,type,...opts)
        }""")
    page.goto(url)
    expect(page.locator('canvas.table3d')).to_have_count(0)
    expect(page.locator('.handLayer')).to_have_css('opacity','1')
    page.locator('.handKey').last.tap()
    page.locator('.handKey').last.tap()
    expect(page.locator('.handKey')).to_have_count(13)
    assert not errors, errors
    page.set_viewport_size({'width':470,'height':750})
    expect(page.locator('.rotate')).to_be_visible()
    preview = browser.new_page(viewport={'width':470,'height':750}, has_touch=False)
    preview.goto(url)
    check_gl(preview)
    idle(preview)
    hit_areas(preview)
    frame(preview,name+'-narrow')
    preview.locator('.handKey').last.click()
    preview.locator('.handKey').last.click()
    expect(preview.locator('.handKey')).to_have_count(13)
    preview.set_viewport_size({'width':1024,'height':576})
    expect(preview.locator('canvas.table3d')).to_have_attribute('width','1024')
    hit_areas(preview)
    preview.close()
    check_partial_display(browser,url)
    print('PASS', name, '摸牌、点按出牌、上滑取消和提交、五套横屏主题、静帧、减弱动画、降级', '丢失测试', lost)
    page.close()


def main():
    with loopback() as origin, sync_playwright() as pw:
        for name in ('chromium','webkit'):
            options = {'channel': 'chromium'} if name=='chromium' else {}
            browser = getattr(pw,name).launch(**options)
            try:
                run(browser,origin,name)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
