"""Offline Chromium exercises. Use the actual pointer/touch dispatch paths.
The test build only exposes a read-only-by-convention handle for assertions.
The release build is also exercised without any such handle.
"""

from pathlib import Path
from time import perf_counter
from statistics import median
from playwright.sync_api import sync_playwright
import argparse
import json
import os
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from build import build, OUTPUT  # noqa: E402

OUT = ROOT / ".test-output"
OUT.mkdir(exist_ok=True)
SIZES = [
    (320, 568),
    (360, 800),
    (393, 852),
    (430, 932),
    (768, 1024),
    (844, 390),
    (568, 320),
    (1024, 768),
    (1366, 820),
    (1920, 1080),
]
GOLD_PATHS = [[0], [10], [12], [0, 10], [2], [1, 9], [1, 13]]


def save(page, name):
    page.screenshot(path=OUT / (name + ".png"), animations="allow")


def aim(page, index):
    x, y = page.evaluate(
        """i=>{
       const a=__lab,p=a.session.world.toys[i];
       if (!p?.alive) throw new Error('test target gone '+i);
       return a.cam.project(p.x,p.y,.63);
    }""",
        index,
    )
    return round(x), round(y)


def position(page, x, y):
    return page.evaluate("v=>__lab.cam.project(v[0],v[1],.63)", [x, y])


def touch_target(page, index):
    x, y = aim(page, index)
    page.touchscreen.tap(x, y)
    return x, y


def touch_series(page, steps, interval=18):
    session = page.context.new_cdp_session(page)
    for i, step in enumerate(steps):
        pts = [
            {"x": float(x), "y": float(y), "id": j, "radiusX": 3, "radiusY": 3}
            for j, (x, y) in enumerate(step)
        ]
        session.send(
            "Input.dispatchTouchEvent",
            {"type": "touchStart" if i == 0 else "touchMove", "touchPoints": pts},
        )
        page.wait_for_timeout(interval)
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    session.detach()


def snapshot(page):
    return page.evaluate("""()=>{const a=__lab,g=a.session;
      return {mode:a.mode,panel:a.panel,stage:a.stage,quality:a.quality,step:g.clock,score:g.score,
       actions:g.steps,won:g.won,stars:a.prefs.stars,active:g.active,board:a.work.blocks.length,
       camera:a.cam.zoom,rest:g.world.resting};}""")


def pose(page):
    return page.evaluate("""()=>{const g=__lab.session;
      return JSON.stringify([g.world.snapshot(),g.steps,g.score,g.clock,g.won,g.best]);}""")


def game_page(browser, src, w=393, h=852, dpr=2, touch=True, origin=False):
    ctx = browser.new_context(
        viewport={"width": w, "height": h},
        device_scale_factor=dpr,
        is_mobile=touch,
        has_touch=touch,
        locale="zh-CN",
    )
    ctx.set_offline(True)
    page = ctx.new_page()
    page.set_default_timeout(6000)
    page.errors = []
    page.calls = []
    page.on("pageerror", lambda e: page.errors.append(str(e)[:250]))
    page.on(
        "console", lambda m: page.errors.append(m.text[:90] + m.text[-130:]) if m.type == "error" else None
    )
    page.on(
        "request",
        lambda r: page.calls.append(r.url[:120])
        if r.url.startswith(("http:", "https:", "ws:", "wss:"))
        else None,
    )
    if origin:
        # Mock only the first document with an in-memory origin for storage.
        # The browser stays offline throughout this test.
        page.route(
            "https://toy.invalid/",
            lambda route: route.fulfill(body=src, content_type="text/html; charset=utf-8"),
        )
        page.goto("https://toy.invalid/")
    else:
        page.set_content(src)
    page.wait_for_selector("#boot", state="hidden")
    return page


def close(page, origin=False):
    page.context.close()
    assert not page.errors, page.errors
    assert not page.calls or origin and all(uri == "https://toy.invalid/" for uri in page.calls), page.calls


def stages(browser, src):
    page = game_page(browser, src)
    record = []
    for i, path in enumerate(GOLD_PATHS):
        if i > 0:
            page.locator("#dialog [data-action=next]").tap()
        assert snapshot(page)["stage"] == i
        page.wait_for_timeout(80)
        save(page, "stage-" + str(i + 1))
        taps = []
        for j, index in enumerate(path):
            if j > 0:
                page.wait_for_function("()=>__lab.session.world.resting", timeout=18000)
            taps.append(touch_target(page, index))
            assert snapshot(page)["actions"] == j + 1, (i, j, taps, snapshot(page))
            if i == 0:
                page.wait_for_timeout(365)
                save(page, "clock-chain")
        page.wait_for_function("()=>__lab.panel==='win'", timeout=12000)
        page.wait_for_timeout(240)
        s = snapshot(page)
        assert s["won"] == s["stars"][i] == 3, (s, taps)
        print(
            "stage",
            i + 1,
            "score",
            s["score"],
            "moves",
            s["actions"],
            "stars",
            s["won"],
            "at",
            taps,
            flush=True,
        )
        record.append(
            {"stage": i + 1, "score": s["score"], "moves": s["actions"], "stars": s["won"], "taps": taps}
        )
        if i == 0:
            save(page, "victory")
            before = pose(page)
            page.locator("#dialog [data-action=replay]").tap()
            page.wait_for_timeout(470)
            assert snapshot(page)["mode"] == "replay"
            page.locator("#run").tap()
            assert not page.evaluate("__lab.replay.playing")
            bar = page.locator("#scrub").bounding_box()
            page.touchscreen.tap(bar["x"] + bar["width"] * 0.4, bar["y"] + bar["height"] / 2)
            page.wait_for_timeout(80)
            assert 0.25 < page.evaluate("__lab.replay.time/__lab.session.length") < 0.6
            page.locator("#speed").tap()
            assert page.locator("#speed").inner_text() == "0.25×"
            save(page, "slow-replay")
            page.locator("[data-action=exitReplay]").tap()
            assert snapshot(page)["panel"] == "win"
            assert pose(page) == before
    page.locator("#dialog [data-action=next]").tap()
    assert snapshot(page)["panel"] == "levels"
    assert sum(snapshot(page)["stars"]) == 21
    page.wait_for_timeout(200)
    save(page, "finished-map")
    close(page)
    return record


def gestures(browser, src):
    page = game_page(browser, src)
    base = pose(page)
    # A two-finger pinch that starts on the clock must not count as a move.
    x, y = aim(page, 23)
    touch_series(page, [[(x - i, y), (x + 80 + i, y)] for i in range(0, 49, 6)])
    assert snapshot(page)["camera"] > 1.5 and pose(page) == base
    page.locator("#camera").tap()
    page.locator("#zoom [data-action=home]").tap()
    assert snapshot(page)["camera"] == 1
    x, y = aim(page, 23)
    touch_series(page, [[(x + 4 * i, y - 3.1 * i)] for i in range(22)])
    page.wait_for_timeout(180)
    s = snapshot(page)
    assert s["actions"] == 1 and s["score"] >= 100, s
    assert page.evaluate("Math.abs(__lab.session.world.toys[23].x)>0.35")
    save(page, "drag")
    page.locator("#pause").tap()
    assert snapshot(page)["panel"] == "pause"
    paused = pose(page)
    page.wait_for_timeout(400)
    assert pose(page) == paused
    page.locator("#dialog [data-action=help]").tap()
    page.locator("#dialog .x").tap()
    assert snapshot(page)["panel"] == "pause" and pose(page) == paused
    page.locator("#dialog [data-action=resume]").tap()
    page.wait_for_timeout(180)
    assert pose(page) != paused
    page.locator("#undo").tap()
    assert pose(page) == base
    page.locator("#sound").tap()
    assert page.locator("#sound").get_attribute("aria-pressed") == "false"
    touch_target(page, 25)
    page.wait_for_timeout(160)
    assert snapshot(page)["actions"] == 1
    page.locator("#reset").tap()
    assert pose(page) == base
    for _ in range(6):
        touch_target(page, 25)
        page.locator("#reset").tap()
        assert pose(page) == base
    close(page)
    return s


def workshop(browser, src):
    page = game_page(browser, src, origin=True)
    assert page.evaluate("__lab.canStore")
    page.locator("#edit").tap()
    assert snapshot(page)["mode"] == "edit"

    def put(x, y):
        page.touchscreen.tap(*position(page, x, y))
        page.wait_for_timeout(50)

    def tool(selector):
        page.locator("#studio " + selector).tap()

    put(-1, 0.5)
    put(1, 0.5)
    assert snapshot(page)["board"] == 2
    tool("[data-action=rotate]")
    put(0, 2)
    assert page.evaluate("__lab.work.blocks[2].angle") > 1
    tool("[data-action=rotate]")
    tool('[data-action=brush][data-value="3"]')
    tool('[data-action=color][data-value="sun"]')
    put(-1, 1.5)
    assert snapshot(page)["board"] == 4
    # Occupied cells cannot silently replace a neighbour.
    put(0.5, 2)
    assert snapshot(page)["board"] == 4
    tool('[data-action=brush][data-value="9"]')
    put(0, 4)
    assert snapshot(page)["board"] == 5
    tool('[data-action=color][data-value="blue"]')
    put(0, 4)
    assert page.evaluate("__lab.work.blocks[4].color") == "blue"
    tool('[data-action=brush][data-value="4"]')
    put(2, 6.5)
    touch_series(page, [[position(page, 2 - i / 8, 6.5 + i / 24)] for i in range(17)])
    assert page.evaluate("__lab.work.blocks[5].x") == 0
    tool("[data-action=erase]")
    put(0, 7)
    assert snapshot(page)["board"] == 5
    tool("[data-action=undo]")
    assert snapshot(page)["board"] == 6
    tool("[data-action=redo]")
    assert snapshot(page)["board"] == 5
    tool("[data-action=undo]")
    tool("[data-action=erase]")
    save(page, "workshop")
    design = page.evaluate("__lab.work.serialize()")
    tool("#test")
    page.wait_for_timeout(400)
    assert snapshot(page)["mode"] == "free" and snapshot(page)["score"] >= 100
    save(page, "freeplay")
    page.locator("#edit").tap()
    assert design == page.evaluate("__lab.work.serialize()")
    tool("[data-action=clear]")
    page.locator("[data-action=clearYes]").tap()
    page.wait_for_function('()=>document.querySelector("#test").disabled')
    assert snapshot(page)["board"] == 0 and page.locator("#test").is_disabled()
    tool("[data-action=undo]")
    assert design == page.evaluate("__lab.work.serialize()")
    page.reload()
    page.wait_for_selector("#boot", state="hidden")
    assert design == page.evaluate("__lab.work.serialize()")
    close(page, origin=True)
    return design


def desktop(browser, src):
    page = game_page(browser, src, 1366, 820, 1, False)
    start = pose(page)
    x, y = aim(page, 24)
    page.mouse.move(x, y)
    page.mouse.wheel(0, -185)
    page.wait_for_timeout(120)
    assert snapshot(page)["camera"] > 1.1
    page.keyboard.press("f")
    assert snapshot(page)["camera"] == 1
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 200, y + 40, steps=13)
    page.mouse.up()
    page.wait_for_timeout(190)
    assert snapshot(page)["actions"] == 1
    page.keyboard.press("Space")
    assert snapshot(page)["panel"] == "pause"
    page.keyboard.press("Space")
    assert snapshot(page)["panel"] == ""
    page.keyboard.press("Space")
    page.keyboard.press("Shift+Tab")
    assert page.evaluate("document.activeElement.dataset.action") == "quality"
    page.keyboard.press("Escape")
    page.keyboard.press("r")
    assert pose(page) == start
    page.mouse.click(*aim(page, 0))
    page.wait_for_timeout(240)
    page.keyboard.press("v")
    assert snapshot(page)["mode"] == "replay"
    page.keyboard.press("Escape")
    assert snapshot(page)["mode"] == "play"
    page.keyboard.press("r")
    page.locator("#choose").click()
    page.locator('[data-action=stage][data-value="5"]').click()
    assert snapshot(page)["stage"] == 5
    page.wait_for_timeout(200)
    save(page, "rocket-desktop")
    # Both real WebGL and cached geometry paths should render and swap
    # without disturbing the live board.
    state = pose(page)
    page.locator("#pause").click()
    for _ in range(3):
        page.locator("#dialog [data-action=quality]").click()
        if page.evaluate("__lab.quality") == "gl":
            break
    assert page.evaluate("__lab.quality") == "gl"
    page.locator("#dialog [data-action=resume]").click()
    assert pose(page) == state
    page.wait_for_timeout(350)
    assert page.evaluate("__lab.renderer.gl.getError()") == 0
    save(page, "webgl-rocket")
    page.mouse.click(*aim(page, 1))
    page.wait_for_timeout(420)
    assert snapshot(page)["score"] > 0
    page.locator("#pause").click()
    paused = pose(page)
    page.evaluate("__lab.renderer.gl.getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function("()=>__lab.quality==='cache'")
    assert pose(page) == paused
    assert "当前轻量" in page.locator("#dialog [data-action=quality]").inner_text()
    page.locator("#dialog [data-action=quality]").click()
    page.locator("#dialog [data-action=reset]").click()
    assert pose(page) == state
    s = snapshot(page)
    close(page)
    return s


def sizes(browser, src):
    result = []
    page = game_page(browser, src, 320, 568, 1)
    for w, h in SIZES:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(145)
        data = page.evaluate("""()=>{
          const a=__lab;
          const rect = e=>e.getBoundingClientRect();
          let failures=[];
          const seen=e=>rect(e).width>0 && rect(e).height>0;
          for(const el of document.querySelectorAll('#game button, #mission, #budget, #tip, #score, #turns')){
            if(!seen(el))continue;
            let r=rect(el);
            if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1) failures.push([el.id,r.x,r.y,r.right,r.bottom]);
          }
          for(const p of a.session.world.toys) {
            const [x,y]=a.cam.project(p.x,p.y,.63);
            const hit=document.elementFromPoint(x,y);
            if(hit!==a.input) failures.push([p.id,x,y,hit?.id]);
          }
          return {issues:failures,unit:a.cam.unit};
        }""")
        if data["issues"]:
            save(page, f"issue-{w}-{h}")
        assert not data["issues"], (w, h, data)
        save(page, f"view-{w}-{h}")
        result.append([w, h, round(data["unit"], 2)])
    close(page)
    return result


def reachability(browser, src):
    """Check the centre of every starting toy and grid cell against the real DOM."""
    windows = SIZES + [
        (400, 352),
        (600, 560),
        (747, 690),
        (500, 375),
        (620, 380),
        (825, 551),
        (900, 610),
        (452, 455),
        (320, 480),
        (280, 653),
        (770, 768),
        (920, 600),
        (653, 280),
        (875, 530),
        (632, 380),
        (720, 517),
        (375, 375),
        (360, 328),
        (280, 460),
        (551, 535),
    ]
    page = game_page(browser, src, 393, 852, 1)
    page.evaluate("document.fonts.ready")
    targets = 0
    for stage in range(8):
        if stage == 7:
            page.locator("#edit").tap()
        elif stage:
            page.locator("#choose").tap()
            page.locator(f'[data-action=stage][data-value="{stage}"]').tap()
        for w, h in windows:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_function("([w,h])=>__lab.cam.w===w&&__lab.cam.h===h", arg=[w, h])
            result = page.evaluate("""()=>{
                const a=__lab, bad=[];
                let count=0;
                const verify=(i,x,y)=>{
                    const [u,v]=a.cam.project(x,y,.63), e=document.elementFromPoint(u,v);
                    if(e!==a.input)bad.push([i,e?.id||e?.tagName,Math.round(u),Math.round(v)]);
                    count++;
                };
                if(a.mode==='edit'){
                    for(let x=-5.5;x<6;x++)for(let y=.5;y<14;y++)verify([x,y],x,y);
                }else{
                    for(const p of a.session.world.toys)verify(p.id,p.x,p.y);
                }
                for(const button of document.querySelectorAll('#game button')){
                    const r=button.getBoundingClientRect();
                    if(!r.width||!r.height||button.dataset.action==='brush')continue;
                    const hit=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
                    if(!button.contains(hit))bad.push([button.id||button.dataset.action,hit?.id||hit?.tagName]);
                }
                return {count,bad};
            }""")
            if result["bad"]:
                save(page, f"obstruction-{stage}-{w}-{h}")
            assert not result["bad"], (stage, w, h, result)
            targets += result["count"]
        page.set_viewport_size({"width": 393, "height": 852})
        page.wait_for_function("()=>__lab.cam.w===393")
    assert targets == len(windows) * (190 + 12 * 14)
    close(page)
    return {"viewports": windows, "tested_centres": targets, "obstructions": 0}


def audio(browser, src):
    """Observe the game mixer after genuine taps, including the muted state."""
    page = game_page(browser, src)
    assert page.evaluate("__lab.sound.ctx===null")
    # Tap an empty part of the sky to activate Web Audio on a user gesture.
    page.touchscreen.tap(26, 220)
    page.wait_for_function("()=>__lab.sound.ctx?.state==='running'")
    page.evaluate("""()=>{
        const audio=__lab.sound;
        const node=audio.ctx.createAnalyser();
        node.fftSize=8192;
        audio.bus.connect(node);
        const buffer=new Float32Array(node.fftSize);
        window.readPeak=()=>{
            node.getFloatTimeDomainData(buffer);
            return buffer.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
        };
    }""")
    touch_target(page, 25)
    page.wait_for_timeout(85)
    peak = page.evaluate("readPeak()")
    assert 0 < peak < 1, peak
    page.locator("#sound").tap()
    page.wait_for_timeout(350)
    touch_target(page, 24)
    page.wait_for_timeout(85)
    muted = page.evaluate("readPeak()")
    assert muted == 0, muted
    page.locator("#sound").tap()
    page.wait_for_timeout(70)
    assert page.evaluate("readPeak()>0")
    close(page)
    return {"first_tap_peak": round(peak, 4), "muted_peak": muted, "unmuted": True}


def speed(browser, src):
    result = []
    for w, h, dpr in [(393, 852, 2), (1366, 820, 1)]:
        t = perf_counter()
        page = game_page(browser, src, w, h, dpr, w < 1000)
        load = perf_counter() - t
        page.locator("#choose").click()
        page.locator('[data-action=stage][data-value="1"]').click()
        page.wait_for_timeout(300)
        page.evaluate("""()=>{
          window.stamps=[];
          function f(t){stamps.push(t);if(stamps.length<300) requestAnimationFrame(f);}
          requestAnimationFrame(f);
        }""")
        page.mouse.click(*aim(page, 10))
        page.wait_for_timeout(2200)
        ms = page.evaluate("stamps.slice(1).map((n,i)=>n-stamps[i])")
        ms = [n for n in ms if n >= 1]
        fps = 1000 / (sum(ms) / len(ms))
        item = {
            "size": [w, h, dpr],
            "load_ms": round(load * 1000),
            "frames": len(ms),
            "fps": round(fps, 1),
            "p50_ms": round(median(ms), 2),
            "p95_ms": round(sorted(ms)[int(0.95 * (len(ms) - 1))], 2),
            "ms": round(sum(ms)),
            "renderer": snapshot(page)["quality"],
        }
        print(item, flush=True)
        assert snapshot(page)["score"] > 0
        result.append(item)
        close(page)
    return result


def release(browser, src):
    html = build()
    assert "__lab" not in html
    assert html.encode() == OUTPUT.read_bytes()
    page = game_page(browser, html)
    page.touchscreen.tap(141, 597)
    page.wait_for_selector("#dialog[data-panel=win]", state="visible", timeout=9000)
    assert "1,600" in page.locator("#dialog").inner_text()
    page.locator("#dialog [data-action=reset]").tap()
    assert page.locator("#score").inner_text() == "0"
    close(page)
    return {"size": len(html.encode()), "external_requests": 0}


def drawings(browser, src):
    page = game_page(browser, src)
    page.locator("#edit").tap()
    page.locator("#plans").tap()
    page.locator("[data-action=sample]").tap()
    page.wait_for_function('()=>!document.querySelector("#test").disabled')
    assert snapshot(page)["board"] == 16
    original = page.evaluate("__lab.work.serialize()")
    page.wait_for_timeout(250)
    save(page, "sample")
    page.locator("#plans").tap()
    page.wait_for_timeout(240)
    save(page, "code")
    text = page.locator("#drawing").input_value()
    assert text.startswith("TOY1-") and len(text) == 69
    page.locator("[data-action=markCode]").tap()
    assert page.locator("#drawing").evaluate("e=>e.selectionEnd-e.selectionStart") == len(text)
    for invalid in ["a", "TOY1-XXXX", text[:-1], text + text[5:9], "TOY1-<svg>"]:
        page.locator("#drawing").fill(invalid)
        page.locator("[data-action=loadCode]").tap()
        assert snapshot(page)["panel"] == "plans" and page.evaluate("__lab.work.serialize()") == original
        assert "无效" in page.locator("#codeStatus").inner_text()
    page.locator("#dialog .x").tap()
    page.locator("#tools [data-action=clear]").tap()
    page.locator("#dialog [data-action=clearYes]").tap()
    assert snapshot(page)["board"] == 0
    page.locator("#plans").tap()
    page.locator("#drawing").fill(text)
    page.locator("[data-action=loadCode]").tap()
    assert page.evaluate("__lab.work.serialize()") == original
    page.locator("#test").tap()
    page.wait_for_timeout(400)
    assert snapshot(page)["mode"] == "free"
    save(page, "sample-free")
    page.locator("#edit").tap()
    page.locator("#tools [data-action=undo]").tap()
    assert snapshot(page)["board"] == 0
    close(page)
    return {"imported": True, "invalid_inputs": 5, "undo_after_load": True}


def live_replay(browser, src):
    page = game_page(browser, src)
    touch_target(page, 0)
    page.wait_for_timeout(300)
    page.locator("#replay").tap()
    assert snapshot(page)["mode"] == "replay"
    paused = pose(page)
    page.wait_for_function("()=>__lab.replay.time===__lab.session.length", timeout=7000)
    assert not page.evaluate("__lab.replay.playing")
    page.locator("#run").tap()
    page.wait_for_timeout(80)
    assert page.evaluate("__lab.replay.playing")
    page.locator("#pause").tap()
    assert not page.evaluate("__lab.replay.playing")
    assert pose(page) == paused
    page.locator("[data-action=exitReplay]").tap()
    page.wait_for_function("()=>__lab.panel==='win'", timeout=9000)
    assert snapshot(page)["won"] == 3
    page.locator("#dialog [data-action=resume]").tap()
    page.wait_for_timeout(200)
    assert snapshot(page)["panel"] == ""
    page.locator("#undo").tap()
    assert snapshot(page)["score"] == 0 and snapshot(page)["won"] == 0
    assert snapshot(page)["stars"][0] == 3
    page.locator("#pause").tap()
    page.locator("#dialog [data-action=still]").tap()
    assert page.evaluate("__lab.still")
    page.locator("#dialog [data-action=resume]").tap()
    touch_target(page, 1)
    page.wait_for_timeout(100)
    assert snapshot(page)["actions"] == 1
    page.set_viewport_size({"width": 852, "height": 393})
    page.wait_for_timeout(240)
    assert snapshot(page)["actions"] == 1
    page.locator("#reset").tap()
    assert snapshot(page)["actions"] == 0
    close(page)
    return {"pause_rewind_resume": True, "rotation": True, "saved_award": True}


def limits(browser, src):
    page = game_page(browser, src, 360, 740, 2)
    page.locator("#edit").tap()

    # Build a legal full sheet using the public drawing-code format.
    def code(i):
        digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        v = (((i % 11) * 4) * 25 + (i % 12) * 2 + 1) * 29 + (i // 12) * 2 + 1
        result = ""
        for _ in range(4):
            v, n = divmod(v, 36)
            result = digits[n] + result
        return result

    source = "TOY1-" + "".join(code(i) for i in range(84))
    page.locator("#plans").tap()
    page.locator("#drawing").fill(source)
    page.locator("[data-action=loadCode]").tap()
    assert snapshot(page)["board"] == 84
    page.locator("#test").tap()
    page.wait_for_function("()=>__lab.session.world.resting")
    save(page, "limit")
    touch_target(page, 5)
    page.wait_for_timeout(400)
    assert 100 <= snapshot(page)["score"] <= 8400
    page.wait_for_function("()=>__lab.session.world.resting", timeout=18000)
    page.locator("#reset").tap()
    assert snapshot(page)["board"] == 84
    close(page)
    return {"loaded": 84, "full_tray_rested": True}


def clear_tray(browser, src):
    page = game_page(browser, src, 393, 852, 1, True, True)
    touch_target(page, 0)
    page.wait_for_selector("#dialog[data-panel=win]", state="visible", timeout=8500)
    page.locator("#dialog [data-action=resume]").tap()
    for i in range(45):
        page.wait_for_function("()=>__lab.session.world.resting", timeout=16000)
        hit = page.evaluate("""()=>{
           const a=__lab, rows=a.session.world.toys.filter(q=>q.alive).sort((p,q)=>q.y-p.y);
           if (!rows.length) return null;
           for(const q of rows){
             const [x,y]=a.cam.project(q.x,q.y,.63);
             if(document.elementFromPoint(x,y)===a.input)return [x,y];
           }
           throw new Error('All live toys occluded');
        }""")
        if not hit:
            break
        page.touchscreen.tap(*hit)
    assert page.evaluate("__lab.prefs.seals[0]")
    assert snapshot(page)["score"] == 2600 and snapshot(page)["won"] == 3
    page.locator("#choose").tap()
    page.wait_for_timeout(220)
    assert page.locator("#dialog .case .seal").count() == 1
    save(page, "seal")
    page.reload()
    page.wait_for_selector("#boot", state="hidden")
    assert page.evaluate("__lab.prefs.seals[0]")
    assert snapshot(page)["stars"][0] == 3
    close(page, origin=True)
    return {"seal": True, "retained_stars": 3, "score": 2600}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("suites", nargs="*")
    args = parser.parse_args()
    suites = {
        f.__name__: f
        for f in (
            stages,
            gestures,
            workshop,
            drawings,
            limits,
            clear_tray,
            live_replay,
            desktop,
            sizes,
            reachability,
            audio,
            speed,
            release,
        )
    }
    debug = build(OUT / "test.html", test=True)
    result = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"))
        print("Chromium", browser.version, flush=True)
        for name in args.suites or suites:
            t = perf_counter()
            result[name] = suites[name](browser, debug)
            print(name, "PASS", round(perf_counter() - t, 2), "s", flush=True)
        browser.close()
    (OUT / "results.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8")


if __name__ == "__main__":
    main()
