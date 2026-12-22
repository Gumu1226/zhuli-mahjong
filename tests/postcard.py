"""Run python tests/postcard.py after building. All Web Share calls stay in memory."""
from playwright.sync_api import expect, sync_playwright

from studio_views import ROOT, local_server, settle


SIZES = ((568, 320), (844, 283), (1180, 820))
NAMES = ('阿竹', '小满', '阿川', '青禾')
DAYLIGHT = {'pals': ('奶油野餐', [255, 249, 236, 255]), 'coast': ('晴空海岸', [244, 251, 255, 255])}

PROBE = """
(() => {
  const probe = window.cardProbe = {text: [], calls: [], mode: 'success'}
  const proto = CanvasRenderingContext2D.prototype
  const fill = proto.fillText
  proto.fillText = function(...args) {
    if (this.canvas.width === 1080 && this.canvas.height === 1440)
      probe.text.push(String(args[0]))
    return fill.apply(this, args)
  }
  const share = async data => {
    probe.calls.push(data)
    if (probe.mode === 'abort') throw new DOMException('Cancelled', 'AbortError')
    if (probe.mode === 'hold') await new Promise((_,reject) => {probe.reject = reject})
  }
  const supported = !window.noFileShare
  Object.defineProperties(navigator, {
    canShare: {value: supported ? () => true : undefined},
    share: {value: supported ? share : undefined}
  })
})()
"""


def layout(scope, selector):
    issues = scope.locator(selector).evaluate_all("""nodes => {
      const shown = nodes.filter(e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible')
      const errors = []
      const name = e => e.dataset.ui || e.tagName
      for (const [i,e] of shown.entries()) {
        const r = e.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)
        if (!e.contains(hit) || r.left < -1 || r.top < -1 ||
            r.right > innerWidth+1 || r.bottom > innerHeight+1) errors.push(name(e)+' 遮挡或越界')
        for (const f of shown.slice(i+1)) {
          const b = f.getBoundingClientRect()
          if (Math.min(r.right,b.right)-Math.max(r.left,b.left)>2 &&
              Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>2)
            errors.push(name(e)+' 重叠 '+name(f))
        }
      }
      return errors
    }""")
    assert not issues, issues


def verify_image(page, box, named):
    image = box.locator('img.reportPrint')
    expect(image).to_be_visible()
    expect(box.locator('a[download]')).to_be_visible()
    expect(box.locator('button[data-ui=showNames]')).to_have_attribute('aria-pressed', str(named).lower())
    settle(page)
    assert image.evaluate("""img => img.src.startsWith('data:image/png;base64,') &&
      img.naturalWidth === 1080 && img.naturalHeight === 1440 &&
      img.src === document.querySelector('.postcardBox a[download]').href &&
      getComputedStyle(img).webkitTouchCallout !== 'none' &&
      img.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}))""")
    text = page.evaluate("cardProbe.text.splice(0).join('')")
    assert text and '63859217' not in ''.join(text.split()), text
    assert all((name in text) == named for name in NAMES), text
    theme = page.locator('#jade').get_attribute('data-skin')
    if theme in DAYLIGHT:
        title, paper = DAYLIGHT[theme]
        assert title in text, text
        # A valid new theme name could still be printed on the fallback jade card.
        assert image.evaluate("""img => {
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.drawImage(img, 4, 670, 1, 1, 0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data)
        }""") == paper
    layout(box, 'img.reportPrint, button, a[download]')


def verify_file(page, count):
    page.wait_for_function('n => cardProbe.calls.length >= n', arg=count)
    # Compare decoded pixels, allowing the file and preview to use different PNG encoders.
    assert page.evaluate("""async n => {
      if (cardProbe.calls.length !== n) return false
      const {files, title, text, url} = cardProbe.calls[n-1]
      if (files?.length !== 1 || !(files[0] instanceof File)) return false
      const file = files[0]
      if (file.type !== 'image/png' || !file.name.endsWith('.png') ||
          [title,text,url,file.name].join('').includes('63859217')) return false
      const copy = new Image()
      copy.src = await new Promise((resolve,reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      if (!copy.src.startsWith('data:image/png;base64,iVBORw0KGgo')) return false
      await copy.decode()
      if (copy.naturalWidth !== 1080 || copy.naturalHeight !== 1440) return false
      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1440
      const ctx = canvas.getContext('2d', {willReadFrequently:true})
      function pixels(img) {
        ctx.clearRect(0,0,1080,1440)
        ctx.drawImage(img,0,0)
        return new Uint32Array(ctx.getImageData(0,0,1080,1440).data.buffer)
      }
      const original = pixels(document.querySelector('.postcardBox img.reportPrint'))
      return pixels(copy).every((v,i) => v === original[i])
    }""", count)


def exercise(page, size, supported):
    summary = page.locator('#desk .summary')
    expect(summary.locator('.scoreList .guest')).to_have_count(4)
    settle(page)
    layout(summary, '.rosterActions button, button[data-ui=postcard], .scoreList .guest')
    opener = summary.locator('button[data-ui=postcard]')
    box = page.locator('#overlay .postcardBox')
    close = box.locator('button[data-ui=close]')
    share = box.locator('button[data-ui=sharePrint]')
    opener.tap()
    verify_image(page, box, False)
    assert page.evaluate('cardProbe.calls.length') == 0
    if supported:
        share.tap()
        verify_file(page, 1)
        box.locator('button[data-ui=showNames]').tap()
        verify_image(page, box, True)
        if size == SIZES[0]:
            page.set_viewport_size(dict(width=size[1], height=size[0]))
            expect(page.locator('#jade .rotate')).to_be_visible()
            page.set_viewport_size(dict(width=size[0], height=size[1]))
            expect(box).to_be_visible()
            settle(page)
            layout(box, 'img.reportPrint, button, a[download]')
        assert page.evaluate('cardProbe.calls.length') == 1
        page.evaluate("cardProbe.mode = 'abort'")
        share.tap()
        verify_file(page, 2)
    elif share.is_visible() and share.is_enabled():
        share.tap()
        expect(box.locator('a[download]')).to_be_visible()
    close.tap()
    expect(box).to_be_hidden()
    expect(opener).to_be_visible()
    assert page.evaluate('cardProbe.calls.length') == (2 if supported else 0)
    page.locator('.scenes button[data-ui=wait]').tap()
    expect(page.locator('#desk .gathering')).to_be_visible()
    expect(opener).to_have_count(0)


def delayed_export(page):
    box = page.locator('#overlay .postcardBox')
    share = box.locator('button[data-ui=sharePrint]')
    opener = page.locator('#desk .summary [data-ui=postcard]')
    expect(opener).to_be_visible()
    # Hold PNG callbacks indefinitely. Keep an independent record of which
    # drawings actually needed the fallback, including superseded requests.
    page.evaluate("""() => {
      const p = cardProbe, proto = HTMLCanvasElement.prototype
      const encode = proto.toBlob, url = proto.toDataURL
      p.pending = []
      p.exports = []
      proto.toBlob = function(callback,...args) {
        if (this.width !== 1080 || this.height !== 1440) return encode.call(this,callback,...args)
        const id = p.pending.push(callback)-1
        this.toDataURL = (...options) => {
          const png = url.apply(this,options)
          p.exports.push({id,png})
          return png
        }
      }
      p.mode = 'hold'
    }""")
    # Two actions in the same task guarantee that the old timer cannot fire first.
    opener.evaluate("""button => {
      button.click()
      cardProbe.text.length = 0
      document.querySelector('.postcardBox [data-ui=showNames]').click()
    }""")
    verify_image(page, box, True)
    share.tap()
    verify_file(page, 1)
    box.locator('button[data-ui=showNames]').tap()
    verify_image(page, box, False)
    # A named PNG arriving last must never replace the anonymous preview or file.
    page.evaluate("""() => {
      const p = cardProbe
      p.pending[2](null)
      p.pending[0](null)
      p.pending[1](p.calls[0].files[0])
      p.reject(new Error('Old share failed'))
    }""")
    settle(page)
    expect(box.locator('.printMessage')).to_have_text('也可长按图片保存')
    assert page.evaluate("""() => {
      const [named,anonymous] = cardProbe.exports
      return named.png !== anonymous.png &&
        document.querySelector('.reportPrint').src === anonymous.png &&
        document.querySelector('.postcardBox a[download]').href === anonymous.png
    }""")
    share.tap()
    verify_file(page, 2)
    box.evaluate("""panel => {
      panel.querySelector('[data-ui=showNames]').click()
      document.querySelector('.postcardBox [data-ui=close]').click()
      cardProbe.text.length = 0
    }""")
    expect(box).to_be_hidden()
    opener.tap()
    verify_image(page, box, False)
    page.evaluate("""() => {
      cardProbe.pending[3](cardProbe.calls[0].files[0])
      cardProbe.reject(new Error('Closed share failed'))
    }""")
    settle(page)
    expect(box.locator('.printMessage')).to_have_text('也可长按图片保存')
    assert page.evaluate('cardProbe.exports.map(e => e.id)') == [1, 2, 4]
    assert page.evaluate('cardProbe.calls.length') == 2
    assert page.evaluate("""document.querySelector('.reportPrint').src === cardProbe.exports[2].png &&
        document.querySelector('.postcardBox a[download]').href === cardProbe.exports[2].png""")


def case(browser, origin, theme, size, supported=True, delayed=False):
    offline = origin is None
    base = (ROOT / 'preview.html').as_uri() if offline else origin + '/practice'
    print(browser.browser_type.name, theme, size, 'offline' if offline else 'http',
          'delayed' if delayed else 'share' if supported else 'fallback', flush=True)
    context = browser.new_context(viewport=dict(width=size[0], height=size[1]), has_touch=True,
                                  reduced_motion='reduce', service_workers='block', offline=offline)
    errors = []

    def guard(route):
        req = route.request
        if offline and req.url.split('?')[0] == base:
            return route.continue_()
        if not offline and req.url.startswith(origin + '/') and req.method == 'GET':
            response = route.fetch(max_redirects=0)
            if response.ok:
                return route.fulfill(response=response)
        errors.append('Blocked ' + req.url[:160])
        route.abort()

    try:
        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda socket: socket.close())
        context.add_init_script('window.noFileShare = ' + str(not supported).lower() + ';' + PROBE)
        page = context.new_page()
        page.set_default_timeout(10000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        response = page.goto(f'{base}?scene=end&table={theme}')
        if not offline:
            assert response.ok and response.headers.get('content-security-policy')
        expect(page.locator('#jade')).to_have_attribute('data-skin', theme)
        if delayed:
            delayed_export(page)
        else:
            exercise(page, size, supported)
        assert not errors, errors
    finally:
        context.close()


if __name__ == '__main__':
    with local_server(None) as origin, sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            browser = engine.launch(**({'channel': 'chromium'} if engine == pw.chromium else {}))
            try:
                for theme in ('moon', 'jade', 'silk', *DAYLIGHT):
                    for size in SIZES:
                        case(browser, origin, theme, size)
                case(browser, origin, 'jade', SIZES[1], supported=False)
                case(browser, origin, 'pals', SIZES[1], delayed=True)
                if (ROOT / 'preview.html').is_file():
                    case(browser, None, 'silk', SIZES[0], supported=False)
            finally:
                browser.close()
