"""Exercise native frame pacing, touch, mouse, pause and orientation changes.

These measurements are from the host browser on the test machine. A simulated
viewport and DPR cannot reproduce the CPU, GPU or memory limits of a phone.
"""

import json
import math
import statistics
import time
from browser import Device, launch, parser, sync_playwright

OBSERVE = """() => {
    const times = []
    window.frameSample = times
    function watch(t) {
        if (times !== window.frameSample) return
        times.push(t)
        requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
}"""


def active(d, selector):
    d.page.locator(selector).wait_for(state="visible")
    d.frames(300)


def until(d, selector, predicate):
    # Poll from Python. The shipped CSP forbids the eval-based wait utility.
    deadline = time.monotonic() + 5.5
    while time.monotonic() < deadline:
        if predicate(d.text(selector)):
            return
        d.frames(40)
    raise AssertionError((selector, d.state()))


def native(browser, args, w, h, touch):
    start = time.monotonic()
    d = Device(browser, args, w, h, touch, clock=False)
    try:
        p = d.page
        load_ms = round(1000 * (time.monotonic() - start))
        d.button("start")
        active(d, "#play")
        d.toy(0, 1)
        until(d, "#count", lambda value: value == "1/4")
        d.button("pose", "act")
        until(d, "#pose b", lambda value: value == "起身")
        d.frames(670)
        d.button("pause")
        active(d, "#panel.pause")
        before = d.state()
        assert before[1] != "01:05", before
        d.frames(1110)
        assert d.state() == before
        d.button("restart")
        active(d, "#field")
        assert d.text("#score") == "0"
        assert d.text("#time") == "01:05"
        d.button("pause")
        active(d, "#panel.pause")
        d.button("home")
        d.button("free")
        active(d, "#panel.rooms")
        d.button("roam-4")
        active(d, "#play")
        # Run with moving sprites, damage-free view cone and active physics.
        d.button("call", "act")
        d.frames(500)
        p.evaluate(OBSERVE)
        for n in [0, 1, 3, 2, 4, 5]:
            d.toy(4, n)
            d.frames(945)
        stamps = p.evaluate("() => {const t=frameSample;window.frameSample=null;return t}")
        assert len(stamps) > 2, stamps
        diffs = [b - a for a, b in zip(stamps, stamps[1:])]
        duration = stamps[-1] - stamps[0]
        assert int(d.text("#count")) >= 2, d.state()
        report = {
            "engine": args.engine,
            "size": [w, h],
            "dpr": p.evaluate("window.devicePixelRatio"),
            "touch": touch,
            "viewport_and_load_ms": load_ms,
            "intervals": len(diffs),
            "sample_ms": round(duration),
            "mean_raf_hz": round(1000 * len(diffs) / duration, 2),
            "median_ms": round(statistics.median(diffs), 2),
            "p95_ms": round(sorted(diffs)[math.ceil(0.95 * len(diffs)) - 1], 2),
            "over_50ms": sum(1 for delta in diffs if delta > 50.01),
            "max_ms": round(max(diffs), 2),
            "hit_total": int(d.text("#count")),
        }
        print(json.dumps(report), flush=True)
        d.snap("native")
        if touch:
            d.width, d.height = h, w
            p.set_viewport_size({"width": h, "height": w})
            d.frames(350)
            d.button("refill")
            d.frames(320)
            count = int(d.text("#count"))
            d.toy(4, 2)
            until(d, "#count", lambda value: int(value) > count)
            d.snap("rotated")
            d.button("pause")
        else:
            d.key("Escape")
        active(d, "#panel.pause")
        d.button("home")
        assert p.locator("#home").is_visible()
    except Exception:
        print("Browser errors:", d.errors, flush=True)
        d.snap("native-failure")
        raise
    finally:
        d.close()


def run(args):
    with sync_playwright() as pw:
        browser = launch(pw, args.engine)
        print(args.engine, browser.version, flush=True)
        native(browser, args, 390, 844, True)
        native(browser, args, 1440, 900, False)
        browser.close()


if __name__ == "__main__":
    run(parser().parse_args())
