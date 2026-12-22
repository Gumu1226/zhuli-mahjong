"""Local visual QA; run from the project root with Playwright's full browsers.

    python tests/studio_views.py --label baseline
    python tests/studio_views.py --quick --label jade-test --before baseline
    python tests/studio_views.py --label review --origin http://127.0.0.1:8792

Open screens/studio/<label>/index.html directly. The gallery uses relative images
in the two sibling folders. No room is opened, and no external service is used.
"""
import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import re
import subprocess

from playwright.sync_api import expect, sync_playwright

from layout_checks import overlaps
from webgl_rooms import check_gl

ROOT = Path(__file__).resolve().parents[1]
STUDIO = ROOT / 'screens/studio'
SIZES = {'phone': (852, 393), 'tablet': (1180, 820)}
THEMES = {'jade': '竹影茶庭', 'moon': '月下锦鲤', 'silk': '锦城灯火',
          'pals': '奶油野餐', 'coast': '晴空海岸'}
SCENES = {'play': '牌桌', 'hand': '手牌特写', 'menu': '牌桌设置', 'home': '好友大厅',
          'swap': '换三张', 'choose': '定缺', 'ask': '碰胡', 'end': '结算'}


def label(value):
    if not re.fullmatch(r'[\w-]{1,60}', value) or (STUDIO / value).resolve().parent != STUDIO.resolve():
        raise argparse.ArgumentTypeError('标签只能用文字、数字、下划线和短横线')
    return value


def loopback(value):
    # Avoid DNS, credentials, path ambiguity and network interfaces outside this host.
    match = re.fullmatch(r'http://(127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})/?', value)
    if not match or int(match[2]) > 65535:
        raise argparse.ArgumentTypeError('只接受本机回环 HTTP 地址及端口')
    host = '127.0.0.1' if match[1] == 'localhost' else match[1]
    return 'http://' + host + (':' + match[2] if match[2] != '80' else '')


@contextmanager
def local_server(origin):
    if origin:
        yield loopback(origin)
        return
    with subprocess.Popen(['node', 'tests/loopback.mjs'], cwd=ROOT, stdout=subprocess.PIPE) as proc:
        try:
            yield 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
        finally:
            if proc.poll() is None:
                proc.terminate()


def settle(page):
    page.evaluate("""async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map(img => img.decode()))
        await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
    }""")


def controls(page, scene):
    """Exercise synthetic screens and verify actual hit targets, including disabled tiles."""
    probes = {'home': '#create,#join,#code', 'menu': '#overlay [data-ui=close]',
              'end': '.rosterActions button'}
    selector = probes.get(scene, '.handKey,.controls button,.move button')
    issues = page.locator(selector).evaluate_all("""buttons => {
        if (!buttons.length) return ['no targets']
        return buttons.flatMap(el => {
            const r=el.getBoundingClientRect()
            const target=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2)
            if (r.width>0 && r.height>0 && r.left>=-1 && r.top>=-1 &&
                r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && el.contains(target)) return []
            return [el.id || el.dataset.ui || el.getAttribute('aria-label') || el.innerText]
        })
    }""")
    return ['遮挡或越界 ' + text for text in issues] + overlaps(page)


def series(browser, origin, dest, theme, size, quick, dpr, mode, quality):
    engine = browser.browser_type.name
    w, h = SIZES[size]
    prefix = f'{engine}-{size}-{theme}'
    context = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr,
                                  has_touch=True, reduced_motion='reduce', service_workers='block')
    rows, errors = [], []

    def guard(route):
        req = route.request
        if not req.url.startswith(origin + '/') or req.method != 'GET':
            errors.append('阻止非本地资源或写请求')
            route.abort()
            return
        # Redirects are handled before they could leave the local fixture.
        response = route.fetch(max_redirects=0)
        if not response.ok:
            errors.append(f'{response.status} {req.url}')
            route.abort()
            return
        route.fulfill(response=response)

    context.route('**/*', guard)
    context.route_web_socket('**/*', lambda socket: socket.close())
    context.add_init_script(f"""localStorage.setItem('bamboo-nick','阿竹')
        localStorage.setItem('zhuli-look','{theme}')""")
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(15000)

    def capture(scene, clip=None):
        filename = f'{prefix}-{scene}.png'
        issues = controls(page, scene) if scene != 'hand' else []
        start = len(errors)
        page.screenshot(path=dest / filename, clip=clip, animations='disabled')
        # Playwright WebKit injects a <style>body {}</style> layout probe for
        # every screenshot, even on a plain page. Keep the site's CSP intact:
        # discount at most one exact probe message during the capture only.
        warning = ("Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' "
                   "appears in neither the style-src directive nor the default-src directive "
                   "of the Content Security Policy.")
        if engine == 'webkit' and warning in errors[start:]:
            del errors[errors.index(warning, start)]
        issues.extend(errors)
        errors.clear()
        rows.append({'file': filename, 'engine': engine, 'size': size,
                     'theme': theme, 'scene': scene, 'issues': issues})
        if issues:
            print('FAIL', filename, issues)

    try:
        scenes = ['play', 'home', 'swap', 'choose', 'ask', 'end']
        if quick and (theme != 'jade' or size != 'phone'):
            scenes = ['play']
        for scene in scenes:
            path = '/' if scene == 'home' else f'/practice?table={theme}&scene={scene}'
            page.goto(origin + path + ('?' if scene == 'home' else '&') + f'view={mode}&quality={quality}')
            if scene == 'home':
                expect(page.locator('#create')).to_be_visible()
            elif scene == 'end':
                expect(page.locator('.scoreList .guest')).to_have_count(4)
            else:
                expect(page.locator('.handKey')).to_have_count(13 if scene == 'ask' else 14)
                if mode == '3d':
                    check_gl(page)
                    expect(page.locator('.table3d')).to_have_attribute('data-motion', 'idle', timeout=15000)
                else:
                    expect(page.locator('.table3d')).to_have_count(0)
            settle(page)
            capture(scene)
            if scene == 'play':
                # Fixed CSS coordinates preserve the same crop across layout changes.
                ch = round(w * .14)
                capture('hand', {'x': round(w * .24), 'y': h-ch, 'width': round(w * .49), 'height': ch})
                page.locator('[data-ui=menu]').tap()
                expect(page.locator('#overlay [data-ui=close]')).to_be_visible()
                settle(page)
                capture('menu')
        rows[-1]['issues'].extend(errors)
        print(prefix, len(rows), '张', sum(len(r['issues']) for r in rows), '处问题', flush=True)
        return rows
    finally:
        context.close()


GALLERY = """<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>竹里川麻 · 画面对照</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:2.5vw;max-width:1500px;background:#0b201e;color:#f8edd3;font:16px/1.55 system-ui,sans-serif}
header,nav,footer{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin:.75rem 0}
h1{font:600 clamp(22px,3vw,34px) serif;margin:0 auto 0 0;letter-spacing:.08em}
button,select{background:#183a35;color:inherit;border:1px solid #acc5b65c;border-radius:10px;font:inherit;padding:.35em .8em;cursor:pointer}
button:hover,button:focus-visible{background:#f4d399;color:#1c261f}button:disabled{opacity:.4}
select{max-width:100%}figure{position:relative;margin:0;overflow:hidden;border-radius:12px;background:#061412}
img{display:block;width:100%}#prior{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--x)) 0 0)}
figure:has(input:not([hidden])):after{content:"";position:absolute;left:var(--x);inset-block:0;width:2px;background:#ffe9b7;pointer-events:none;box-shadow:0 0 8px #031312}
input{position:absolute;inset:0;opacity:0;cursor:ew-resize;margin:0;width:100%;height:100%;touch-action:pan-y}
figure:focus-within{outline:2px solid #ffe9b7}#note{color:#afd4c4;margin-left:auto}#errors{color:#ffc491;overflow-wrap:anywhere}
[hidden]{display:none}
</style>
<header><h1>竹里川麻 · 画面对照</h1><span id="status"></span></header>
<nav><button id="prev">‹ 上一张</button><select id="pick" aria-label="场景"></select><button id="next">下一张 ›</button></nav>
<figure id="stage"><img id="current" alt="本次样张"><img id="prior" alt="基线样张">
<input id="slider" aria-label="旧版画面比例" type="range" min="0" max="100" value="50"></figure>
<footer><button id="left">基线</button><button id="middle">对照</button><button id="right">本次</button>
<span id="note"></span></footer><div id="errors"></div>
<script>
const data=__DATA__,el=id=>document.getElementById(id),pick=el('pick'),slider=el('slider')
data.rows.forEach((row,i)=>pick.add(new Option((row.issues.length?'⚠ ':'')+
 data.themes[row.theme]+' · '+data.scenes[row.scene]+' · '+data.sizes[row.size].join('×')+' · '+row.engine,i)))
function split(n){slider.value=n;el('stage').style.setProperty('--x',n+'%')}
function show(i){
 const row=data.rows[i];pick.selectedIndex=i
 el('current').src=row.file
 if(row.prior)el('prior').src=row.prior
 for(const id of ['prior','slider','left','middle','right'])el(id).hidden=!row.prior
 el('status').textContent=(i+1)+' / '+data.rows.length+' · '+data.mode.toUpperCase()+' · '+data.quality+' · '+data.dpr+'×'
 el('note').textContent=row.prior?'左侧 '+data.before+'　·　拖动分界或使用方向键　·　右侧 '+data.label:'样张 '+data.label
 el('errors').textContent=row.issues.join(' ／ ')
 el('prev').disabled=i===0;el('next').disabled=i===data.rows.length-1
 split(slider.value)
}
slider.oninput=()=>split(slider.value)
el('left').onclick=()=>split(100);el('middle').onclick=()=>split(50);el('right').onclick=()=>split(0)
el('prev').onclick=()=>show(pick.selectedIndex-1);el('next').onclick=()=>show(pick.selectedIndex+1)
pick.onchange=()=>show(pick.selectedIndex)
document.onkeydown=e=>{if(!['INPUT','SELECT'].includes(e.target.tagName)&&['ArrowLeft','ArrowRight'].includes(e.key)){
 if(e.key==='ArrowLeft')el('prev').click();else el('next').click()}}
show(0)
</script></html>"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', help='本机既有 HTTP 服务；省略时启动临时服务')
    parser.add_argument('--label', required=True, type=label)
    parser.add_argument('--before', type=label, default='baseline')
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'])
    parser.add_argument('--quick', action='store_true', help='只拍竹影手机全套与三主题、平板重点样张')
    parser.add_argument('--dpr', choices=[1, 2, 3], type=int, default=2)
    parser.add_argument('--mode', choices=['3d', '2d'], default='3d')
    parser.add_argument('--quality', choices=['auto', 'low', 'balanced', 'high', 'ultra'], default='auto')
    parser.add_argument('--device', choices=SIZES)
    parser.add_argument('--theme', choices=THEMES)
    args = parser.parse_args()
    if args.origin:
        try:
            loopback(args.origin)
        except argparse.ArgumentTypeError as err:
            parser.error(str(err))
    dest = STUDIO / args.label
    if dest.exists():
        parser.error('标签已存在，请为本次复测另取标签')
    dest.mkdir(parents=True)
    previous = STUDIO / args.before
    browser = args.browser or ('chromium' if args.quick else 'both')
    rows = []
    with local_server(args.origin) as origin, sync_playwright() as pw:
        for engine in (['chromium', 'webkit'] if browser == 'both' else [browser]):
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            instance = getattr(pw, engine).launch(**options)
            try:
                for size in ([args.device] if args.device else SIZES):
                    for theme in ([args.theme] if args.theme else THEMES):
                        if args.quick and size == 'tablet' and theme != 'jade' and not args.theme:
                            continue
                        rows.extend(series(instance, origin, dest, theme, size, args.quick,
                                           args.dpr, args.mode, args.quality))
            finally:
                instance.close()
    for row in rows:
        if previous != dest and (previous / row['file']).is_file():
            row['prior'] = f"../{args.before}/{row['file']}"
    data = dict(label=args.label, before=args.before, rows=rows, dpr=args.dpr, mode=args.mode,
                quality=args.quality, sizes=SIZES, themes=THEMES, scenes=SCENES)
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    (dest / 'report.json').write_text(payload, encoding='utf8')
    (dest / 'index.html').write_text(GALLERY.replace('__DATA__', payload.replace('<', r'\u003c')), encoding='utf8')
    print(dest / 'index.html')
    if any(row['issues'] for row in rows):
        raise SystemExit('存在界面问题，请查看样张及 report.json')


if __name__ == '__main__':
    main()
