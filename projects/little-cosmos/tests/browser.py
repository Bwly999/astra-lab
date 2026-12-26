"""Play the unmodified HTML via its visible controls. No game internals or clock overrides."""
import argparse
import contextlib
import json
import math
import os
from pathlib import Path
import shutil
import time
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "dist" / "Cosmic-Creator.html"
OUT = ROOT / "test-results"
LEVELS = [
    ("orbit", 214), ("hit", 235), ("binary", 241), ("dust", 225),
    ("sling", 246), ("trio", 263), ("feast", 260), ("capture", 289),
]
LAUNCHES = {
    "hit": ((-190, 0), (112, -79)), "sling": ((-185, 90), (165, 0)), "capture": ((-208, 0), (80, -105))
}
VIEWPORTS = [(320, 568), (360, 640), (375, 812), (386, 725), (387, 780), (390, 844),
             (412, 915), (430, 932), (450, 780), (451, 802), (600, 840), (768, 1024),
             (820, 1180), (1024, 1366), (568, 320), (640, 360), (667, 375), (740, 360),
             (766, 395), (767, 393), (812, 375), (844, 390), (915, 412), (940, 650),
             (941, 650), (1024, 768), (1120, 680), (1121, 680), (1280, 720), (1440, 900),
             (1920, 1080), (2560, 1080)]


def require(value, message):
    if not value:
        raise AssertionError(message)


def log(*values):
    print(*values, flush=True)


class Projection:
    """Independent conversion of world-space test fixtures to screen input."""
    def __init__(self, page, radius, trial):
        w, h, bar, dock = page.evaluate("""() => [
          innerWidth, innerHeight, document.querySelector('#bar').getBoundingClientRect().bottom,
          document.querySelector('#dockArea').getBoundingClientRect().top]""")
        low = h <= 540 and w > h
        top = math.ceil(bar + (5 if low else 21))
        bottom = math.ceil(h - dock + (5 if low else 19 if trial else 42))
        width = max(160, w - (158 if w >= 960 else 28))
        height = max(120, h - top - bottom)
        self.x = w / 2
        self.y = (top + h - bottom) / 2
        rotate = -1.205 if height > width else -.315
        self.cos, self.sin = math.cos(rotate), math.sin(rotate)
        self.tilt = min(.79, max(.59, min(width, height) / max(width, height)))
        rx = math.hypot(self.cos, self.sin * self.tilt)
        ry = math.hypot(self.sin, self.cos * self.tilt)
        self.scale = min(width / rx, height / ry) / (2 * radius)
        self.arrow = min(1.04, max(.5, min(w, h) / 520))

    def vector(self, x, y, scale=None):
        scale = self.arrow if scale is None else scale
        return (self.cos * x - self.sin * y * self.tilt) * scale, (self.sin * x + self.cos * y * self.tilt) * scale

    def point(self, x, y):
        dx, dy = self.vector(x, y, self.scale)
        return self.x + dx, self.y + dy


class Play:
    def __init__(self, browser, args, w, h, touch=False, dpr=None):
        self.args = args
        self.touch = touch
        self.w, self.h = w, h
        self.mode = "phone" if self.touch else "desktop"
        self.errors = []
        self.requests = []
        self.page = browser.new_page(
            viewport={"width": w, "height": h}, has_touch=touch,
            device_scale_factor=dpr or (2 if touch else 1),
            is_mobile=touch and args.engine != "firefox", offline=True, locale="zh-CN")
        self.page.set_default_timeout(7000)
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.on("request", self.request)
        self.page.on("console", lambda msg: self.errors.append(msg.text) if msg.type == "error" else None)
        self.cdp = self.page.context.new_cdp_session(self.page) if args.engine == "chromium" and touch else None
        start = time.monotonic()
        if self.args.source == "file":
            self.page.goto(HTML.resolve().as_uri())
        else:
            self.page.set_content(HTML.read_text(encoding="utf-8"))
        self.until("document.querySelector('#loading').hidden")
        self.check()
        log(f"{self.mode} {w}×{h}, loaded in {time.monotonic() - start:.2f}s")

    def until(self, condition, arg=None, timeout=7000):
        # Poll with the browser protocol. The release CSP forbids eval(),
        # which Playwright's delayed wait_for_function callback may use.
        end = time.monotonic() + timeout / 1000
        while time.monotonic() < end:
            if self.page.evaluate(condition, arg):
                return
            self.wait(60)
        raise AssertionError(f"timeout for {condition} ({arg})")

    def request(self, req):
        if urlparse(req.url).scheme in {"http", "https", "ws", "wss"}:
            self.requests.append(req.url[:100])

    def check(self):
        require(not self.errors, "browser errors " + repr(self.errors))
        require(not self.requests, "network requests " + repr(self.requests))

    def close(self):
        self.check()
        self.page.close()

    def shot(self, tag, force=False):
        if self.args.capture or force:
            self.page.wait_for_timeout(180)
            name = f"{self.args.engine}-{self.mode}-{tag}.png"
            self.page.screenshot(path=OUT / name, scale="css", timeout=12000)

    def select(self, selector):
        return self.page.locator(selector)

    def text(self, selector):
        return self.select(selector).text_content()

    def wait(self, ms=170):
        self.page.wait_for_timeout(ms)

    def click(self, selector):
        el = self.select(selector)
        if self.touch:
            el.tap()
        else:
            el.click()
        self.check()

    def tap(self, point):
        if self.touch:
            self.page.touchscreen.tap(*point)
        else:
            self.page.mouse.click(*point)

    def count(self, n):
        self.until(
            "n => parseInt(document.querySelector('#objectCount').textContent) === n", arg=n, timeout=3300)

    def finger(self, event, points):
        require(self.cdp is not None, "CDP touch dispatch requires Chromium")
        self.cdp.send("Input.dispatchTouchEvent", {"type": "touch" + event, "touchPoints": [
            {"x": x, "y": y, "id": i + 1, "radiusX": 3, "radiusY": 3, "force": .6}
            for i, (x, y) in enumerate(points)]})

    def drag(self, start, end, *, steps=7, preview="", cancel=False, moves=None):
        if self.touch:
            self.finger("Start", [start])
        else:
            self.page.mouse.move(*start)
            self.page.mouse.down()
        if moves is None:
            moves = [[a + (b - a) * (i + 1) / steps for a, b in zip(start, end)] for i in range(steps)]
        for x, y in moves:
            if self.touch:
                self.finger("Move", [(x, y)])
            else:
                self.page.mouse.move(x, y)
        self.wait(115)
        caption = self.text("#measurement") if self.select("#measurement").is_visible() else ""
        if preview:
            self.shot(preview)
        if self.touch:
            self.finger("Cancel" if cancel else "End", [])
        else:
            if cancel:
                self.page.keyboard.press("Escape")
            self.page.mouse.up()
        self.wait(90)
        self.check()
        return caption

    def speed(self, n):
        self.click("#rate")
        self.click(f'[data-rate="{n}"]')
        require(self.text("#rate b") == f"{n}×", "speed control")

    def pause(self, paused):
        if self.select("#pause").get_attribute("aria-label") != ("继续播放" if paused else "暂停"):
            self.click("#pause")
        want = "继续播放" if paused else "暂停"
        require(self.select("#pause").get_attribute("aria-label") == want, "pause control")

    def scene(self, name):
        self.click("#scenesButton")
        self.click(f'[data-scene="{name}"]')
        self.wait(100)

    def level(self, name):
        self.click("#challengesButton")
        self.click(f'[data-level="{name}"]')
        self.wait(100)

    def rotate_and_pinch(self):
        # Interrupt an actual one-finger launch with a portrait-to-landscape
        # resize. A stale draft must never commit when the finger lifts.
        self.scene("blank")
        self.pause(True)
        cam = Projection(self.page, 268, False)
        self.tap(cam.point(0, 0))
        self.click("#tool-planet")
        self.finger("Start", [cam.point(131, 0)])
        self.select("#measurement").wait_for(state="visible")
        self.page.set_viewport_size({"width": self.h, "height": self.w})
        self.select("#measurement").wait_for(state="hidden")
        self.finger("End", [])
        self.wait()
        self.count(1)

        # Place one object, pinch around the centre, and select the object
        # at the expected projected position. Checking the count alone would
        # miss an ignored pinch.
        cam = Projection(self.page, 268, False)
        target = cam.point(124, 0)
        self.tap(target)
        self.count(2)
        self.speed(.25)
        pair = [(cam.x - 45, cam.y), (cam.x + 45, cam.y)]
        self.finger("Start", pair[:1])
        self.finger("Start", pair)
        self.finger("Move", [(cam.x - 72, cam.y), (cam.x + 72, cam.y)])
        self.finger("End", [])
        self.wait()
        self.tap((cam.x + 1.6 * (target[0] - cam.x), cam.y + 1.6 * (target[1] - cam.y)))
        self.select("#info").wait_for(state="visible")
        require(self.text("#infoName").startswith("行星"), "pinch selected the wrong body")
        self.count(2)
        self.shot("rotated-pinch")
        self.click("#closeInfo")
        self.click("#fit")
        self.page.set_viewport_size({"width": self.w, "height": self.h})
        self.wait()
        self.count(2)
        self.pause(True)
        self.tap(Projection(self.page, 268, False).point(0, 0))
        require(self.text("#infoName").startswith("太阳"), "selection after restoring portrait")
        log("orientation change cancels the launch, 1.6x pinch and rotated hit-testing passed")

    def sandbox(self):
        self.count(6)
        self.pause(True)
        self.shot("garden")
        old = self.text("#elapsed")
        self.wait(1150)
        require(self.text("#elapsed") == old, "time advanced while paused")
        self.speed(8)
        self.pause(False)
        self.until("s=>document.querySelector('#elapsed').textContent !== s", arg=old)
        self.speed(.5)
        self.pause(True)
        self.click("#trails")
        require(self.select("#trails").get_attribute("aria-pressed") == "false", "trails off")
        self.click("#trails")
        self.click("#help")
        self.shot("help")
        for key in ["flat", "labels", "reduced"]:
            node = f'[data-setting="{key}"]'
            old = self.select(node).get_attribute("aria-pressed")
            self.click(node)
            require(old != self.select(node).get_attribute("aria-pressed"), key)
            self.click(node)
        self.click("#closeSheet")
        self.click("#audio")
        self.until("!document.querySelector('#audio').disabled", timeout=3600)
        if self.select("#audio").get_attribute("aria-pressed") == "true":
            self.click("#audio")
            self.until("document.querySelector('#audio').getAttribute('aria-pressed')==='false'")
            log("WebAudio on/off passed")
        else:
            require(self.args.engine != "chromium" and "无法播放音效" in self.text("#toast"),
                    "failed to start WebAudio without a silent fallback")
            log("WebAudio unavailable in this engine, silent fallback passed")
        self.scene("blank")
        self.count(0)
        self.pause(True)
        c = Projection(self.page, 268, False)
        center = c.point(0, 0)
        self.tap(center)
        self.count(1)
        self.click("#tool-planet")
        self.click("#tool-planet")
        self.click('[data-value="rust"]')
        self.click('[data-field="mass"][data-value="3"]')
        self.click('[data-field="auto"][data-value="-1"]')
        self.shot("options")
        self.click("#applyOptions")
        pos = c.point(139, 0)
        self.tap(pos)
        self.count(2)
        self.tap(pos)
        require(self.select("#info").is_visible(), "inspector opens")
        require("赤岩" in self.text("#infoType"), "planet appearance")
        require(self.text("#infoMass") == "0.285", "mass multiplier")
        self.shot("inspect")
        self.click("#follow")
        require(self.select("#tracking").is_visible(), "tracking enabled")
        self.tap(center)
        require("赤岩" in self.text("#infoType"), "tracked actor is centered")
        self.click("#edit")
        msg = self.drag(center, (center[0] + 64, center[1] - 8), preview="change-speed")
        require("u/s" in msg, "velocity preview")
        self.click("#remove")
        self.count(1)
        self.click("#undo")
        self.count(2)
        self.click("#fit")
        self.click("#tool-comet")
        pos = c.point(-155, -15)
        end = (pos[0] + 44, pos[1] - 92)
        require("u/s" in self.drag(pos, end, preview="comet-preview"), "live comet preview")
        self.count(3)
        self.drag(c.point(50, -123), (self.w / 2, self.h - 12))
        self.count(3)
        self.drag(c.point(-50, -123), c.point(-65, -66), cancel=True)
        self.count(3)
        if self.touch:
            a = (center[0] - 55, center[1] - 85)
            b = (center[0] + 62, center[1] + 84)
            self.finger("Start", [a])
            self.finger("Start", [a, b])
            self.finger("Move", [(a[0] - 30, a[1] - 45), (b[0] + 15, b[1] + 44)])
            self.finger("End", [])
        else:
            self.page.mouse.move(*center)
            self.page.mouse.wheel(0, -360)
        self.wait()
        self.count(3)
        self.shot("zoom")
        self.click("#fit")
        self.click("#tool-dust")
        msg = self.drag(c.point(-20, -154), c.point(90, -127), steps=12, preview="painting")
        require("星尘" in msg, "dust brush preview")
        self.click("#tool-hole")
        self.tap(c.point(110, 126)); self.count(4)
        self.click("#tool-view")
        self.drag(c.point(-130, 86), c.point(-65, 49))
        self.count(4)
        self.click("#fit")
        self.click("#scenesButton")
        self.shot("worlds")
        self.click("#saveWorld")
        require(not self.select("#restoreWorld").is_disabled(), "manual save")
        self.click("#closeSheet")
        self.click("#reset")
        self.count(0)
        self.click("#undo")
        self.count(4)
        self.scene("binary")
        self.count(3)
        self.shot("binary")
        self.scene("abyss")
        self.count(4)
        self.shot("abyss")
        self.scene("braid")
        self.count(3)
        self.shot("braid")
        self.click("#tool-view")
        self.click("#tool-view")
        require(self.select("body.theater").count() and not self.select("#bar").is_visible(), "theater mode")
        self.drag((self.w * .5, self.h * .4), (self.w * .45, self.h * .44))
        require(not self.select("#bar").is_visible(), "panning in theater does not exit")
        self.tap((self.w * .52, self.h * .45))
        require(self.select("#bar").is_visible(), "leave theater by tapping")
        self.scene("moons")
        self.count(4)
        self.shot("moons")
        self.scene("wander")
        self.count(3)
        self.until("document.querySelector('#toast').textContent.includes('暂时俘获')")
        self.shot("bound")
        self.scene("crash")
        self.speed(4)
        self.count(1)
        self.shot("merged")
        self.click("#scenesButton")
        self.click("#restoreWorld")
        self.count(4)
        self.pause(True)
        if not self.touch:
            self.page.keyboard.press("r")
            self.count(0)
            self.page.keyboard.press("Control+z")
            self.count(4)
            self.page.keyboard.press("Control+Shift+z")
            self.count(0)
        if self.args.source == "file":
            self.page.reload()
            self.until("document.querySelector('#loading').hidden")
            self.click("#scenesButton")
            if self.select("#restoreWorld").is_disabled():
                log("file URL storage unavailable across reload, session-only save passed")
            else:
                self.click("#restoreWorld")
                self.count(4)
                self.pause(True)
                log("file URL save/load across reload passed")
        if self.touch and self.h > self.w:
            self.rotate_and_pinch()
        log("sandbox: pause, time, options, all tools, edit, remove, undo, zoom, cancel, save/load, theater, eight scenes passed")

    def story(self):
        self.pause(True)
        self.click("#challengesButton")
        self.shot("map")
        self.click('[data-level="orbit"]')
        # Check a forbidden start point, deliberate failure, undo, reset and hint.
        cam = Projection(self.page, 214, True)
        self.tap(cam.point(88, 0)); self.count(1)
        require("光带" in self.text("#toast"), "rejected launch")
        self.speed(8)
        self.drag(cam.point(145, 0), cam.point(184, 0))
        self.select("#outcome").wait_for(state="visible")
        require("未达成" in self.text("#outcomeKind"), "intentionally lost")
        self.shot("lost")
        self.click("#undo")
        require(not self.select("#outcome").is_visible(), "undo failure")
        self.click("#reset")
        self.count(1)
        self.click("#tip")
        require(self.select("#tipCard").is_visible(), "hint on")
        self.click("#tipClose")
        for i, (name, radius) in enumerate(LEVELS):
            require(self.text("#missionName").startswith(f"{i + 1:02}"), "correct mission order")
            self.speed(4 if name in ("orbit", "trio", "binary") else 2)
            cam = Projection(self.page, radius, True)
            self.shot(name + "-start")
            msg = ""
            if name == "orbit":
                self.tap(cam.point(145, 0))
                self.wait(300)
                self.pause(True)
                state = self.text("#missionState")
                self.wait(320)
                require(self.text("#missionState") == state, "mission pause")
                self.pause(False)
            elif name in LAUNCHES:
                start, vector = LAUNCHES[name]
                a, v = cam.point(*start), cam.vector(*vector)
                if name == "capture":
                    self.click("#tip")
                    v = (v[0] + 3, v[1] - 4)
                    self.shot("capture-tip")
                end = a[0] + v[0], a[1] + v[1]
                msg = self.drag(a, end, preview=name + "-preview")
                expect = {"hit": "命中", "sling": "星门", "capture": "已对准"}[name]
                require(expect in msg, f"wrong {name} preview {msg}, screen {a} -> {end}")
            elif name == "binary":
                self.tap(cam.point(85, 0))
                self.wait(210)
                self.shot("binary-active")
            elif name == "dust":
                msg = self.drag(cam.point(-80, -125), cam.point(80, -125), steps=22, preview="dust-preview")
            elif name == "trio":
                for x, y in [(80, 0), (-138, 0), (0, 201)]:
                    self.tap(cam.point(x, y))
                self.wait(190)
                self.shot("trio-active")
            elif name == "feast":
                self.tap(cam.point(32, -19))
            self.select("#outcome").wait_for(state="visible", timeout=15000)
            self.check()
            self.shot(name + "-result")
            require("挑战完成" in self.text("#outcomeKind"), name + " " + self.text("#outcomeText"))
            log(name, self.text("#outcomeKind"), msg)
            self.click("#next")
            self.wait(85)
        require(self.text("#sheetTag") == "已完成 8 / 8", "all badges recorded")
        self.shot("map-complete")
        self.click("#leaveTrial"); self.count(6)
        self.pause(True)
        require(self.text("#completed") == "8/8", "level exit preserves sandbox and badges")
        log("eight challenge paths, failure, undo, retry, hint and free play return passed")

    def layouts(self):
        self.pause(True)
        issues = []
        modes = ["sandbox", "inspector", "rates", "challenge", "hint", "finished", "menu"]
        for mode in modes:
            if mode == "inspector":
                self.tap(Projection(self.page, 285, False).point(0, 0))
                self.select("#info").wait_for(state="visible")
            if mode == "rates":
                self.click("#closeInfo")
                self.click("#rate")
            if mode == "challenge":
                self.level("capture")
            if mode == "hint":
                self.click("#tip")
            if mode == "finished":
                self.click("#tipClose")
                cam = Projection(self.page, 289, True)
                p = cam.point(-208, 0)
                self.drag(p, (p[0] + 25, p[1] + 2))
                self.select("#outcome").wait_for(state="visible")
            if mode == "menu":
                self.click("#challengesButton")
            for w, h in VIEWPORTS:
                self.page.set_viewport_size({"width": w, "height": h})
                self.until("document.querySelector('#space').clientWidth===innerWidth")
                self.wait(45)
                errors = self.page.evaluate("""mode=>{
                  const rect=e=>e.getBoundingClientRect(), visible=e=>rect(e).width&&rect(e).height;
                  let list=mode==='menu'?document.querySelectorAll('dialog[open], #closeSheet, #sheetBody'):
                    document.querySelectorAll('#bar button, #dockArea button, #timeBar, #mission, #viewBar, #tools, #bar .identity, .topActions, #info, #info button, #outcome, #tipCard, #tipClose, #rates');
                  let out=[], items=Array.from(list).filter(visible);
                  const id=e=>e.id||e.className||e.tagName;
                  for(let e of items){
                    const r=rect(e);
                    if(r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)out.push([id(e),'bounds']);
                    // The floating speed picker can extend beyond its anchor rail.
                    // Check its own bounds and every button independently.
                    if(!(mode==='rates'&&e.id==='timeBar') && e.scrollWidth>e.clientWidth+2)
                      out.push([id(e),'overflow',e.scrollWidth,e.clientWidth]);
                    if(e.tagName!=='BUTTON')continue;
                    for(let k of items)if(k!==e&&k.tagName==='BUTTON'){
                      const b=rect(k);
                      if(Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>2 &&
                       Math.min(r.right,b.right)-Math.max(r.left,b.left)>2)out.push([id(e),'overlap',id(k)]);
                    }
                  }
                  const root=document.documentElement;
                  if(root.scrollWidth>innerWidth||root.scrollHeight>innerHeight)out.push(['body','scroll']);
                  return out;
                }""", mode)
                if errors:
                    log(mode, w, h, errors)
                    issues.append((mode, w, h, errors))
                    self.shot(f"{mode}-layout-{w}x{h}", True)
            self.check()
        log(f"tested {len(VIEWPORTS)} viewports × {len(modes)} states; {len(issues)} failures")
        require(not issues, "layout defects found")

    def perf(self):
        def sample(label):
            details = self.page.evaluate("""async () => {
               const deltas=[];
               const start=await new Promise(requestAnimationFrame);
               let now=start;
               do {
                 const prev=now;
                 now=await new Promise(requestAnimationFrame);
                 deltas.push(now-prev);
               } while (now-start<5000);
               deltas.sort((a,b)=>a-b);
               return {fps:1000*deltas.length/(now-start),frames:deltas.length,
                 seconds:(now-start)/1000,p50:deltas[deltas.length>>1],
                 p95:deltas[Math.floor(.95*deltas.length)],max:deltas.at(-1)};
            }""")
            log(label, json.dumps(details))
            return details
        self.wait(650)
        measurements = {"garden": sample("garden")}
        self.scene("blank")
        self.pause(True)
        cam = Projection(self.page, 268, False)
        self.tap(cam.point(0, 0))
        self.click("#tool-planet")
        for ring, r in enumerate([80, 130, 185, 236]):
            n = [6, 8, 11, 14][ring]
            for i in range(n):
                a = 2 * math.pi * (i + .12 * ring) / n
                self.tap(cam.point(math.cos(a) * r, math.sin(a) * r))
        self.count(40)
        self.click("#tool-dust")
        ring = [cam.point(158 * math.cos(a * math.pi / 16), 158 * math.sin(a * math.pi / 16))
                for a in range(33)]
        painted = self.drag(ring[0], ring[-1], moves=ring[1:])
        require("640" in painted, "stress scenario needs the full 640-grain brush, saw " + painted)
        self.count(40)
        self.shot("stress")
        self.pause(False)
        self.wait(750)
        measurements["stress"] = sample("40 bodies and up to 640 grains")
        self.speed(8)
        measurements["warp"] = sample("8x stress scene")
        log("final HUD count", self.text("#objectCount"))
        (OUT / f"perf-{self.args.engine}-{self.mode}.json").write_text(json.dumps(measurements, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["chromium", "firefox", "webkit"], default="chromium")
    parser.add_argument("--source", choices=["content", "file"], default="content")
    parser.add_argument("--device", choices=["desktop", "phone", "both"], default="both")
    parser.add_argument("--suite", choices=["sandbox", "story", "layouts", "perf", "all"], default="all")
    parser.add_argument("--capture", action="store_true")
    parser.add_argument("--size", help="Override default size with WIDTHxHEIGHT")
    args = parser.parse_args()
    if args.engine != "chromium" and args.device != "desktop" and args.suite != "layouts":
        parser.error("Use Chromium for native CDP multi-touch or choose --device desktop")
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        binary = (os.environ.get("CHROMIUM") or shutil.which("chromium")) if args.engine == "chromium" else None
        browser = getattr(p, args.engine).launch(executable_path=binary, headless=True, timeout=30000)
        log(args.engine, browser.version, args.source, "browser offline")
        suites = ["sandbox", "story", "layouts", "perf"] if args.suite == "all" else [args.suite]
        try:
            for suite in suites:
                for device in (["phone", "desktop"] if args.device == "both" else [args.device]):
                    if suite == "layouts" and device == "phone" and args.device == "both":
                        continue
                    dims = (390, 844) if device == "phone" else (1440, 900)
                    if args.size:
                        dims = tuple(int(n) for n in args.size.lower().split("x"))
                    game = Play(browser, args, *dims, touch=device == "phone")
                    try:
                        getattr(game, suite)()
                        game.close()
                        log(suite, device, "ok, no browser errors or remote requests")
                    except Exception:
                        with contextlib.suppress(Exception):
                            game.shot("failed-" + suite, True)
                            log(game.errors)
                        raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
