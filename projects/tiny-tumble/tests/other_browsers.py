"""Optional portable engine checks. Requires the corresponding Playwright browsers."""

import argparse
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from build import build, OUTPUT  # noqa: E402


def check(engine):
    html = OUTPUT.read_text(encoding="utf8")
    with sync_playwright() as pw:
        config = {"timeout": 18000}
        if os.environ.get("TOY_TEST_BROWSER"):
            config["executable_path"] = os.environ["TOY_TEST_BROWSER"]
        b = getattr(pw, engine).launch(**config)
        ctx = b.new_context(
            viewport={"width": 393, "height": 852},
            device_scale_factor=2,
            has_touch=True,
            is_mobile=engine != "firefox",
            locale="zh-CN",
            offline=True,
        )
        page = ctx.new_page()
        page.set_default_timeout(9000)
        errors = []
        requests = []
        page.on("pageerror", lambda e: errors.append(str(e)[:175]))
        page.on(
            "request",
            lambda r: requests.append(r.url[:80]) if r.url.startswith(("http:", "https:")) else None,
        )
        page.set_content(html)
        page.wait_for_selector("#boot", state="hidden")
        directory = ROOT / ".test-output"
        directory.mkdir(exist_ok=True)
        page.screenshot(path=directory / (engine + "-home.png"))
        page.touchscreen.tap(141, 597)
        page.wait_for_selector("#dialog[data-panel=win]", state="visible")
        assert "1,600" in page.locator("#dialog").inner_text()
        page.locator("#dialog [data-action=replay]").tap()
        page.wait_for_timeout(330)
        assert page.locator("#viewer").is_visible()
        page.locator("[data-action=exitReplay]").tap()
        page.locator("#dialog [data-action=reset]").tap()
        assert page.locator("#score").inner_text() == "0"
        page.locator("#edit").tap()
        page.touchscreen.tap(176, 460)
        page.wait_for_function("()=>!document.querySelector('#test').disabled")
        page.locator("#test").tap()
        assert page.locator("#stage").inner_text() == "自由试玩"
        page.locator("#pause").tap()
        assert page.locator("#dialog[data-panel=pause]").is_visible()
        print(
            engine, b.version, "PASS", len(requests), "external requests", len(errors), "errors", flush=True
        )
        ctx.close()
        b.close()
        assert not errors, errors
        assert not requests, requests


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("engine", choices=["firefox", "webkit"])
    args = cli.parse_args()
    build()
    check(args.engine)
