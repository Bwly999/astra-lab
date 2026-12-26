"""Run real pointer/keyboard inputs against the exact compiled file.

A deterministic animation clock (only in this harness) makes the patrol phases
reproducible without modifying game state. See realtime.py for native frames.
Requires Playwright and a local Chromium or Playwright WebKit installation.
"""

from pathlib import Path
import argparse
import json
import math
import os
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LEVELS = json.loads((ROOT / "src" / "levels.json").read_text(encoding="utf-8"))
ROUTES = json.loads((ROOT / "tests" / "routes.json").read_text(encoding="utf-8"))
MEDALS = json.loads((ROOT / "tests" / "medals.json").read_text(encoding="utf-8"))
ORIGIN = "http://127.0.0.1:39156/offline.html"

# Playwright's utility world and native events are independent of this clock.
FRAME_CLOCK = """() => {
  let now = 1000, queue = [], seq = 0
  window.requestAnimationFrame = cb => { queue.push(cb); return ++seq }
  window.testFrames = ms => {
    const frame = delta => {
      now += delta
      const work = queue
      queue = []
      for (const callback of work) callback(now)
    }
    frame(0)
    while (ms > 0) {
      const dt = Math.min(ms, 100)
      frame(dt)
      ms -= dt
    }
  }
}"""


def launch(pw, engine):
    if engine == "webkit":
        return pw.webkit.launch(executable_path=os.environ.get("WEBKIT_BIN", pw.webkit.executable_path))
    return pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN") or shutil.which("chromium"))


class Device:
    def __init__(self, browser, args, width, height, touch, clock=True, storage=False):
        self.width, self.height, self.touch = width, height, touch
        self.clock = clock
        self.args = args
        self.errors = []
        self.touch_session = None
        self.requests = []
        self.expected_requests = [ORIGIN] if storage else []
        self.page = p = browser.new_page(
            viewport={"width": width, "height": height},
            has_touch=touch,
            is_mobile=touch,
            device_scale_factor=args.scale if touch else 1,
            offline=not storage,
            reduced_motion="reduce" if clock else "no-preference",
        )
        p.set_default_timeout(20000)
        p.on("pageerror", lambda err: self.errors.append(str(err)))
        p.on(
            "request",
            lambda req: self.requests.append(req.url) if not req.url.startswith("data:") else None,
        )
        p.on("console", lambda msg: self.errors.append(msg.text[:240]) if msg.type == "error" else None)
        html = args.file.read_text(encoding="utf-8")
        if storage:
            # WebKit fails top-level navigation with offline emulation even
            # for route.fulfill. Intercept every request before it can leave
            # the browser. Only the in-memory document may be loaded.
            p.route(
                "**/*",
                lambda route: route.fulfill(body=html, content_type="text/html; charset=utf-8")
                if route.request.url == ORIGIN
                else route.abort(),
            )
            if clock:
                p.add_init_script("(" + FRAME_CLOCK + ")()")
            p.goto(ORIGIN)
        else:
            if clock:
                p.evaluate(FRAME_CLOCK)
            p.set_content(html)
        p.wait_for_selector("#loading", state="hidden")
        if clock:
            self.frames(0)
        assert not self.errors, self.errors

    def close(self):
        if self.touch_session:
            self.touch_session.detach()
        self.page.close()
        assert not self.errors, self.errors
        assert self.requests == self.expected_requests, self.requests

    def frames(self, ms):
        if self.clock:
            self.page.evaluate("ms => window.testFrames(ms)", int(round(ms)))
        else:
            self.page.wait_for_timeout(ms)

    def tap(self, x, y):
        assert 0 <= x < self.width and 0 <= y < self.height, (x, y)
        if self.touch:
            self.page.touchscreen.tap(round(x), round(y))
        else:
            self.page.mouse.click(x, y)
        if self.clock:
            self.frames(0)

    def button(self, action, attr="do"):
        loc = self.page.locator(f'[data-{attr}="{action}"]:visible').first
        loc.wait_for(state="visible")
        bb = loc.bounding_box()
        if bb["y"] < 0 or bb["y"] + bb["height"] > self.height:
            loc.evaluate('el => el.scrollIntoView({block:"center"})')
            bb = loc.bounding_box()
        self.tap(bb["x"] + 0.5 * bb["width"], bb["y"] + 0.5 * bb["height"])

    def text(self, selector):
        return self.page.locator(selector).first.text_content().strip()

    def key(self, key):
        self.page.keyboard.press(key)
        if self.clock:
            self.frames(0)

    def pos(self, x, y, z, rect=None):
        rect = rect or self.page.locator("#field").bounding_box()
        w, h = rect["width"], rect["height"]
        unit = min(w / (13.16 if h > w * 0.93 and w < 760 else 13.62), h / 11.64)
        c = math.sqrt(3) * 0.5
        a = math.radians(38)
        return (
            rect["x"] + w / 2 + unit * (x * c + y * 0.5),
            rect["y"] + h / 2 + unit * (1.23 + math.sin(a) * (0.5 * x - c * y) - math.cos(a) * z),
        )

    def toy_pos(self, i, idx, wave=0):
        level = LEVELS[i]
        _, x, y = level["waves"][wave][idx]
        h = next(t[4] for t in level["tables"] if abs(t[0] - x) < t[2] / 2 and abs(t[1] - y) < t[3] / 2)
        return self.pos(x, y, h + 0.339)

    def toy(self, i, idx, wave=0):
        self.tap(*self.toy_pos(i, idx, wave))

    def box(self, i):
        self.tap(*self.pos(*LEVELS[i]["boxes"][0], 0.5))

    def deliver(self, i, toy, bin_id, wave):
        start = self.toy_pos(i, toy, wave)
        end = self.pos(*LEVELS[i]["boxes"][bin_id], 0.5)
        if self.touch:
            # Keep a single device and a stable primary contact across drags.
            # The compositor still coalesces touch moves on its own clock.
            if not self.touch_session:
                self.touch_session = self.page.context.new_cdp_session(self.page)
            mid = [(start[j] + end[j]) / 2 for j in range(2)]
            for kind, coords in [
                ("touchStart", start),
                ("touchMove", mid),
                ("touchMove", end),
                ("touchEnd", None),
            ]:
                pts = [dict(id=0, x=coords[0], y=coords[1])] if coords else []
                self.touch_session.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=pts))
                if kind == "touchMove":
                    self.page.wait_for_timeout(85)
        else:
            mouse = self.page.mouse
            mouse.move(*start)
            mouse.down()
            mouse.move(*end, steps=4)
            mouse.up()
        if self.clock:
            self.frames(0)

    def snap(self, name):
        output = self.args.shots
        if output:
            output.mkdir(exist_ok=True, parents=True)
            # The deterministic context already requests reduced motion.
            # Keep native compositor behavior during capture.
            self.page.screenshot(
                path=str(output / f"{self.args.engine}-{self.width}x{self.height}-{name}.png")
            )

    def state(self):
        return [self.text("#" + k) for k in ["count", "time", "score", "goal", "phase", "alert-value"]]

    def campaign(self, master=False):
        prefix = "gold-" if master else ""
        self.snap(prefix + "home")
        self.button("rooms")
        assert self.page.locator(".room-card").count() == len(LEVELS)
        self.snap("rooms")
        self.button("level-0")
        for i, route in enumerate(MEDALS if master else ROUTES):
            if i:
                self.button("next")
            assert self.text("#room-title") == LEVELS[i]["name"]
            t = 0
            wave = 0
            if not master:
                self.snap("start" + str(i + 1))
            for at, action in route:
                self.frames((at - t) * 1000)
                t = at
                if type(action) is int:
                    self.toy(i, action, wave)
                elif isinstance(action, list):
                    self.deliver(i, *action, wave)
                elif action == "box":
                    self.box(i)
                    if i == 5:
                        wave = 1
                elif self.touch:
                    self.button(action, "act")
                else:
                    self.key({"call": "q", "pose": "Shift"}[action])
            self.frames(2950)
            self.snap(prefix + "result" + str(i + 1))
            self.page.wait_for_timeout(45)
            print("room", i + 1, self.state(), " ".join(self.text("#panel").split())[:52], flush=True)
            assert self.page.locator("#panel.result:visible").count(), self.state()
            assert self.text("#panel-title") in ("捣蛋成功！", "全屋得手！")
            assert self.page.locator(".criteria .pass").count() == 3
            if master:
                assert "新金箱" in self.text(".gold-stamp")
                assert self.text(".result-stats .stat:last-child b") == "+8"
        assert self.text("#panel-title") == "全屋得手！"
        self.button("shop")
        self.snap("upgrades")
        self.button("upgrade-feet")
        assert "1/3" in self.text(".skill")
        self.button("close")
        self.button("home")
        assert self.text("#home-stars") == "18"
        assert self.text("[data-balance]") == ("45" if master else "33")
        if master:
            self.button("rooms")
            self.snap("cabinet")
            assert self.page.locator(".sticker.earned").count() == len(LEVELS)
            assert self.text(".awards") == "6/6"
            print("All six medals, 18 stars and one upgrade passed", flush=True)

    def other_modes(self):
        self.button("help")
        assert "捣蛋指南" in self.text("#panel-title")
        self.button("close")
        self.button("sound")
        assert self.page.locator("#home [data-do=sound]").get_attribute("aria-pressed") == "false"
        self.button("sound")
        self.button("start")
        self.button("call", "act")
        self.frames(900)
        self.button("swat", "act")
        self.frames(4100)
        assert self.text("#panel-title") == "被发现啦！", self.state()
        self.snap("caught")
        self.button("restart")
        assert self.text("#score") == "0"
        self.button("pose", "act")
        self.frames(1400)
        self.snap("sitting")
        self.button("pause")
        before = self.state()
        self.frames(5000)
        assert self.state() == before
        self.snap("pause")
        self.button("help")
        self.button("close")
        self.button("close")
        self.frames(1200)
        assert self.state() != before
        self.frames(64900)
        self.snap("timeout")
        assert self.text("#panel-title") == "时间到啦！"
        self.button("home")
        self.button("free")
        self.button("roam-1")
        self.box(1)
        self.frames(1780)
        assert self.text("#swat b") == "出来"
        self.snap("hiding")
        self.toy(1, 0)
        self.frames(3400)
        assert self.text("#count") == "1"
        self.button("refill")
        self.frames(500)
        self.toy(1, 0)
        self.frames(1100)
        assert self.text("#count") == "2"
        self.frames(65000)
        assert self.text("#time") == "不限时"
        assert self.page.locator("#shade:visible").count() == 0
        self.key("Escape")
        self.button("home")
        assert self.text("[data-balance]") == "0"
        assert self.text("#home-stars") == "0"
        print("Caught, timeout, pause, retry, free refills and box passed", flush=True)

    def controls(self):
        self.button("start")
        self.page.keyboard.down("d")
        self.frames(420)
        self.page.keyboard.up("d")
        self.frames(120)
        assert self.text("#time") != "00:00"
        self.key("Space")
        self.frames(1440)
        assert self.text("#count") == "1/4", self.state()
        self.key("Shift")
        self.frames(95)
        assert self.text("#pose b") == "起身"
        self.key("q")
        self.frames(75)
        assert self.page.locator("#meow").is_disabled()
        self.key("Escape")
        assert self.text("#panel-title") == "休息一会儿"
        self.key("Escape")
        self.key("r")
        assert self.text("#count") == "0/4"
        self.frames(5100)
        assert self.text("#time") == "01:05"
        bb = self.page.locator("#stick-pad").bounding_box()
        x, y = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
        mouse = self.page.mouse
        mouse.move(x, y)
        mouse.down()
        mouse.move(x + 35, y - 36, steps=4)
        self.frames(579)
        assert self.page.locator("#knob").evaluate('el=>el.style.transform.includes("translate")')
        mouse.up()
        self.frames(700)
        assert self.text("#time") == "01:04"
        self.page.evaluate("window.dispatchEvent(new Event('blur'))")
        assert self.text("#panel-title") == "休息一会儿"
        self.button("restart")
        assert self.text("#score") == "0"
        self.button("pause")
        self.button("home")
        print("Keyboard, pointer stick, delayed first input and auto-pause passed", flush=True)

    def multitouch(self):
        """Hold a joystick contact while a different finger acts on the right."""
        self.button("free")
        self.button("roam-0")
        session = self.page.context.new_cdp_session(self.page)

        def point(selector, idx, dx=0, dy=0):
            b = self.page.locator(selector).bounding_box()
            return dict(id=idx, x=b["x"] + b["width"] / 2 + dx, y=b["y"] + b["height"] / 2 + dy)

        def touch(kind, *contacts):
            session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": list(contacts)})
            # Touch moves can be coalesced on the compositor's native clock.
            if kind == "touchMove":
                self.page.wait_for_timeout(60)
            self.frames(20)

        knob = self.page.locator("#knob")
        stick = point("#stick-pad", 1, 22, -25)
        touch("touchStart", stick)
        start = knob.evaluate("el=>el.style.transform")
        assert start and "translate" in start
        tap = point("#swat", 2)
        touch("touchStart", stick, tap)
        self.frames(1550)
        assert self.text("#count") == "1", self.state()
        assert knob.evaluate("el=>el.style.transform") == start
        touch("touchMove", point("#stick-pad", 1, -32, 8), tap)
        assert knob.evaluate("el=>el.style.transform") != start
        touch("touchEnd")
        touch("touchStart", stick)
        pose = point("#pose", 2)
        touch("touchStart", stick, pose)
        self.frames(500)
        assert self.text("#pose b") == "起身"
        touch("touchMove", point("#stick-pad", 1, 23, -23), pose)
        assert self.text("#pose b") == "起身"
        touch("touchMove", point("#stick-pad", 1, -31, -11), pose)
        assert self.text("#pose b") == "装乖"
        touch("touchEnd")
        session.detach()
        print("Simultaneous joystick, swat, pose and redirection passed", flush=True)

    def aim(self):
        self.button("free")
        self.button("roam-0")
        start = self.toy_pos(0, 1)
        end = self.pos(*LEVELS[0]["boxes"][0], 0.5)
        session = self.page.context.new_cdp_session(self.page) if self.touch else None

        def drag(cancel=False):
            if self.touch:

                def touch(kind, point=None):
                    pts = [dict(id=1, x=point[0], y=point[1])] if point else []
                    session.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=pts))

                touch("touchStart", start)
                touch("touchMove", end)
                self.page.wait_for_timeout(65)
                self.frames(128)
                self.snap("aim-touch")
                assert "小黄鸭，进箱 +60 分" in self.text("#helper")
                touch("touchCancel" if cancel else "touchEnd")
            else:
                mouse = self.page.mouse
                mouse.move(*start)
                mouse.down()
                mouse.move(*end, steps=8)
                self.frames(128)
                self.snap("aim-mouse")
                assert "小黄鸭，进箱 +60 分" in self.text("#helper")
                mouse.up()

        if self.touch:
            drag(cancel=True)
            self.frames(1200)
            assert self.text("#score") == "0"
            assert "小黄鸭" not in self.text("#helper")
        drag()
        self.frames(1450)
        self.snap("throw")
        self.frames(1200)
        self.snap("basket")
        assert self.text("#score") == "160", self.state()
        assert "1 件" in self.text("#goal")
        self.box(0)
        self.frames(2300)
        assert self.text("#swat b") == "出来"
        assert self.page.locator("#pose").is_disabled()
        self.button("swat", "act")
        self.frames(1000)
        assert self.text("#swat b") == "拍一下"
        if session:
            session.detach()
        print(
            "Aimed swipe, box bonus and hiding in occupied box passed",
            "touch" if self.touch else "mouse",
            flush=True,
        )

    def storage(self):
        def reload_game():
            self.expected_requests.append(ORIGIN)
            self.page.reload()
            self.page.wait_for_selector("#loading", state="hidden")
            self.frames(0)

        self.button("start")
        t = 0
        for at, action in ROUTES[0]:
            self.frames((at - t) * 1000)
            if type(action) is int:
                self.toy(0, action)
            else:
                self.key("Shift")
            t = at
        self.frames(2000)
        self.button("shop")
        self.button("upgrade-cool")
        self.button("close")
        self.button("home")
        assert self.text("[data-balance]") == "3"
        reload_game()
        assert self.text("[data-balance]") == "3"
        assert self.text("#home-stars") == "3"
        self.button("start")
        assert self.text("#number") == "02"
        self.button("pause")
        self.button("rooms")
        self.button("level-0")
        t = 0
        for at, action in MEDALS[0]:
            self.frames((at - t) * 1000)
            if isinstance(action, list):
                self.deliver(0, *action, 0)
            else:
                self.key("Shift")
            t = at
        self.frames(2900)
        assert self.text(".result-stats .stat:last-child b") == "+5"
        self.button("home")
        self.button("sound")
        reload_game()
        assert self.text("[data-balance]") == "8"
        assert self.text("#home-stars") == "3"
        assert self.page.locator('#home [data-do="sound"]').get_attribute("aria-pressed") == "false"
        self.button("shop")
        assert "1/3" in self.page.locator(".skill").nth(1).text_content()
        self.button("close")
        self.button("rooms")
        assert self.text(".awards") == "1/6"
        assert self.page.locator(".sticker.earned").count() == 1
        print("Save, upgrade, gold, sound and two reloads passed at synthetic offline origin", flush=True)


def run(args):
    with sync_playwright() as pw:
        browser = launch(pw, args.engine)
        print(args.engine, browser.version, flush=True)
        checks = args.only or ["campaign", "controls", "other", "storage", "aim", "master"]
        if args.engine == "chromium" and not args.only:
            checks.extend(["multitouch", "aim-touch"])
        if "sizes" in checks:
            checks.remove("sizes")
            for width, height, touch in [
                (320, 568, True),
                (480, 320, True),
                (844, 390, True),
                (800, 600, False),
                (1024, 768, True),
            ]:
                print("Additional campaign at", width, height, flush=True)
                device = Device(browser, args, width, height, touch)
                try:
                    device.campaign(master=args.engine == "chromium" or not touch)
                finally:
                    device.close()
        for check in checks:
            phone = check in ["campaign", "other", "multitouch", "aim-touch"] or (
                check == "master" and args.engine == "chromium"
            )
            width, height = (390, 844) if phone else (1440, 900)
            device = Device(browser, args, width, height, phone, storage=check == "storage")
            try:
                if check == "campaign":
                    device.campaign()
                elif check == "master":
                    device.campaign(master=True)
                elif check == "other":
                    device.other_modes()
                elif check == "controls":
                    device.controls()
                elif check == "multitouch":
                    device.multitouch()
                elif check in ["aim", "aim-touch"]:
                    device.aim()
                elif check == "storage":
                    device.storage()
                else:
                    raise ValueError(check)
            except Exception:
                print("Browser errors:", device.errors, flush=True)
                device.snap("failure")
                raise
            finally:
                device.close()
        browser.close()


def parser():
    cli = argparse.ArgumentParser()
    cli.add_argument("--file", type=Path, default=ROOT / "dist" / "猫猫大盗.html")
    cli.add_argument("--shots", type=Path)
    cli.add_argument("--scale", type=float, default=2)
    cli.add_argument("--engine", choices=["chromium", "webkit"], default="chromium")
    cli.add_argument("--only", nargs="+")
    return cli


if __name__ == "__main__":
    run(parser().parse_args())
