"""Capture the actual standalone game. No special game state or debug API."""

from io import BytesIO
import os
import shutil

from PIL import Image
from playwright.sync_api import sync_playwright
from build import ROOT, OUTPUT, build


def capture(page, stem, export_name=None):
    page.evaluate("document.fonts.ready")
    raw = page.screenshot()
    image = Image.open(BytesIO(raw))
    image.save(ROOT / "docs" / (stem + ".webp"), quality=86, method=6)
    if export_name:
        OUTPUT.with_name(export_name + ".png").write_bytes(raw)
    print(stem, image.size)


def render():
    (ROOT / "docs").mkdir(exist_ok=True)
    html = build()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"))
        errors = []
        for mobile in [False, True]:
            w, h = (393, 852) if mobile else (1440, 900)
            ctx = browser.new_context(
                viewport={"width": w, "height": h},
                has_touch=mobile,
                is_mobile=mobile,
                device_scale_factor=2 if mobile else 1,
                offline=True,
                locale="zh-CN",
            )
            page = ctx.new_page()
            page.set_default_timeout(10000)
            page.on("pageerror", lambda err: errors.append(str(err)[:180]))
            page.on(
                "request",
                lambda req: errors.append("external request")
                if req.url.startswith(("http:", "https:"))
                else None,
            )
            page.set_content(html)
            page.wait_for_selector("#boot", state="hidden")
            page.wait_for_timeout(330)
            if not mobile:
                capture(page, "preview", "万物拆迁-预览")
            else:
                capture(page, "mobile", "万物拆迁-手机预览")
                page.touchscreen.tap(141, 597)
                page.wait_for_selector("#dialog[data-panel=win]", state="visible")
                page.locator("#dialog [data-action=replay]").tap()
                page.locator("#run").tap()
                bar = page.locator("#scrub").bounding_box()
                page.touchscreen.tap(bar["x"] + bar["width"] * 0.39, bar["y"] + bar["height"] / 2)
                page.locator("#speed").tap()
                page.wait_for_timeout(300)
                capture(page, "replay")
                page.locator("[data-action=exitReplay]").tap()
                page.locator("#dialog [data-action=reset]").tap()
                page.locator("#edit").tap()
                page.locator("#plans").tap()
                page.locator("#dialog [data-action=sample]").tap()
                page.wait_for_selector("#note", state="hidden")
                capture(page, "editor")
            ctx.close()
        browser.close()
        if errors:
            raise RuntimeError(errors)


if __name__ == "__main__":
    render()
