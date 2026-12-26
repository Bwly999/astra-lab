"""Play the entire six-exposure route using Chromium's emulated touch input.

Run the production document offline. The only scheduling change is CLOCK in
browser.py. No camera access, testLab, synthetic JavaScript input or skipped
game logic. Combine up to three ticks with identical static controls.
"""
import hashlib
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from browser import GAME, ROOT, browser_type, page_setup

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
take = json.loads((ROOT / 'tests/take.json').read_text())
width, height, dpr = 954, 438, 2
scale = 0.0041 / (3.91 / width)
start_look = (width * .68, height * .48)
start_walk = (134, 260)
log = {
    'sha256': hashlib.sha256(GAME.read_bytes()).hexdigest(),
    'simulatedTouch': True, 'viewport': [width, height], 'dpr': dpr,
    'errors': [], 'requests': [], 'shutters': [], 'renderSteps': 0,
    'contactEvents': 0, 'maxContacts': 0, 'success': False,
}

def watch(page):
    page.on('pageerror', lambda e: log['errors'].append(str(e)[:200]))
    page.on('console', lambda x: log['errors'].append(x.text[:260]) if x.type=='error' else None)
    page.on('request', lambda r: log['requests'].append(r.url[:90]) if
             r.url.startswith(('http', 'ws', 'ftp')) else None)

def play(page):
    cdp = page.context.new_cdp_session(page)
    def contacts(kind, points=()):
        log['contactEvents'] += 1
        log['maxContacts'] = max(len(points), log['maxContacts'])
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [
            dict(x=x, y=y, id=k+1, force=.7, radiusX=5, radiusY=5)
            for k, (x, y) in enumerate(points)]})

    def center(selector):
        rect = page.locator(selector).bounding_box()
        assert rect is not None, selector
        return rect['x']+rect['width']/2, rect['y']+rect['height']/2

    def tap(selector):
        page.touchscreen.tap(*center(selector))

    def snap(label):
        page.screenshot(path=str(out / (label + '.png')), scale='css')

    assert page.evaluate("!('testLab' in window) && navigator.maxTouchPoints > 0")
    quality = page.locator('#qualityTitle')
    if '轻量' not in quality.inner_text():
        tap('#qualityTitle')
    assert '轻量' in quality.inner_text()
    log['mode'] = quality.inner_text()
    log['framebuffer'] = page.evaluate('[document.querySelector("#view").width,document.querySelector("#view").height]')
    assert log['framebuffer'] == [width, height]
    expected = ['夜航书房', '浮鲸浅海', '折页之城', '失重星台', '镜头花园', '暮色剧场']
    moves = take['moves']
    held = None
    index = 0
    x, y = start_look
    while index < len(moves):
        mode, dx, dy, command = moves[index]
        assert mode in ('', 'W', 'A', 'AC', 'U')
        # Gestures that would reach the edge lift and re-anchor between ticks.
        reset = (held is not None and
                 (held != mode or command or x+dx*scale < width*.49 or
                  x+dx*scale > width*.84 or not 86 < y+dy*scale < height-74))
        if reset:
            contacts('touchEnd')
            held = None
        if command == 'start':
            tap('#enter')
        elif command == 'E':
            tap('#shutter')
        if held is None and (mode or dx or dy):
            x, y = start_look
            static = []
            if 'W' in mode or 'A' in mode:
                static.append(start_walk)
            if 'C' in mode:
                static.append(center('#down'))
            if 'U' in mode:
                static.append(center('#up'))
            contacts('touchStart', static + [(x,y)])
            if 'W' in mode:
                static[0] = (start_walk[0], start_walk[1]-59)
            elif 'A' in mode:
                static[0] = (start_walk[0]-59, start_walk[1])
            held = mode
            change = True
        else:
            change = False
        if change or dx or dy:
            x += dx*scale
            y += dy*scale
            contacts('touchMove', static + [(x,y)])
        n = 1
        while n < 3 and index+n < len(moves) and moves[index+n] == [mode,0,0,'']:
            n += 1
        page.evaluate('dt=>release(dt)', n/take['fps'])
        log['renderSteps'] += 1
        if command == 'E':
            stage = len(log['shutters'])
            room = page.locator('#area').inner_text()
            tally = page.locator('#count').inner_text()
            log['shutters'].append([index, room, tally])
            print('Exposure', index, room, tally, flush=True)
            snap('capture-%02d' % (stage+1))
            assert room == expected[stage] and tally == f'{stage+1}/6', log['shutters']
        if log['renderSteps'] % 70 == 0:
            print('Tick', index, page.locator('#area').inner_text(), flush=True)
        assert not log['errors'], log['errors']
        index += n
    if held is not None:
        contacts('touchEnd')
    snap('ending')
    log['ending'] = page.locator('#modalTitle').text_content()
    assert len(log['shutters']) == 6 and log['ending'].startswith('第六帧')
    assert page.locator('.gallery .frame img').count() == 6
    page.locator('[data-do="saveStrip"]').tap()
    page.locator('[download="Dream-Contact-Sheet.jpg"]').wait_for()
    with page.expect_download() as download:
        page.locator('[download]').tap()
    saved = out / 'touch-final-sheet.jpg'
    download.value.save_as(saved)
    data = saved.read_bytes()
    assert data[:2] == b'\xff\xd8' and data[-2:] == b'\xff\xd9' and len(data) > 70000
    log['downloadBytes'] = len(data)
    assert not log['requests'] and not log['errors']
    log['success'] = True

with sync_playwright() as q:
    browser = browser_type(q)
    log['browser'] = browser.version
    page = page_setup(browser, width, height, mobile=True, dpr=dpr, observer=watch)
    try:
        play(page)
    except Exception:
        page.screenshot(path=str(out / 'diagnostic.png'), scale='css')
        raise
    finally:
        browser.close()
        (out / 'touch.json').write_text(json.dumps(log, ensure_ascii=False, indent=2))
