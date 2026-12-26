"""A one-task browser worker. Its only public transport is a JSON message.

This process executes participant JavaScript. Use the isolated adapter when the
code is untrusted. Routing and CSP are extra checks, not a security boundary.
"""

from __future__ import annotations

import base64
import importlib
import io
import sys

from PIL import Image, ImageStat
from playwright.sync_api import Error, sync_playwright
from playwright.sync_api import TimeoutError as BrowserTimeout

from .checks.common import text
from .suite import CASES, MAX_BYTES, SLUG, canonical, load, parse, require, sha, verify

URL = "https://artifact.invalid/"
CSP = (
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
    "img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'; "
    "object-src 'none'; frame-src 'none'; worker-src 'none'; connect-src 'none'"
)


class Evidence:
    def __init__(self, page, task, save_frames):
        self.page = page
        self.task = task
        self.save_frames = save_frames
        self.tests = {}
        self.frames = {}
        self.phase = "initial"

    def test(self, name, passed, detail=""):
        require(name in self.task.checks and name not in self.tests, f"Bad check name {name}")
        require(type(passed) is bool, f"Check {name} must return bool")
        self.tests[name] = {"pass": passed, "detail": str(detail)[:240]}

    def capture(self, label):
        if not self.save_frames and label != "initial":
            return
        require(
            SLUG.fullmatch(label) and len(self.frames) < 5 and label not in self.frames, "Bad capture label"
        )
        image = self.page.screenshot(animations="disabled", timeout=4000)
        raster = Image.open(io.BytesIO(image)).convert("RGB")
        # A constant canvas or effectively empty render should never pass load.
        if label == "initial":
            self.painted = max(ImageStat.Stat(raster.resize((160, 110))).stddev) > 1.5
        if self.save_frames:
            out = io.BytesIO()
            raster.save(out, "WEBP", quality=88, method=3)
            self.frames[label] = base64.b64encode(out.getvalue()).decode("ascii")

    def result(self, issue=None):
        for name in self.task.checks:
            if name not in self.tests:
                self.test(name, False, issue or "Not observed")
        return {"tests": self.tests, "frames": self.frames, "issue": issue}


def run_case(browser, task, case, source, check, save_frames):
    size = {k: CASES[case][k] for k in ("width", "height")}
    context = browser.new_context(
        viewport=size,
        screen=size,
        device_scale_factor=1,
        offline=True,
        locale="en-US",
        timezone_id="UTC",
        color_scheme="light",
        reduced_motion="reduce",
        accept_downloads=False,
        service_workers="block",
    )
    page = context.new_page()
    # A click can be delivered before Playwright finishes its post-action checks.
    # Keep one shared transport allowance and record any timeout as an issue.
    page.set_default_timeout(2500)
    page.set_default_navigation_timeout(7000)
    t = Evidence(page, task, save_frames)
    flags = {"served": False, "blocked": False, "page_error": False}

    def block(*_):
        flags["blocked"] = True

    def fail(*_):
        flags["page_error"] = True

    def route(req):
        request = req.request
        if (
            not flags["served"]
            and request.url == URL
            and request.is_navigation_request()
            and request.method == "GET"
            and request.frame == page.main_frame
        ):
            flags["served"] = True
            req.fulfill(
                status=200,
                body=source,
                headers={
                    "content-type": "text/html; charset=utf-8",
                    "content-security-policy": CSP,
                    "x-content-type-options": "nosniff",
                    "cache-control": "no-store",
                },
            )
        else:
            block()
            req.abort()

    def dismiss(dialog):
        fail()
        dialog.dismiss()

    def popup(new_page):
        block()
        new_page.close()

    context.route("**/*", route)
    context.on("page", popup)
    page.on("pageerror", fail)
    page.on("crash", fail)
    page.on("download", block)
    page.on("websocket", block)
    page.on("dialog", dismiss)
    page.on("framenavigated", lambda frame: block() if frame != page.main_frame or frame.url != URL else None)
    page.on("console", lambda message: block() if message.text == "__astra_csp__" else None)
    page.add_init_script("""
        addEventListener('securitypolicyviolation', () => console.debug('__astra_csp__'), true);
        addEventListener('unhandledrejection', () => console.debug('__astra_reject__'), true);
    """)
    page.on("console", lambda message: fail() if message.text == "__astra_reject__" else None)
    issue = None
    try:
        page.goto(URL, wait_until="load")
        rendered = page.evaluate(
            """async input => {
          if (typeof window.render !== 'function') return false;
          await window.render(input);
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return true;
        }""",
            task.fixtures[case],
        )
        if not rendered:
            return t.result("Missing window.render")
        t.capture("initial")
        if save_frames and page.evaluate("() => document.documentElement.scrollHeight > innerHeight + 32"):
            page.evaluate("() => scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
            t.capture("lower-page")
            page.evaluate("() => scrollTo({top:0,behavior:'instant'})")
        semantic = page.evaluate("""() => Boolean(document.documentElement.lang.trim() &&
            document.title.trim() && document.querySelectorAll('main').length===1 &&
            document.querySelectorAll('h1').length===1 && document.querySelector('main h1'))""")
        t.test(
            "document",
            bool(
                semantic
                and text(page, "main h1")
                and page.get_by_role("main").count() == 1
                and page.get_by_role("heading", level=1).count() == 1
            ),
        )
        t.test("reflow", page.evaluate("() => document.documentElement.scrollWidth <= innerWidth+2"))
        page.evaluate("() => scrollTo({top:0,left:0,behavior:'instant'})")
        t.phase = "probe"
        check(page, task.fixtures[case], t)
        if len(t.tests) != len(task.checks) - 2:
            issue = "Probe incomplete"
    except BrowserTimeout:
        issue = "Browser action timeout during " + t.phase
    except Error:
        issue = "Browser error during " + t.phase
    except (
        KeyError,
        TypeError,
        IndexError,
        ArithmeticError,
        ValueError,
        AttributeError,
        AssertionError,
    ) as exc:
        # Malformed DOM and unexpected checker failures are explicitly reported.
        # Never include raw exception messages with page text or machine paths.
        issue = f"Unexpected {type(exc).__name__} during {t.phase}"
    finally:
        context.close()
    painted = getattr(t, "painted", False)
    clean = painted and not flags["page_error"] and t.phase == "probe"
    t.test("load", clean, "" if clean else "Blank, failed render, dialog or uncaught error")
    offline = flags["served"] and not flags["blocked"]
    t.test("offline", offline, "" if offline else "Resource, CSP or navigation violation")
    return t.result(issue)


def run(request):
    task = load(request["id"], request["challenge_seed"])
    source = request["source"]
    require(0 < len(source.encode()) <= MAX_BYTES, "Invalid document length")
    require(request["suite_sha256"] == verify(), "Worker release mismatch")
    check = importlib.import_module("astra.checks." + task.id).check
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=request.get("browser"),
            headless=True,
            args=["--disable-gpu", "--disable-background-networking", "--disable-extensions"],
            timeout=12000,
        )
        try:
            cases = {case: run_case(browser, task, case, source, check, request["frames"]) for case in CASES}
            return {
                "id": task.id,
                "browser": browser.version,
                "cases": cases,
                "source_sha256": sha(source.encode()),
            }
        finally:
            browser.close()


def main():
    try:
        request = parse(sys.stdin.buffer.read(2 * 1024 * 1024))
        response = run(request)
    except Exception as exc:
        # Worker errors are infrastructure failures. A missing browser must
        # never turn into a plausible zero for a submission.
        response = {"error": type(exc).__name__}
    sys.stdout.buffer.write(canonical(response))


if __name__ == "__main__":
    main()
