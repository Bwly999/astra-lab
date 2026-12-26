"""Capture two genuine game screens with an offline, software-timed Chromium page."""
import argparse
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import shutil
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from build import HTML


def shot(browser, *, filename, width, height, scale, scene, milliseconds):
    mobile = width < height
    page = browser.new_page(
        is_mobile=mobile, has_touch=mobile, viewport={"width": width, "height": height},
        device_scale_factor=scale, locale="zh-CN", offline=True)
    problems = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.on("request", lambda req: problems.append(req.url[:128])
            if urlparse(req.url).scheme in {"http", "https", "ws", "wss"} else None)
    try:
        # Freeze wall time before loading. run_for then schedules each actual
        # animation frame, including the game's unmodified gravity solver.
        origin = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=origin)
        page.clock.pause_at(origin + timedelta(seconds=8))
        page.set_default_timeout(12000)
        page.set_content(HTML.read_text(encoding="utf-8"))
        if page.locator("#loading").is_visible():
            raise RuntimeError("Game did not start")
        if scene != "garden":
            page.locator("#scenesButton").tap()
            page.clock.run_for(320)
            page.locator(f'[data-scene="{scene}"]').tap()
        page.clock.run_for(milliseconds)
        if problems:
            raise RuntimeError(str(problems))
        page.screenshot(path=filename, scale="device")
        print(f"{filename.name}   {width * scale} × {height * scale}   {scene}")
    finally:
        page.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=HTML.parent)
    ap.add_argument("--mobile-scene", default="binary", choices=[
        "garden", "binary", "abyss", "crash", "wander", "braid", "moons"])
    ap.add_argument("--mobile-ms", type=int, default=496)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"), headless=True)
        try:
            shot(browser, filename=args.out / "Cosmic-Creator-preview.png",
                 width=1440, height=900, scale=1, scene="garden", milliseconds=416)
            shot(browser, filename=args.out / "Cosmic-Creator-mobile.png",
                 width=390, height=844, scale=2, scene=args.mobile_scene, milliseconds=args.mobile_ms)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
