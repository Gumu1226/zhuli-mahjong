"""Run python tests/faces.py [--browser chromium|webkit] after building the app.

Requires Playwright and Pillow. The test changes only the local practice hand.
"""
import argparse
from io import BytesIO

from PIL import Image
from playwright.sync_api import expect, sync_playwright

from studio_views import SIZES, STUDIO, local_server, settle
from webgl_rooms import check_gl

OUT = STUDIO / 'faces'
LABELS = [f'{rank}{suit}' for suit in '万筒条' for rank in range(1, 10)]
FIXTURE = """
window.showSuit = (suitIndex, sample = false) => {
    const run = Array.from({length:9}, (_,i) => suitIndex*9+i)
    const other = suitIndex === 2 ? 9 : 18
    state.hand = sample ? run : [...run, ...[0,2,4,6,8].map(i => other+i)]
    state.players[0].missing = [1,0,0][suitIndex]
    demoActions()
    render()
}
"""


def capture(page, selector, path):
    settle(page)
    boxes = page.locator(selector).evaluate_all("""nodes => nodes.map(node => {
        const {x,y,width,height} = node.getBoundingClientRect()
        return {label:node.getAttribute('aria-label'), x,y,width,height}
    })""")
    png = page.screenshot(path=path, scale='device', animations='disabled')
    image = Image.open(BytesIO(png)).convert('RGB')
    scale = image.width / page.viewport_size['width']
    return image, {b['label']: tuple(round(v*scale) for v in
                   (b['x'], b['y'], b['x']+b['width'], b['y']+b['height'])) for b in boxes}


def check_pixels(image, boxes, labels, path):
    for name in labels:
        x, y, right, bottom = boxes[name]
        assert 0 <= x < right <= image.width and 0 <= y < bottom <= image.height, (path, name)
        # Exclude the bevel, base and gaps between tiles. Blank ivory and a
        # missing tile over dark felt fail different parts of the same check.
        w, h = right-x, bottom-y
        tile = image.crop((x+.16*w, y+.18*h, right-.16*w, bottom-.25*h))
        hist = tile.convert('L').histogram()
        count = sum(hist)
        ink, ivory = sum(hist[:155])/count, sum(hist[195:])/count
        assert ink > .015 and ivory > .08, (path, name, ink, ivory)


def run(browser, origin, size, dpr):
    width, height = SIZES[size]
    dest = OUT / browser.browser_type.name
    dest.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  device_scale_factor=dpr, has_touch=True, is_mobile=True,
                                  reduced_motion='reduce', service_workers='block')
    errors = []

    def practice(route):
        response = route.fetch(max_redirects=0)
        assert response.ok
        route.fulfill(content_type='text/javascript', body=response.text()+FIXTURE)

    context.route(origin+'/practice.js', practice)
    context.route_web_socket('**/*', lambda socket: socket.close())
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    url = origin+'/practice?table=jade&scene=play&quality=high&view='
    try:
        page.goto(url+'2d')
        expect(page.locator('.table3d')).to_have_count(0)
        page.locator('[data-ui=menu]').tap()
        page.locator('#overlay [data-ui=tiles]').tap()
        grid = '#overlay .sample > svg'
        expect(page.locator(grid)).to_have_count(27)
        # Out-of-bounds paths appear on the bevel or bleed into the next atlas cell.
        bounds = page.evaluate("""() => Array.from({length:27}, (_, i) => {
            const {x,y,width,height} = document.getElementById('suit'+i).getBBox()
            return [x, y, x + width, y + height]
        })""")
        for label, (x, y, right, bottom) in zip(LABELS, bounds):
            assert 0 <= x < right <= 80 and 0 <= y < bottom <= 102, (label, x, y, right, bottom)
        # Count individual stems and require a complete, aligned 3 × 2 six.
        stems = page.evaluate("""() => [2,3,4,5,6,7,9].map(n => {
            const nodes = document.getElementById('suit'+(17+n)).children
            return [...nodes].map(node => {
                const {e,f} = node.transform.baseVal.getItem(0).matrix
                return [e,f]
            })
        })""")
        for rank, places in zip([2, 3, 4, 5, 6, 7, 9], stems):
            assert len(set(map(tuple, places))) == len(places) == rank, (rank, places)
            if rank == 6:
                assert len({x for x, _ in places}) == 3 and len({y for _, y in places}) == 2, places
        path = dest / f'{size}-grid.png'
        image, boxes = capture(page, grid, path)
        assert list(boxes) == LABELS, boxes
        check_pixels(image, boxes, LABELS, path)

        page.goto(url+'3d')
        check_gl(page)
        expect(page.locator('.handKey')).to_have_count(14)
        rows = []
        for i, suit in enumerate(('wan', 'tong', 'tiao')):
            page.evaluate('i => window.showSuit(i)', i)
            settle(page)
            check_gl(page)
            expect(page.locator('#jade[data-gl] canvas.table3d')).to_have_attribute(
                'data-motion', 'idle', timeout=15000)
            labels = LABELS[i*9:i*9+9]
            path = dest / f'{size}-{suit}.png'
            image, boxes = capture(page, '.handKey', path)
            check_pixels(image, boxes, labels, path)
            # Render a short, centred row with no neighbouring suit in the preview.
            page.evaluate('i => window.showSuit(i, true)', i)
            expect(page.locator('.handKey')).to_have_count(9)
            expect(page.locator('canvas.table3d')).to_have_attribute('data-motion', 'idle', timeout=15000)
            image, boxes = capture(page, '.handKey', None)
            check_pixels(image, boxes, labels, path)
            row = [boxes[name] for name in labels]
            assert row == sorted(row), (path, row)
            pad = 3*dpr
            rows.append(image.crop((max(0, row[0][0]-3*pad), max(0, min(b[1] for b in row)-2*pad),
                                    min(image.width, row[-1][2]+3*pad), min(image.height, max(b[3] for b in row)+2*pad))))
        # Keep the original device pixels for visual comparison across suits.
        sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), '#102f29')
        top = 0
        for row in rows:
            sheet.paste(row, (0, top))
            top += row.height
        sheet.save(dest / f'{size}-hands.png')
        assert not errors, errors
        print('PASS', browser.browser_type.name, size, '27 SVG + 27 WebGL', dest, flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    args = parser.parse_args()
    with local_server(None) as origin, sync_playwright() as pw:
        for engine in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                run(browser, origin, 'phone', 3)
                run(browser, origin, 'tablet', 2)
            finally:
                browser.close()
