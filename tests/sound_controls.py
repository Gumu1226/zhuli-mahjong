r"""Touch QA for the local practice table and standalone preview.

Run .venv\Scripts\python.exe -B tests/sound_controls.py
Use --no-voices only during development before the speech tracks are packed.
"""
import argparse
import hashlib
import json
import os
import time

from playwright.sync_api import expect, sync_playwright
from layout_checks import choose_theme

from studio_views import ROOT, local_server, loopback

QUERY = '?view=2d&scene=play&table=jade'
ACCENTS = ('sichuan', 'mandarin')

# Observe native decoding and scheduled starts. A parallel analyser reads the
# master without changing the path to the device. Only visibility is simulated.
PROBE = """
(() => {
    const p = window.audioQA = {starts:0, loops:0, calls:[], decoded:[], buzz:[]}
    if (typeof navigator.vibrate === 'function') {
        const vibrate = navigator.vibrate.bind(navigator)
        navigator.vibrate = ms => { p.buzz.push(ms); return vibrate(ms) }
    }
    const device = window.AudioContext || window.webkitAudioContext
    if (!device) return
    p.native = true
    const ctx = device.prototype
    const decode = ctx.decodeAudioData
    ctx.decodeAudioData = async function(...args) {
        const buffer = await decode.apply(this,args)
        p.decoded.push(buffer)
        return buffer
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function(dest,...rest) {
        if (dest === this.context.destination) {
            p.master = this
            p.meter = this.context.createAnalyser()
            connect.call(this,p.meter)
        }
        return connect.call(this,dest,...rest)
    }
    p.peak = () => {
        const data = new Float32Array(p.meter.fftSize)
        p.meter.getFloatTimeDomainData(data)
        return data.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
    }
    for (const proto of [AudioBufferSourceNode.prototype,OscillatorNode.prototype]) {
        const start = proto.start
        proto.start = function(...args) {
            const result = start.apply(this,args)
            p.starts++
            if (this.loop) p.loops++
            const index = p.decoded.indexOf(this.buffer)
            if (index >= 0) {
                const item = {index,clip:args.slice(1),ended:false}
                p.calls.push(item)
                this.addEventListener('ended',()=>item.ended=true)
            }
            return result
        }
    }
    p.hide = hidden => {
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
        document.dispatchEvent(new Event('visibilitychange'))
    }
})()
"""

# UI-only fallback for Windows WebKit builds without Web Audio. There is no
# fake analyser or PCM output. HTTP, touch events and rendering remain real.
MOCK = """
() => {
    const param = () => ({value:1,setValueAtTime(){},setTargetAtTime(){},
        linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}})
    const node = () => ({connect(){},disconnect(){},gain:param(),playbackRate:param(),
        frequency:param(),start(){audioQA.starts++},stop(){}})
    window.AudioContext = class {
        state='running'
        destination={}
        get currentTime(){return performance.now()/1000}
        createGain(){return node()}
        createBufferSource(){return node()}
        createOscillator(){return node()}
        createBuffer(n,size,rate){
            const channels=Array.from({length:n},()=>new Float32Array(size))
            return {duration:size/rate,getChannelData:i=>channels[i]}
        }
        async decodeAudioData(bytes){
            if(!bytes.byteLength) throw Error('empty mock input')
            audioQA.decoded.push(bytes.byteLength)
            return {}
        }
    }
}
"""


def ui(page, key):
    return page.locator(f'[data-ui="{key}"]')


def pressed(page, key, on):
    expect(ui(page, key)).to_have_attribute('aria-pressed', str(on).lower())


def panel(page):
    ui(page, 'menu').tap()
    page.locator('.menuBox [data-ui=audio]').tap()
    expect(page.locator('.audioBox')).to_be_visible()


def close_panel(page):
    page.locator('.audioBox [data-ui=close]').tap()
    page.locator('.menuBox [data-ui=close]').tap()


def wait(page, expression, arg=None):
    # wait_for_function uses page-side eval, blocked by the practice CSP.
    deadline = time.monotonic() + 10
    while not page.evaluate(expression, arg):
        if time.monotonic() > deadline:
            raise AssertionError((expression, arg, page.evaluate(
                '({starts:audioQA.starts,loops:audioQA.loops,calls:audioQA.calls})')))
        page.wait_for_timeout(40)


def quiet(page):
    # Allow the room's 210 ms fade and the analyser window to drain.
    wait(page, 'audioQA.peak() < 1e-6')
    before = page.evaluate('audioQA.starts')
    page.wait_for_timeout(350)
    assert page.evaluate('audioQA.peak() < 1e-6 && audioQA.starts === ' + str(before))


def haptics(page):
    supported = page.evaluate("typeof navigator.vibrate === 'function'")
    if supported:
        ui(page, 'haptic').tap()
        pressed(page, 'haptic', True)
        ui(page, 'haptic').tap()
        pressed(page, 'haptic', False)
        assert page.evaluate('audioQA.buzz') == [12]
    else:
        expect(ui(page, 'haptic')).to_be_disabled()
        expect(ui(page, 'haptic')).to_contain_text('不支持')
    return supported


def mock_panel(page, tracks, requests, offline):
    ui(page, 'sound').tap()
    expect(page.locator('.toast')).to_contain_text('当前浏览器未提供音频')
    pressed(page, 'sound', False)
    assert not requests
    page.evaluate(MOCK)
    for key in ('sound', 'music', 'ambient'):
        for on in (True, False):
            ui(page, key).tap()
            pressed(page, key, on)
    ui(page, 'softer').tap()
    expect(page.locator('.audioBox meter')).to_have_attribute('value', '60')
    if tracks is not None:
        for i, accent in enumerate(ACCENTS, 1):
            ui(page, 'voice-' + accent).tap()
            wait(page, 'n=>audioQA.decoded.length===n', arg=i)
            pressed(page, 'voice-' + accent, True)
        ui(page, 'sayTiles').tap()
        pressed(page, 'sayTiles', True)
        ui(page, 'voice-off').tap()
        pressed(page, 'voice-off', True)
        assert len(requests) == (0 if offline else 2)
    close_panel(page)
    discard(page)
    print('PASS 无 Web Audio 提示与模拟 AudioContext 界面交互。SKIP 原生播放、解码与波形', flush=True)


def mixer(page, supported):
    for key in ('sound', 'music', 'ambient'):
        before = page.evaluate('audioQA.starts')
        ui(page, key).tap()
        pressed(page, key, True)
        wait(page, "audioQA.master.context.state === 'running'")
        wait(page, 'n => audioQA.starts > n', arg=before)
        if key == 'sound':
            ui(page, key).tap()
            pressed(page, key, False)
            quiet(page)
        else:
            wait(page, 'audioQA.peak() > 1e-5')
    wait(page, 'audioQA.loops === 1')
    for key, value in [('softer', 60), ('louder', 65)]:
        ui(page, key).tap()
        expect(page.locator('.audioBox meter')).to_have_attribute('value', str(value))
        assert abs(page.evaluate('audioQA.master.gain.value') - .64 * value / 100) < 1e-6
    page.locator('.audioBox [data-ui=close]').tap()
    for loops, theme in enumerate(('moon', 'silk', 'jade'), 2):
        choose_theme(page, theme)
        wait(page, 'n=>audioQA.loops===n', arg=loops)
    page.evaluate('audioQA.hide(true)')
    wait(page, "audioQA.master.context.state === 'suspended'")
    before = page.evaluate('audioQA.starts')
    page.wait_for_timeout(400)
    assert page.evaluate('audioQA.starts') == before
    page.evaluate('audioQA.hide(false)')
    wait(page, "audioQA.master.context.state === 'running' && audioQA.loops === 5")
    page.locator('.menuBox [data-ui=audio]').tap()
    ui(page, 'music').tap()
    pressed(page, 'music', False)
    page.wait_for_timeout(800)
    wait(page, 'audioQA.peak() > 1e-6')
    ui(page, 'ambient').tap()
    pressed(page, 'ambient', False)
    quiet(page)
    print('PASS 牌桌音效、音乐、环境、换桌、音量、模拟隐藏恢复，振动 API', supported, flush=True)


def discard(page):
    tile = page.locator('.handKey[data-pick="13"]')
    expect(tile).to_have_attribute('aria-label', '8筒')
    tile.tap()
    expect(tile).to_have_attribute('aria-pressed', 'true')
    tile.tap()
    expect(page.locator('.handKey')).to_have_count(13)


def voices(page, tracks, requests, offline):
    calls = []

    def check(index, name):
        calls.append([index, tracks[ACCENTS[index]][name]])
        wait(page, 'n => audioQA.calls.length >= n', arg=len(calls))
        actual = page.evaluate('audioQA.calls.map(c=>[c.index,c.clip])')
        assert actual == calls, (name, actual, calls)
        wait(page, 'audioQA.calls.slice(0,-1).every(c=>c.ended)')

    paths = []
    for i, accent in enumerate(ACCENTS):
        data = (ROOT / 'assets/audio' / (accent + '.mp3')).read_bytes()
        paths.append('/voice/' + hashlib.sha256(data).hexdigest()[:24] + '.mp3')
        ui(page, 'voice-' + accent).tap()
        pressed(page, 'voice-' + accent, True)
        check(i, 'self')
        assert requests == ([] if offline else paths), requests
        # Each of the 27 tile names and 12 actions must contain actual PCM.
        clips = tracks[accent]
        assert len(clips) == 39 and all(f'tile{j}' in clips for j in range(27))
        silent = page.evaluate("""([i,clips]) => {
            const b=audioQA.decoded[i], rate=b.sampleRate, data=b.getChannelData(0)
            return Object.keys(clips).filter(id=>{
                const [offset,len]=clips[id]
                return offset+len>b.duration+.01 ||
                    !data.subarray(offset*rate,(offset+len)*rate).some(v=>Math.abs(v)>.005)
            })
        }""", [i, clips])
        assert not silent, (accent, silent)
        ui(page, 'voiceTry').tap()
        check(i, 'hu')
    assert paths[0] != paths[1]
    for i in (0, 1):
        ui(page, 'voice-' + ACCENTS[i]).tap()
        check(i, 'self')
    pressed(page, 'sayTiles', False)
    ui(page, 'sayTiles').tap()
    pressed(page, 'sayTiles', True)
    check(1, 'tile4')
    ui(page, 'voiceTry').tap()
    check(1, 'tile17')
    close_panel(page)
    discard(page)
    check(1, 'tile16')
    win = page.locator('[data-a="胡"]')
    expect(win).to_be_visible()
    check(1, 'tile4')
    win.tap()
    check(1, 'hu')
    ui(page, 'step').tap()
    check(1, 'self')
    panel(page)
    ui(page, 'voice-off').tap()
    pressed(page, 'voice-off', True)
    close_panel(page)
    quiet(page)
    ui(page, 'step').tap()
    quiet(page)
    assert page.evaluate('audioQA.calls.length') == len(calls)
    assert page.evaluate('audioQA.decoded.length') == 2
    assert requests == ([] if offline else paths), requests
    print('PASS', '离线内嵌' if offline else '同源加载', '双声线、缓存、报牌、胡、自摸、关闭', flush=True)


def run(browser, origin, tracks, offline=False, failure=False):
    context = browser.new_context(viewport={'width': 852, 'height': 393}, has_touch=True,
                                  service_workers='block', reduced_motion='reduce')
    errors, requests = [], []
    preview = (ROOT / 'preview.html').as_uri() + QUERY

    def guard(route):
        req = route.request
        if offline and req.url == preview:
            return route.continue_()
        if not offline and req.method == 'GET' and req.url.startswith(origin + '/'):
            path = req.url[len(origin):]
            audio = path.startswith('/voice/') or '.mp3' in path
            if audio:
                requests.append(path)
                if failure:
                    return route.abort()
            response = route.fetch(max_redirects=0)
            if response.ok:
                if audio and (response.headers.get('content-type') != 'audio/mpeg' or
                              path != '/voice/' + hashlib.sha256(response.body()).hexdigest()[:24] + '.mp3'):
                    errors.append(('语音内容或哈希不匹配', path))
                return route.fulfill(response=response)
        errors.append((req.method, req.url))
        route.abort()

    try:
        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda ws: (errors.append(ws.url), ws.close()))
        context.add_init_script(PROBE)
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(preview if offline else origin + '/practice' + QUERY)
        expect(page.locator('.handKey')).to_have_count(14)
        panel(page)
        for key in ('sound', 'music', 'ambient', 'haptic'):
            pressed(page, key, False)
        pressed(page, 'voice-off', True)
        assert page.evaluate('!audioQA.starts && !audioQA.decoded.length && !audioQA.buzz.length')
        assert not requests and not errors, (requests, errors)
        supported = haptics(page)
        native = page.evaluate('!!audioQA.native')
        if not native and browser.browser_type.name != 'webkit':
            raise AssertionError('Chromium 缺少 Web Audio')
        if not native and not failure:
            mock_panel(page, tracks, requests, offline)
        elif failure:
            if not native:
                page.evaluate(MOCK)
            ui(page, 'voice-sichuan').tap()
            expect(page.locator('.toast')).to_contain_text('语音未能载入')
            pressed(page, 'voice-off', True)
            close_panel(page)
            discard(page)
            assert len(requests) == 1 and not page.evaluate('audioQA.starts')
            print('PASS 语音请求失败后仍可选牌出牌', flush=True)
        else:
            if not offline:
                mixer(page, supported)
            assert not requests, requests
            if tracks is not None:
                voices(page, tracks, requests, offline)
            else:
                close_panel(page)
                discard(page)
                assert not requests and not page.evaluate('audioQA.calls.length')
        assert not errors, errors
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--origin')
    parser.add_argument('--no-voices', action='store_true')
    args = parser.parse_args()
    if args.origin:
        try:
            loopback(args.origin)
        except argparse.ArgumentTypeError as exc:
            parser.error(str(exc))
    local = ROOT / '.mahjong-local'
    if (local / 'browsers').is_dir():
        os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(local / 'browsers'))
    if (local / 'node-v24.24.0-win-x64').is_dir():
        os.environ['PATH'] = str(local / 'node-v24.24.0-win-x64') + os.pathsep + os.environ['PATH']
    tracks = None
    if args.no_voices:
        print('SKIP 语音素材与请求失败测试')
    else:
        tracks = json.loads((ROOT / 'assets/audio/cues.json').read_text(encoding='utf-8'))
    with local_server(args.origin) as origin, sync_playwright() as pw:
        for engine in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            print(engine, flush=True)
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                run(browser, origin, tracks)
                run(browser, origin, tracks, offline=True)
                if tracks is not None:
                    run(browser, origin, tracks, failure=True)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
