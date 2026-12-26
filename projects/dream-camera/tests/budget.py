"""Compare identical camera positions in the two rendering modes.

These counters cover scene passes, including the visible portal and water
passes. They are neither hardware timings nor estimates of device FPS.
"""
import hashlib
import json
from playwright.sync_api import sync_playwright
from browser import GAME, browser_type, page_setup

SAMPLE = """([i, low]) => {
  const a = testLab;
  a.perf(low);
  a.pose(i, ...a.worlds[i].spawn);
  a.stage(4);
  a.advance(0.46);
  const { passes, tris } = a.draw();
  const gl = a.renderer.getContext();
  const pixel = new Uint8Array(4);
  gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1,
                gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return { world: i, mode: low ? 'light' : 'detail', passes, triangles: tris,
           size: [gl.drawingBufferWidth, gl.drawingBufferHeight], pixel: [...pixel],
           error: gl.getError() };
}"""

with sync_playwright() as playwright:
    browser = browser_type(playwright)
    page = page_setup(browser, 1280, 720, debug=True)
    page.evaluate('testLab.startPlaying(); testLab.navigation.silent()')
    rows = [page.evaluate(SAMPLE, [i, low]) for low in (False, True) for i in range(6)]
    browser.close()

assert all(row['error'] == 0 and row['triangles'] > 0 and row['passes'] >= 1
           and row['pixel'][3] == 255 for row in rows)
detail, light = rows[:6], rows[6:]
def ratio(key):
    return round(sum(r[key] for r in light) / sum(r[key] for r in detail), 4)

assert all(l['size'][0]*l['size'][1] < d['size'][0]*d['size'][1]
           and l['triangles'] < d['triangles'] for d, l in zip(detail, light))
print(json.dumps({
    'build': hashlib.sha256(GAME.read_bytes()).hexdigest(),
    'viewport': [1280,720], 'dpr': 1, 'timeSeconds': 4.46,
    'triangleRatio': ratio('triangles'), 'scenePassRatio': ratio('passes'),
    'samples': rows
}, indent=2))
