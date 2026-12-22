"""本机主题回归。运行 python -B tests/daylight.py [--browser chromium]，截图保存到 screens/studio/daylight/。"""
import argparse
from hashlib import sha256
from base64 import b64decode
from urllib.parse import unquote

from playwright.sync_api import expect, sync_playwright

from layout_checks import choose_theme
from salon import check_targets, frame
from studio_views import ROOT, STUDIO, controls, local_server, loopback, settle
from webgl_rooms import check_gl


ART = ROOT / 'assets/art'
LOOKS = dict(pals='奶油野餐', coast='晴空海岸')
SIZES = [(568, 320, 0, 0), (812, 258, 44, 21), (1180, 820, 0, 20)]
ENTRY = '.foyer button[data-ui=theme]'

# 记录每个画布上最近一次实际上传的桌布，避免只验证 data-skin 就漏掉旧纹理。
UPLOAD = """
(() => {
    const gl = WebGL2RenderingContext.prototype, upload = gl.texImage2D
    window.cloths = new WeakMap()
    gl.texImage2D = function(...args) {
        const result = upload.apply(this, args)
        const image = args[5]
        if (image instanceof HTMLImageElement && this.canvas.classList.contains('table3d'))
            cloths.set(this.canvas, image.src)
        return result
    }
})()
"""


def capture(page, scene):
    name = f'{page.context.browser.browser_type.name}-{page.viewport_size["width"]}-{scene}.png'
    page.screenshot(path=STUDIO / 'daylight' / name, animations='disabled')


def webp(origin, name):
    digest = sha256((ART / (name + '.webp')).read_bytes()).hexdigest()[:24]
    return f'{origin}/art/{digest}.webp'


def background(target):
    return target.evaluate("""async el => {
        const style = getComputedStyle(el).backgroundImage
        const url = style.match(/^url\\(["']?(.*?)["']?\\)/)?.[1]
        if (!url) throw Error('缺少背景图 ' + el.className)
        const img = new Image()
        img.src = url
        await img.decode()
        return img.src
    }""")


def verify_minis(picker):
    for skin in ('jade','moon','silk','pals','coast'):
        url = background(picker.locator(f'[data-ui=look-{skin}] .sceneWindow'))
        assert url.startswith('data:image/webp;base64,')
        assert b64decode(url.split(',')[1]) == (ART / (skin + '-mini.webp')).read_bytes()


def offline_sheet(context, origin):
    # No sheet response. All previews and the choice still work.
    page = context.new_page()
    page.route(webp(origin,'theme-shelf'),lambda r:r.abort())
    page.set_viewport_size(dict(width=852,height=393))
    page.goto(origin)
    page.locator(ENTRY).tap()
    picker = page.locator('.themePicker')
    verify_minis(picker)
    capture(page,'placeholder')
    picker.locator('[data-ui=look-pals]').tap()
    expect(page.locator('#jade')).to_have_attribute('data-skin', 'pals')
    assert background(page.locator('.floor')) == webp(origin, 'pals-lobby')
    page.close()


def lobby(page, origin, size):
    page.goto(origin)
    frame(page, size)
    check_targets(page)
    entry = page.locator(ENTRY)
    expect(page.locator('.foyer button,.salon [data-ui=theme],.salon [data-ui^=look-]')).to_have_count(1)
    expect(entry).to_have_text('')
    expect(entry.locator('svg')).to_be_visible()
    w, h, side, bottom = size
    box = entry.bounding_box()
    assert box['width'] >= 44 and box['height'] >= 44, box
    assert side <= box['x'] and box['x'] + box['width'] < w / 4, box
    assert h / 2 < box['y'] and box['y'] + box['height'] <= h - bottom, box
    code = page.locator('#code')
    code.fill('72834916')
    current = page.locator('#jade').get_attribute('data-skin')
    saved = page.evaluate("localStorage.getItem('zhuli-look')")
    requested = set()
    def record(req):
        if req.url.startswith(origin + '/art/'):
            requested.add(req.url)
    page.on('request', record)
    entry.focus()
    page.keyboard.press('Enter')
    selected = page.locator('.themeShelf [aria-pressed=true]')
    expect(selected).to_be_focused()
    page.keyboard.press('ArrowLeft')
    expect(selected).not_to_be_focused()
    page.keyboard.press('ArrowRight')
    expect(selected).to_be_focused()
    page.keyboard.press('Escape')
    expect(entry).to_be_focused()
    assert page.evaluate("localStorage.getItem('zhuli-look')") == saved
    entry.tap()
    picker = page.get_by_role('dialog', name='选择主题')
    expect(picker).to_be_visible()
    check_targets(page, modal=True)
    expect(picker.locator('[aria-pressed=true]')).to_have_attribute('data-ui', 'look-' + current)
    expect(picker.locator('[aria-pressed=false]')).to_have_count(4)
    assert picker.evaluate("""(el, [side,bottom]) => {
        const b = el.getBoundingClientRect()
        return b.left >= side-1 && b.right <= innerWidth-side+1 && b.top >= -1 &&
            b.bottom <= innerHeight-bottom+1 && [el,...el.querySelectorAll('button')].every(e =>
                e.scrollWidth <= e.clientWidth+1 && e.scrollHeight <= e.clientHeight+1)
    }""", [side, bottom]), size
    for skin, title in LOOKS.items():
        card = picker.locator(f'[data-ui=look-{skin}]')
        expect(card.locator('b')).to_have_text(title)
    verify_minis(picker)
    strip = webp(origin, 'theme-shelf')
    values = picker.locator('.sceneWindow').evaluate_all("""async els=>Promise.all(els.map(async el=>{
      const s = getComputedStyle(el, '::before'), img = new Image()
      img.src = s.backgroundImage.split('"')[1]
      await img.decode()
      return [img.src,s.backgroundPositionX,img.naturalWidth,img.naturalHeight]
    }))""")
    assert values == [[strip, str(i*25)+'%', 1440, 324] for i in range(5)], values
    assert requested <= {strip}, requested
    page.remove_listener('request',record)
    capture(page, 'picker')
    picker.get_by_role('button', name='返回').tap()
    expect(picker).to_be_hidden()
    expect(page.locator('#jade')).to_have_attribute('data-skin', current)
    assert page.evaluate("localStorage.getItem('zhuli-look')") == saved
    expect(code).to_have_value('72834916')
    for skin, title in LOOKS.items():
        code.fill('72834916')
        choose_theme(page, skin, ENTRY)
        expect(code).to_have_value('72834916')
        expect(page.locator('#jade')).to_have_attribute('data-invited', '')
        assert page.evaluate("localStorage.getItem('zhuli-look')") == skin
        lobby_art = webp(origin, skin + '-lobby')
        assert background(page.locator('.floor')) == lobby_art, skin
        expect(entry).to_have_accessible_name('切换主题，当前' + title)
        page.reload()
        frame(page, size)
        expect(page.locator('#jade')).to_have_attribute('data-skin', skin)
        expect(entry).to_have_accessible_name('切换主题，当前' + title)
        check_targets(page)
        issues = controls(page, 'home')
        assert not issues, (size, skin, issues)
        assert background(page.locator('.floor')) == lobby_art, skin
        capture(page, skin + '-home')


def check_table(page, origin, mode, skin):
    canvas = page.locator('canvas.table3d')
    if mode == '3d':
        check_gl(page)
        page.wait_for_function("""() => {
            const c = document.querySelector('canvas.table3d')
            const css = getComputedStyle(document.querySelector('#jade')).getPropertyValue('--cloth')
            const url = css.trim().match(/^url\\(["']?(.*?)["']?\\)$/)?.[1]
            return c?.dataset.motion === 'idle' && url && cloths.get(c) === new URL(url, location.href).href
        }""")
        url = canvas.evaluate("c => cloths.get(c)")
    else:
        expect(canvas).to_have_count(0)
        expect(page.locator('.handLayer')).to_have_css('opacity', '1')
        url = background(page.locator('.floor'))
    settle(page)
    if skin in LOOKS:
        expect(page.locator('.nightLight,.gardenBreath,[data-tea],[data-ornament=koi],[data-ornament=lantern]')).to_have_count(0)
        svg = (ART / f'{skin}-cloth.svg').read_text(encoding='utf-8').strip()
        assert unquote(url.split(',', 1)[-1]).replace('\r\n', '\n') == svg, (skin, mode)
    else:
        assert url == webp(origin, skin + '-cloth'), (skin, mode)
        if mode == '3d' and page.viewport_size['width'] == 1180:
            expect(canvas).to_have_attribute('data-ornament', 'koi')


def swap(page, origin, size):
    page.goto(origin + '/practice?scene=swap&view=2d&table=moon&quality=high')
    frame(page, size)
    keys = page.locator('.handKey')
    expect(keys).to_have_count(14)
    for index in (0, 1, 2):
        keys.nth(index).tap()

    def snapshot():
        return keys.evaluate_all("""els => els.map(e => [
            e.dataset.pick, e.getAttribute('aria-label'), e.getAttribute('aria-pressed')])""")

    hand = snapshot()
    assert all(row[1] for row in hand), hand
    assert [row[0] for row in hand if row[2] == 'true'] == ['0', '1', '2'], hand
    menu = page.locator('.menuBox')
    captured = set()
    for mode, skin in [('2d', 'pals'), ('2d', 'coast'), ('3d', 'coast'), ('3d', 'moon'),
                       ('3d', 'pals'), ('3d', 'coast'), ('2d', 'coast'), ('2d', 'moon')]:
        page.locator('[data-ui=menu]').tap()
        if page.locator('#jade').get_attribute('data-skin') != skin:
            choose_theme(page, skin)
        toggle = menu.get_by_role('button', name='3D 牌桌', exact=True)
        enabled = 'true' if mode == '3d' else 'false'
        if toggle.get_attribute('aria-pressed') != enabled:
            toggle.tap()
        expect(toggle).to_have_attribute('aria-pressed', enabled)
        menu.locator('[data-ui=close]').tap()
        expect(page.locator('#jade')).to_have_attribute('data-skin', skin)
        check_table(page, origin, mode, skin)
        assert snapshot() == hand, (size, mode, skin)
        issues = controls(page, 'swap')
        assert not issues, (size, mode, skin, issues)
        if skin in LOOKS and (mode, skin) not in captured:
            capture(page, skin + '-' + mode)
            captured.add((mode, skin))
    page.get_by_role('button', name='确认换牌', exact=True).tap()
    expect(page.locator('[data-a="摇骰子"]')).to_be_visible()


def run(browser, origin):
    errors = []
    context = browser.new_context(is_mobile=True, has_touch=True, reduced_motion='reduce', service_workers='block')

    def guard(route):
        req = route.request
        if req.method == 'GET' and req.url.startswith(origin + '/'):
            response = route.fetch(max_redirects=0)
            if response.ok:
                route.fulfill(response=response)
                return
        errors.append((req.method, req.url))
        route.abort()

    context.route('**/*', guard)
    context.route_web_socket('**/*', lambda socket: socket.close())
    context.add_init_script(UPLOAD)
    try:
        page = context.new_page()
        page.set_default_timeout(15000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        for size in SIZES:
            lobby(page, origin, size)
            swap(page, origin, size)
            assert not errors, errors
            print('PASS', browser.browser_type.name, size, '大厅、选主题、持久化、换三张、普通与 3D 桌', flush=True)
        offline_sheet(context,origin)
        assert not errors,errors
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--origin')
    args = parser.parse_args()
    if args.origin:
        try:
            loopback(args.origin)
        except argparse.ArgumentTypeError as exc:
            parser.error(str(exc))
    with local_server(args.origin) as origin, sync_playwright() as pw:
        for engine in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                run(browser, origin)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
