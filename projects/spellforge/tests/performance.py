"""Report real stage redraws during a seeded storm. No GPU or phone assumptions."""

import argparse
import itertools
import json
import math
import os
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument(
    "--file", type=Path, default=Path(__file__).resolve().parents[1] / "Spellforge.html"
)
parser.add_argument("--seconds", type=float, default=6.0)
args = parser.parse_args()
assert 2 <= args.seconds <= 60

# Every stage render clears the FX layer once. Browser RAF callbacks alone
# would count even the frames deliberately skipped in power-saving mode.
counter = """
  const clear = CanvasRenderingContext2D.prototype.clearRect
  window.paintTimes = []
  CanvasRenderingContext2D.prototype.clearRect = function(...args){
    if(this.canvas.id === 'fx') window.paintTimes.push(performance.now())
    return clear.apply(this, args)
  }
  new MutationObserver((records,observer)=>{
    if (document.body?.dataset.ready) {
      window.firstFrame = performance.now()
      observer.disconnect()
    }
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
"""


def sample(browser, w, h, dpr, suffix):
    context = browser.new_context(
        viewport={"width": w, "height": h},
        locale="zh-CN",
        has_touch=dpr > 1,
        is_mobile=dpr > 1,
        device_scale_factor=dpr,
        offline=True,
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on(
        "request",
        lambda req: errors.append("network") if req.url.startswith(("http:", "https:")) else None,
    )
    page.set_default_timeout(60000)
    page.add_init_script(counter)
    page.goto(args.file.resolve().as_uri() + suffix)
    page.locator("body[data-ready]").wait_for(state="attached")
    boot = page.evaluate("firstFrame")
    engine = page.locator("body").get_attribute("data-ready")
    page.locator("#free").click()
    page.locator("#hint").click()
    page.get_by_label("星庭种子", exact=True).fill("915")
    page.get_by_text("进入沙盒", exact=True).click()
    field = page.locator("#spell")
    field.fill("镜像 + 旋风 + 每1.6秒 重力反转 + 每1秒 变色 + 高弹")
    field.press("Enter")
    page.wait_for_timeout(1850)
    page.evaluate("window.paintTimes.length=0")
    page.wait_for_timeout(round(args.seconds * 1000))
    frames = page.evaluate("window.paintTimes")
    page.locator("#state").click()
    state = page.locator("#paper").inner_text()
    assert "星灵 · 12 / 24" in state and "连锁 · 2 / 12" in state, state
    assert not errors, errors
    assert len(frames) > 2
    intervals = [b - a for a, b in itertools.pairwise(frames)]
    print(
        json.dumps(
            {
                "release_bytes": args.file.stat().st_size,
                "chromium": browser.version,
                "viewport": [w, h, dpr],
                "mode": engine,
                "first_draw_ms": round(boot),
                "draws": len(frames),
                "draws_per_s": round((len(frames) - 1) * 1000 / (frames[-1] - frames[0]), 1),
                "median_gap_ms": round(median(intervals), 1),
                "p95_gap_ms": round(sorted(intervals)[math.ceil(0.95 * len(intervals)) - 1], 1),
            }
        ),
        flush=True,
    )
    context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH") or None,
        args=[
            "--enable-unsafe-swiftshader",
            "--use-angle=swiftshader",
            "--disable-dev-shm-usage",
            "--disable-accelerated-2d-canvas",
            "--disable-gpu-compositing",
            "--num-raster-threads=2",
            "--host-resolver-rules=MAP * ~NOTFOUND",
        ],
    )
    try:
        for profile in [(1280, 800, 1, ""), (390, 844, 2, ""), (960, 620, 1, "?paper")]:
            sample(browser, *profile)
    finally:
        browser.close()
