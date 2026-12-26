"""End-to-end checks for the distributed file. No server and no external resources."""

import argparse
import json
import os
import shutil
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--file", type=Path, default=ROOT / "Spellforge.html")
parser.add_argument("--capture", type=Path, default=ROOT / "build" / "qa")
parser.add_argument(
    "--case",
    choices=["all", "desktop", "mobile", "guests", "paper", "sizes", "fallback"],
    default="all",
)
args = parser.parse_args()
args.capture.mkdir(exist_ok=True, parents=True)
errors, external, checks = [], [], []


def check(label, value):
    assert value, label
    checks.append(label)
    print("✓", label, flush=True)


def shot(page, name):
    if name in (
        "garden",
        "phone",
        "storm",
        "maker",
        "finale",
        "shadow",
        "book",
        "atlas",
        "whale",
        "guests",
        "tower",
        "tree",
    ):
        page.screenshot(
            path=args.capture / (name + ".jpg"),
            type="jpeg",
            quality=91,
            animations="disabled",
            timeout=60000,
        )
    else:
        page.screenshot(path=args.capture / (name + ".png"), animations="disabled", timeout=60000)


def wait_won(page):
    page.locator("body[data-won=true]").wait_for(state="attached", timeout=60000)


def current(page):
    return int(page.locator("body").get_attribute("data-level"))


def start(browser, url, size, touch=False, scale=1):
    w, h = size
    context = browser.new_context(
        viewport={"width": w, "height": h},
        offline=True,
        has_touch=touch,
        is_mobile=touch,
        device_scale_factor=scale,
        locale="zh-CN",
        reduced_motion="no-preference",
    )
    page = context.new_page()
    # The isolated page starts offline, with a redundant explicit network block.
    network = context.new_cdp_session(page)
    network.send("Network.enable")
    network.send(
        "Network.emulateNetworkConditions",
        {"offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0},
    )
    page.on("websocket", lambda ws: external.append(ws.url[:100]))
    context.route("http://**", lambda route: route.abort("internetdisconnected"))
    context.route("https://**", lambda route: route.abort("internetdisconnected"))
    page.set_default_timeout(60000)
    page.on("console", lambda msg: errors.append(msg.text[:500]) if msg.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)[:500]))
    page.on(
        "request",
        lambda r: (
            external.append(r.url[:100])
            if r.url.startswith(("http:", "https:", "ws:", "wss:"))
            else None
        ),
    )
    page.goto(url)
    page.locator("body[data-ready]").wait_for(state="attached")
    page.wait_for_timeout(400)
    print("entry", page.url[:9], "navigator.onLine", page.evaluate("navigator.onLine"), flush=True)
    check("file offline " + str(size), page.url.startswith("file:") and not external)
    check(
        "all visible text has fonts",
        page.evaluate(
            "()=>document.fonts.check('700 22px Cloud') && document.fonts.check('700 18px Ember')"
        ),
    )
    return context, page


def cast(page, text):
    page.locator("#spell").fill(text)
    page.locator("#spell").press("Enter")


def contains(page, selector, text):
    return text in page.locator(selector).inner_text()


def fits(page):
    return page.evaluate("""()=>{
      const selectors=['#map','#free','#options','#book','#cast','#reset','#title','#spell','#hint','#quicks'];
      const boxes=selectors.map(id=>[id,document.querySelector(id).getBoundingClientRect()]);
      return boxes.filter(([id,r])=>r.width<1 || r.x < -2 || r.y < -2 || r.right > innerWidth+2 || r.bottom > innerHeight+2)
                  .map(([id,r])=>[id,r.x,r.y,r.width,r.height]);
    }""")


def desktop(browser, url):
    ctx, p = start(browser, url, (1280, 800))
    check("desktop WebGL", p.locator("body").get_attribute("data-ready") == "3d")
    shot(p, "garden")
    p.locator("#spell").fill("重力反转 + <script>alert(1)</script>")
    p.locator("#cast").click()
    check(
        "invalid batch is rejected",
        contains(p, "#parse", "第 2 节") and contains(p, "#moves", "0 笔"),
    )
    p.locator("#clear").click()
    p.locator("#spell").fill("重力每十秒反转一次 + 影子会变成实体")
    check(
        "live grammar preview",
        contains(p, "#parse", "每10秒") and contains(p, "#parse", "影子实体"),
    )
    p.locator("#cast").click()
    p.locator("#state").click()
    check(
        "visible world rule summary",
        contains(p, "#paper", "实体影子") and contains(p, "#paper", "每10秒"),
    )
    p.locator("#close").click()
    p.locator("#undo").click()
    check("undo reverts the whole incantation", contains(p, "#moves", "0 笔"))
    p.locator("#quicks .featured").click()
    wait_won(p)
    check("one tap first gold seal", contains(p, "#result", "金印"))
    shot(p, "seal")
    p.locator("#next").click()
    check("next garden", current(p) == 1)
    p.locator("#book").click()
    p.locator(".tabs").get_by_text("造物").click()
    p.locator('[data-cmd="蓝星 透明"]').click()
    p.locator(".tabs").get_by_text("天地").click()
    p.locator('[data-cmd="重力向上"]').click()
    check("compose in spellbook", contains(p, "#draft", "蓝星 透明 + 重力向上"))
    shot(p, "book")
    p.locator("#panel-foot .gold").click()
    wait_won(p)
    check("glass bypass solved via book", contains(p, "#result", "2 笔"))
    p.locator("#map").click()
    shot(p, "atlas")
    p.locator('[data-level="9"]').click()
    cast(p, "solid shadows + red up")
    wait_won(p)
    check("kinematic shadows push a star through the blue gate", current(p) == 9)
    shot(p, "shadow")
    p.locator("#share").click()
    out = p.locator("textarea[readonly]").input_value()
    check("export portable letter", out.startswith("SF1."))
    p.get_by_role("button", name="收藏", exact=True).click()
    p.locator("textarea:not([readonly])").fill("SF1.123")
    p.get_by_text("读取并重演", exact=True).click()
    check("untrusted recording does not auto execute", p.locator("#panel .note.bad").is_visible())
    p.locator("textarea:not([readonly])").fill(out)
    p.get_by_text("读取并重演", exact=True).click()
    wait_won(p)
    check("replayed letter reaches same objective", current(p) == 9)
    p.locator("#free").click()
    p.locator("#hint").click()
    p.get_by_label("星庭种子", exact=True).fill("915")
    p.get_by_text("进入沙盒", exact=True).click()
    check("custom seed sandbox", current(p) == 12 and contains(p, "#chapter", "915"))
    cast(p, "镜像 + 旋风 + 每1.6秒 重力反转 + 每1秒 变色 + 高弹")
    p.wait_for_timeout(1970)
    shot(p, "storm")
    p.locator("#state").click()
    check(
        "mirrored bodies + running triggers",
        contains(p, "#paper", "星灵 · 12 / 24") and contains(p, "#paper", "连锁 · 2 / 12"),
    )
    p.locator("#close").click()
    p.locator("#pause").click()
    check("pause", contains(p, "#tempo", "暂停"))
    p.locator("#pause").click()
    p.locator("#free").click()
    check(
        "sandbox does not discard the puzzle",
        current(p) == 9 and p.locator("body").get_attribute("data-won") == "true",
    )
    p.reload()
    p.locator("body[data-ready]").wait_for(state="attached")
    p.locator("#map").click()
    check("progress survives local reload", p.locator(".level.won").count() >= 3)
    ctx.close()


def mobile(browser, url):
    ctx, p = start(browser, url, (390, 844), True, 2)
    check("mobile layout fits", not fits(p))
    check("mobile WebGL", p.locator("body").get_attribute("data-ready") == "3d")
    shot(p, "phone")
    p.touchscreen.tap(195, 433)
    p.locator("#tray").wait_for()
    check("finger selects red star", contains(p, "#tray", "#1 红星"))
    p.locator("#tray").get_by_text("变色").tap()
    p.locator("#undo").tap()
    cdp = ctx.new_cdp_session(p)

    def pointer(kind, points):
        cdp.send(
            "Input.dispatchTouchEvent",
            {
                "type": kind,
                "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)],
            },
        )

    pointer("touchStart", [(195, 435)])
    for y in [425, 410, 384, 361, 335, 304]:
        pointer("touchMove", [(195, y)])
    p.wait_for_timeout(120)
    shot(p, "aim")
    pointer("touchEnd", [])
    wait_won(p)
    check("touch fling solves first garden", contains(p, "#moves", "1 笔"))
    p.locator("#next").tap()
    p.locator("#quicks").get_by_text("蓝星上浮").tap()
    p.wait_for_timeout(1300)
    check("glass blocks the first attempt", p.locator("body").get_attribute("data-won") == "false")
    p.locator("#quicks").get_by_text("蓝星透明").tap()
    wait_won(p)
    check("touch spell solves glass", current(p) == 1)
    p.locator("#map").tap()
    p.locator('[data-level="4"]').tap()
    p.locator("#spell").tap()
    p.locator("#spell").fill("影子会变成实体 + 重力反转")
    p.locator("#cast").tap()
    wait_won(p)
    check("mobile Chinese composition", current(p) == 4)
    p.locator("#reset").tap()
    pointer("touchStart", [(105, 465), (290, 465)])
    pointer("touchMove", [(75, 465), (330, 465)])
    pointer("touchEnd", [])
    pointer("touchStart", [(240, 520)])
    for x in [222, 200, 175, 141]:
        pointer("touchMove", [(x, 535)])
    pointer("touchEnd", [])
    p.wait_for_timeout(300)
    shot(p, "orbit")
    p.locator("#center").tap()
    p.locator("#options").tap()
    p.locator("#paper .line").filter(has_text="星笺与回放").tap()
    check("share available through mobile menu", p.locator("textarea[readonly]").is_visible())
    p.locator("#close").tap()
    p.locator("#book").tap()
    p.locator(".tabs").get_by_text("连锁").tap()
    shot(p, "phone-book")
    p.locator("#close").tap()
    p.locator("#free").tap()
    p.get_by_role("button", name="造庭", exact=True).tap()
    board = p.locator(".makerBoard")
    board.scroll_into_view_if_needed()
    box = board.bounding_box()
    # Place a red ring at (x=0,z=1.5), vertically above the initial star.
    p.touchscreen.tap(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.65)
    check("editor accepts a finger placement", contains(p, ".tabletop .note", "星环 1/6"))
    shot(p, "maker")
    p.get_by_role("button", name="进入试玩", exact=True).tap()
    check("custom garden is live", contains(p, "#title", "手作星庭"))
    cast(p, "flip")
    wait_won(p)
    p.locator("#options").tap()
    p.locator("#paper .line").filter(has_text="星笺与回放").tap()
    answer = p.locator("textarea[readonly]").input_value()
    p.get_by_text("只含谜面", exact=True).tap()
    puzzle = p.locator("textarea[readonly]").input_value()
    check("blank custom puzzle omits the solution", len(puzzle) < len(answer))
    p.locator("textarea:not([readonly])").fill(puzzle)
    p.get_by_text("读取并重演", exact=True).tap()
    check(
        "blank custom letter restores the board",
        contains(p, "#title", "手作星庭") and contains(p, "#moves", "0 笔"),
    )
    ctx.close()


def paper(browser, url):
    ctx, p = start(browser, url + "?paper", (960, 620))
    check("software path selected", p.locator("body").get_attribute("data-ready") == "paper")
    shot(p, "paper")
    solutions = [
        "重力反转",
        "蓝星透明 + 蓝星上浮",
        "红星变蓝 + 向东",
        "镜像 + 金星上浮",
        "影子实体 + 重力反转",
        "触顶时 变蓝 + 触顶时重力反转 + 重力反转",
        "on bump paint gold + attract",
        "每1.5秒 重力反转 + 入环时 变色",
        "蓝星透明 + 镜像 + 蓝星上浮",
        "影子实体 + 红星上浮",
        "入环时 向东 + 触顶时 变蓝 + 重力反转",
        "透明 + 触顶时 变蓝 + 每1.5秒 重力反转 + 影子实体",
    ]
    for i, spell in enumerate(solutions):
        check("garden " + str(i + 1) + " ready", current(p) == i)
        cast(p, spell)
        wait_won(p)
        check("garden " + str(i + 1) + " at par", contains(p, "#result", "金印"))
        if i == 11:
            shot(p, "finale")
        p.locator("#next").click()
    check("atlas complete", p.locator("#panel .won").count() == 12)
    ctx.close()


def guests(browser, url):
    ctx, p = start(browser, url, (1280, 800))
    for name, title, x, y, spell in [
        ("tree", "叶落三色", 415, 156, "触顶时 影遁 + 入环时 变色 + 重力反转"),
        ("tower", "时钟方阵", 834, 211, "on gate turn right + on gate cycle + east"),
        ("whale", "双鲸逐月", 162, 279, "变色 + 透明 + 镜像 + 影子实体 + 重力反转"),
    ]:
        p.mouse.click(x, y)
        reveal = p.get_by_role("button", name="查看来信", exact=True)
        reveal.wait_for()
        if name == "whale":
            p.wait_for_timeout(6500)
            check("invitation waits for a slower reader", reveal.is_visible())
        reveal.click()
        check("found " + name, contains(p, "#paper", title))
        p.locator("#paper .line").filter(has_text=title).click()
        check("opened " + name, contains(p, "#title", title))
        shot(p, name)
        cast(p, spell)
        wait_won(p)
        check("guest gold " + name, contains(p, "#result", "金印"))
        p.locator("#next").click()
        check("guest score " + name, contains(p, "#paper", title + "」 · 金印 · "))
        p.locator("#close").click()
        p.locator("#free").click()
    p.reload()
    p.locator("body[data-ready]").wait_for(state="attached")
    p.locator("#map").click()
    p.locator("#paper .line").filter(has_text="林间访客").click()
    check("guest discoveries and medals persist", contains(p, "#paper", "来信金印 3 / 3"))
    shot(p, "guests")
    p.locator("#close").click()
    cast(p, "镜像 + 重力向上")
    wait_won(p)
    check("before GPU context loss", p.locator("body").get_attribute("data-ready") == "3d")
    p.locator("#options").click()
    switch = p.locator("#paper .line").filter(has_text="纸绘模式")
    switch.click()
    check("manual switch to paper", p.locator("body").get_attribute("data-ready") == "paper")
    switch.click()
    p.locator("#close").click()
    check(
        "manual return preserves score",
        p.locator("body").get_attribute("data-ready") == "3d" and contains(p, "#result", "2 笔"),
    )
    loss = p.evaluate("""()=>{
      const ext = document.querySelector('#gl').getContext('webgl2').getExtension('WEBGL_lose_context')
      if(!ext) return false
      ext.loseContext()
      return true
    }""")
    check("GPU context loss injected", loss)
    p.locator('body[data-ready="paper"]').wait_for(state="attached")
    check("context loss preserves score", contains(p, "#result", "2 笔"))
    p.locator("#next").click()
    cast(p, "blue ghost + blue up")
    wait_won(p)
    check("playable after context loss", current(p) == 1)
    ctx.close()


def fallback(browser, url):
    ctx, p = start(browser, url, (390, 844), True, 2)
    check(
        "WebGL disabled at launch",
        p.evaluate("!document.createElement('canvas').getContext('webgl2')"),
    )
    check("automatic software fallback", p.locator("body").get_attribute("data-ready") == "paper")
    p.locator("#quicks .featured").tap()
    wait_won(p)
    check("touch playable with WebGL disabled", contains(p, "#result", "金印"))
    ctx.close()


def sizes(browser, url):
    ctx, p = start(browser, url + "?paper", (320, 568), True)
    for w, h in [
        (320, 568),
        (360, 640),
        (375, 667),
        (430, 932),
        (768, 1024),
        (820, 720),
        (844, 390),
        (915, 412),
        (1024, 768),
        (1366, 768),
        (1440, 900),
        (1920, 1080),
    ]:
        p.set_viewport_size({"width": w, "height": h})
        for _ in range(40):
            p.wait_for_timeout(150)
            aspect = p.locator("#fx").evaluate("(el)=>el.width/el.height")
            if abs(aspect - w / h) < 0.01:
                break
        assert abs(aspect - w / h) < 0.01, (aspect, w, h)
        bad = fits(p)
        check("layout " + str((w, h)) + " " + str(bad), not bad)
        if w in [320, 360, 768, 820, 844, 1024]:
            shot(p, "size-" + str(w))
    ctx.close()


def run():
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        target = Path(temp) / "咒语工坊 Spellforge.html"
        shutil.copyfile(args.file, target)
        url = target.as_uri()
        exe = os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH") or None
        browser = pw.chromium.launch(
            executable_path=exe,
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
            for name, fn in [
                ("desktop", desktop),
                ("mobile", mobile),
                ("guests", guests),
                ("paper", paper),
                ("sizes", sizes),
            ]:
                if args.case in [name, "all"]:
                    fn(browser, url)
        finally:
            browser.close()
        if args.case in ["fallback", "all"]:
            browser = pw.chromium.launch(
                executable_path=exe,
                args=[
                    "--disable-webgl",
                    "--disable-dev-shm-usage",
                    "--disable-accelerated-2d-canvas",
                    "--host-resolver-rules=MAP * ~NOTFOUND",
                ],
            )
            try:
                fallback(browser, url)
            finally:
                browser.close()
    check("no HTTP or WebSocket requests " + str(external), not external)
    check("no browser errors " + str(errors), not errors)
    data = {"case": args.case, "checks": checks, "errors": errors, "external": external}
    (args.capture / ("results-" + args.case + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, indent=2)
    )
    print(len(checks), "passed")


if __name__ == "__main__":
    run()
