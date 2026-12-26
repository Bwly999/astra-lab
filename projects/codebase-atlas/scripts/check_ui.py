"""Optional real-browser tests. All network access by the generated document is disabled."""

import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "examples/tidepool.atlas.html"


def run(browser_path=None, screenshot=None, chinese_screenshot=None):
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp)
        launch = {"headless": True}
        if browser_path:
            launch["executable_path"] = str(browser_path.resolve())
        browser = pw.chromium.launch(**launch)
        ctx = browser.new_context(
            offline=True,
            viewport={"width": 1440, "height": 920},
            reduced_motion="reduce",
            accept_downloads=True,
        )
        errors, requests = [], []
        page = ctx.new_page()
        page.set_default_timeout(4500)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("request", lambda req: requests.append(req.url))
        find = page.locator

        def control(box, name):
            return find(box).get_by_role("button", name=name, exact=True)

        def mode(name):
            control("#modes", name).click()

        def frame():
            page.evaluate(
                "() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))"
            )

        def painted():
            frame()
            return find("#scene").evaluate(
                """canvas => {
                  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
                  let result=0;
                  for (let i=0;i<pixels.length;i+=44) result=(result*31+pixels[i])|0;
                  return result;
                }"""
            )

        def validate_box(el):
            box = find(el).bounding_box()
            size = page.viewport_size
            assert box is not None and box["width"] > 0 and box["height"] > 0, el
            assert box["x"] >= -1 and box["y"] >= -1, (el, box)
            assert box["x"] + box["width"] <= size["width"] + 1, (el, box)
            assert box["y"] + box["height"] <= size["height"] + 1, (el, box)

        page.goto(SAMPLE.as_uri())
        expect(find("#details")).to_contain_text("engine/forecast.ts")
        expect(find("#status")).to_contain_text("29")
        expect(find("#tree .file")).to_have_count(22)
        for some in [
            "#top",
            "#explorer",
            "#inspector",
            "#zoom",
            "#levels",
            "#dimensions",
            "#scene",
        ]:
            validate_box(some)
        original = painted()
        assert original

        def capture(path):
            kwargs = {"quality": 94} if path.suffix.lower() in (".jpg", ".jpeg") else {}
            page.screenshot(path=str(path), **kwargs)

        if screenshot:
            capture(screenshot)
        control("#zoom", "Zoom in").click()
        expect(find("#zoom-value")).to_have_text("122%")
        assert painted() != original
        control("#zoom", "Fit map").click()
        assert painted() == original
        box = find("#scene").bounding_box()
        x = box["x"] + box["width"] / 2
        y = box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 96, y + 48, steps=6)
        page.mouse.up()
        page.mouse.move(2, 2)
        assert painted() != original
        page.keyboard.press("f")
        assert painted() == original
        # Select a projected node through pointer hit testing, not through graph internals.
        selected = False
        for px, py in [
            (0.33, 0.27),
            (0.31, 0.28),
            (0.36, 0.30),
            (0.35, 0.27),
            (0.45, 0.60),
            (0.43, 0.58),
            (0.62, 0.43),
        ]:
            xx, yy = box["x"] + px * box["width"], box["y"] + py * box["height"]
            page.mouse.move(xx, yy)
            tip = find("#tooltip")
            if tip.is_visible() and "Lines" in tip.inner_text():
                name = tip.locator("b").inner_text()
                if name == "engine/forecast.ts":
                    continue
                page.mouse.click(xx, yy)
                expect(find("#details .subpath")).to_have_text(name)
                selected = True
                break
        assert selected, "no pickable file found at known fixture points"
        print("PASS canvas, zoom, reset, orbit and pointer selection")

        find("#tree .file").filter(has_text="forecast.ts").click()
        control("#details", "Import evidence · engine/forecast.ts:1").click()
        expect(find("#dialog")).to_contain_text("../shared/units")
        expect(find("#dialog")).to_contain_text("meters")
        page.keyboard.press("Escape")
        find("#details .tabs button").nth(1).click()
        expect(find("#details .symbol")).to_contain_text("forecast")
        find("#details .symbol").click()
        expect(find("#details")).to_contain_text("Possible callers")
        expect(find("#legend")).to_contain_text("Inferred")
        find("#details .row").filter(has_text="meters · units.ts").click()
        expect(find("#details .symbol-title")).to_have_text("meters")
        expect(find("#details")).to_contain_text("forecast.ts:9")
        find("#details .row").filter(has_text="forecast · forecast.ts").click()
        expect(find("#details .symbol-title")).to_have_text("forecast")
        find("#details .tabs button").last.click()
        expect(find("#details")).to_contain_text("Name-based candidates")
        expect(find("#details")).to_contain_text("forecast → meters()")
        find("#layers").click()
        find("#layer-menu").get_by_text("Focus neighborhood", exact=True).click()
        expect(find("#map-note")).to_contain_text("8 / 22")
        find("#layer-menu").get_by_text("Focus neighborhood", exact=True).click()
        find("#layer-menu").get_by_text("Inferred calls", exact=True).click()
        expect(find("#legend")).to_contain_text("Inferred")
        expect(find("#status")).to_contain_text("29")
        find("#layer-menu").get_by_text("Include type-only imports", exact=True).click()
        expect(find("#status")).to_contain_text("24")
        find("#layer-menu").get_by_text("Include type-only imports", exact=True).click()
        find("#layer-menu").get_by_text("Inferred calls", exact=True).click()
        find("#layers").click()
        control("#dimensions", "2D").click()
        assert painted() != original
        control("#levels", "Modules").click()
        expect(find("#details")).to_contain_text("Explore module")
        control("#details", "Explore module").click()
        expect(find("#tree .file")).to_have_count(4)
        control("#active-filter", "Clear").click()
        page.keyboard.press("/")
        expect(find("#filter")).to_be_focused()
        find("#filter").fill("lang:py sym:read_buoy")
        expect(find("#tree .file")).to_have_count(1)
        expect(find("#details")).to_contain_text("reader.py")
        find("#filter").fill("nothing_matches_this")
        expect(find("#empty")).to_be_visible()
        page.keyboard.press("Escape")
        expect(find("#tree .file")).to_have_count(22)
        print("PASS layer toggles, inferred calls, 2D, module drill-in, symbols and filtering")

        mode("Path")
        find("input[name=from]").fill("app/dashboard.tsx")
        find("input[name=to]").fill("shared/clock.js")
        control("#details", "Find path").click()
        expect(find(".route .step")).to_have_count(4)
        expect(find(".route")).to_contain_text("L2")
        expect(find(".route")).to_contain_text("storage/keys.js")
        control("#details", "Swap endpoints").click()
        expect(find("#details")).to_contain_text("No directed import path")
        mode("Cycles")
        expect(find(".route .step")).to_have_count(2)
        expect(find(".route")).to_contain_text("swell.ts")
        mode("Diff")
        expect(find("#details")).to_contain_text("Removed dependencies")
        find("#details .row").filter(has_text="forecast.ts → legacy.ts").click()
        expect(find("#revision button").first).to_have_attribute("aria-pressed", "true")
        expect(find(".route")).to_contain_text("L4")
        expect(find(".route")).to_contain_text("engine/legacy.ts")
        find("#details .row").filter(has_text="forecast.ts → adjust.ts").click()
        expect(find("#revision button").last).to_have_attribute("aria-pressed", "true")
        expect(find(".route")).to_contain_text("engine/adjust.ts")
        print("PASS path, no path, SCC witness and genuine before/after import deltas")

        mode("Map")
        find("#tree .file").filter(has_text="units.ts").click()
        control("#details", "Trace impact").click()
        expect(find("#details")).to_contain_text("After only")
        expect(find("#details")).to_contain_text("Before only")
        find("#details .row").filter(has_text="chart.tsx").click()
        expect(find(".route .step")).to_have_count(1)
        expect(find(".route")).to_contain_text("shared/units.ts")
        if chinese_screenshot:
            find("#locale").click()
            page.mouse.move(3, 3)
            frame()
            capture(chinese_screenshot)
            find("#locale").click()
        expect(find("#revision button").first).to_have_attribute("aria-pressed", "true")
        find("#revision button").last.click()
        expect(find("#details")).to_contain_text("No path in this revision")
        control("#details", "All changes").click()
        expect(find("#details")).to_contain_text("engine/legacy.ts")
        expect(find("#details .stats b").first).to_have_text("5")
        find("#coverage").click()
        expect(find("#dialog")).to_be_visible()
        expect(find("#dialog")).to_contain_text("External / bare")
        page.keyboard.press("Escape")
        find("#locale").click()
        expect(find("#modes")).to_contain_text("影响")
        find("#locale").click()
        with page.expect_download() as info:
            find("#download").click()
        item = info.value
        outfile = scratch / "export.json"
        item.save_as(outfile)
        assert json.loads(outfile.read_text()) == json.loads(
            SAMPLE.with_suffix(".json").read_text()
        )
        print("PASS independent reverse traces, language switch, coverage and offline JSON export")

        page.reload()
        for w, h in [
            (1280, 720),
            (1024, 768),
            (800, 800),
            (720, 900),
            (430, 932),
            (390, 844),
            (320, 640),
        ]:
            page.set_viewport_size({"width": w, "height": h})
            frame()
            for some in ["#scene", "#zoom", "#layers", "#levels", "#dimensions", "#top", "#modes"]:
                validate_box(some)
            assert find("#modes").evaluate("n=>n.scrollWidth<=n.clientWidth+1"), w
            assert find("#top").evaluate("n=>n.scrollWidth<=n.clientWidth+1"), w
            if w <= 720:
                find("#open-inspector").click()
                validate_box("#inspector")
                find(".inspector-close").click()
                find("#open-tree").click()
                validate_box("#explorer")
                find("#tree .file").filter(has_text="alerts.ts").click()
                expect(find("#inspector")).to_be_visible()
                expect(find("#details")).to_contain_text("app/alerts.ts")
                find(".inspector-close").click()
        print("PASS responsive layout and interactive drawers at seven viewport sizes")

        page.set_viewport_size({"width": 1280, "height": 800})
        cli = shutil.which("codebase-atlas")
        assert cli, "put the installed console script on PATH"
        source = scratch / "sample"
        source.mkdir()
        report = scratch / "test.html"

        def scan(name):
            subprocess.run(
                [cli, "scan", str(source), "-o", str(report), "--force", "--name", name],
                check=True,
                capture_output=True,
            )
            page.goto(report.as_uri())
            frame()

        scan("Empty")
        expect(find("#empty")).to_be_visible()
        mode("Impact")
        mode("Path")
        mode("Cycles")
        expect(find("#details")).to_contain_text("No circular")
        (source / "fail.py").write_text("def (", encoding="utf-8")
        (source / "entry.ts").write_text("import './missing';", encoding="utf-8")
        attack = "</title><script>document.body.remove()</script>"
        scan(attack)
        expect(find("#repo")).to_have_text(attack)
        expect(find("#revision")).to_contain_text("Working tree")
        expect(find("#modes")).not_to_contain_text("Diff")
        find("#tree .file").filter(has_text="fail.py").click()
        expect(find("#details")).to_contain_text("Syntax unavailable")
        find("#coverage").click()
        expect(find("#dialog")).to_contain_text("./missing")
        expect(find("#dialog")).to_contain_text("fail.py")
        page.keyboard.press("Escape")
        print("PASS empty, unavailable, missing import and untrusted metadata display")

        assert not errors, errors
        assert all(urlsplit(r).scheme == "file" for r in requests), requests
        print(f"PASS {len(requests)} document loads, no network requests or console errors")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", type=Path, help="custom path to Chromium")
    parser.add_argument("--screenshot", type=Path, help="optional original demo-only screenshot")
    parser.add_argument(
        "--chinese-screenshot", type=Path, help="optional Chinese impact screenshot"
    )
    args = parser.parse_args()
    run(args.browser, args.screenshot, args.chinese_screenshot)
