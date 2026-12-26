"""Exercise the public browser UI and external-submission path on reviewed test fixtures.

Run after a full demo --controls. All temporary inputs and downloaded sheets
are local test data, never real participants, model answers or judgments.
"""

import argparse
import csv
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from astra.reports import audit
from astra.submissions import mutate, references, write_json
from astra.suite import CASES, IDS, Task, load, read, sha
from astra.worker import run_case
from tools.make_kit import build as build_kit

ROOT = Path(__file__).resolve().parents[1]


def cli(*args, code=0):
    result = subprocess.run(
        [sys.executable, "-m", "astra", *map(str, args)],
        cwd=ROOT,
        encoding="utf-8",
        capture_output=True,
        timeout=180,
    )
    if result.returncode != code:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout


def fresh_page(browser):
    page = browser.new_page(offline=True, viewport={"width": 1440, "height": 1024}, reduced_motion="reduce")
    page.set_default_timeout(4000)
    failures = []
    page.on("pageerror", lambda e: failures.append("script error"))
    page.on("console", lambda msg: failures.append("console error") if msg.type == "error" else None)
    page.on(
        "request",
        lambda request: (
            failures.append("external request") if request.url.startswith(("https:", "http:")) else None
        ),
    )
    return page, failures


def inspect_timeouts(browser):
    """Distinguish a delayed activation from an unobservable action."""
    task = Task({"id": "clock-test", "checks": {"activated": ["function", "Button activated"]}}, {"main": {}})
    html = """<!doctype html><html lang="en"><title>Activation probe</title>
    <main><h1>Activation probe</h1><button disabled>Continue</button></main>
    <script>
    window.render=()=>document.querySelector('button').onclick=()=>document.title='Observed';
    </script>"""

    def delayed(page, fixture, t):
        page.evaluate("() => setTimeout(()=>document.querySelector('button').disabled=false,650)")
        page.locator("button").click()
        t.test("activated", page.title() == "Observed")

    def absent(page, fixture, t):
        page.locator("#absent").click(timeout=50)

    good = run_case(browser, task, "main", html, delayed, False)
    assert good["issue"] is None and good["tests"]["activated"]["pass"]
    missing = run_case(browser, task, "main", html, absent, False)
    assert "action timeout" in missing["issue"] and not missing["tests"]["activated"]["pass"]


def inspect_gallery(browser, report):
    page, failures = fresh_page(browser)
    page.goto((report / "index.html").as_uri())
    assert page.locator(".artifact").count() == len(IDS)
    assert page.locator("#log details").count() == len(IDS)
    assert page.locator(".cover img").evaluate_all("els=>els.every(img=>img.naturalWidth===1280)")
    page.get_by_role("button", name="The Shortlist").click()
    assert page.locator("dialog").is_visible()
    assert page.locator("#frames button").all_inner_texts() == ["initial", "comparison", "action"]
    page.locator("#cases").get_by_text("Phone").click()
    page.locator("#frames").get_by_text("comparison").click()
    page.wait_for_function("() => document.querySelector('#capture').naturalWidth===390")
    page.get_by_role("button", name="Expand").click()
    assert not page.locator(".inspector").is_visible()
    page.keyboard.press("Escape")
    assert not page.locator("dialog").is_visible()
    page.locator("#query").fill("ferry")
    assert page.locator(".artifact").count() == 1
    page.get_by_role("button", name="Last ferry").click()
    assert page.locator("#following").is_disabled()
    page.get_by_role("button", name="Brief").click()
    assert "window.render(input)" in page.locator("#body").inner_text()
    page.locator("#dismiss").click()
    page.fill("#query", "")
    page.locator("#tabs button").filter(has_text="Procedural").click()
    assert page.locator(".artifact").count() == 2
    page.locator("#log summary").first.click()
    assert page.locator("#log details[open] .pair img").count() == 2
    page.wait_for_function(
        "() => [...document.querySelectorAll('details[open] img')].every(img=>img.naturalWidth>0)"
    )
    for w in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({"width": w, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), w
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("button", name="Turned forms").click()
    assert page.evaluate("document.querySelector('dialog').scrollWidth <= innerWidth+1")
    page.close()
    assert not failures, failures


def inspect_portable(browser, report, temp):
    single = temp / "standalone.html"
    cli("pack", report / "report.json", "-o", single)
    page, failures = fresh_page(browser)
    page.goto(single.as_uri())
    assert page.locator(".cover img").evaluate_all(
        "els=>els.length===10 && els.every(i=>i.src.startsWith('data:image/webp')&&i.naturalWidth===1280)"
    )
    assert page.locator("#log .pair img").evaluate_all(
        "els=>els.length===20 && els.every(i=>i.src.startsWith('data:image/webp'))"
    )
    for filename in ("review.html", "checks.csv", "sheet.json", "report.json"):
        with page.expect_download() as pending:
            page.locator(f'a[download="{filename}"]').click()
        file = temp / ("downloaded-" + filename)
        pending.value.save_as(file)
        assert file.read_bytes() == (report / filename).read_bytes(), filename
    page.close()
    assert not failures, failures


def inspect_review(browser, report, temp):
    page, failures = fresh_page(browser)
    isolated = temp / "review.html"
    isolated.write_bytes((report / "review.html").read_bytes())
    page.goto(isolated.as_uri())
    assert page.locator("#log details").count() == 0
    assert page.locator(".status").count() == 0
    assert page.locator(".cover img").evaluate_all("els=>els.every(i=>i.src.startsWith('data:image/webp'))")
    assert not page.evaluate(
        "()=>Object.hasOwn(JSON.parse(document.querySelector('#data').textContent),'run')"
    )
    page.get_by_role("button", name="Reserve signs").click()
    page.locator(".selector").first.get_by_text("2", exact=True).click()
    page.locator(".selector").first.get_by_text("Unrated", exact=True).click()
    page.locator("#dismiss").click()
    page.fill("#alias", "test-export")
    with page.expect_download() as pending:
        page.locator("#save").click()
    output = temp / "blank.json"
    pending.value.save_as(output)
    response = json.loads(cli("reviews", report / "report.json", output))
    assert all(a["observed"] == 0 for t in response["distributions"].values() for a in t.values())
    page.close()
    assert not failures, failures


def inspect_kit(browser, report, temp):
    kit = temp / "kit"
    build_kit(report, kit)
    page, failures = fresh_page(browser)
    page.goto((kit / "START-HERE.html").as_uri())
    assert page.locator("a.work").count() == len(IDS)
    assert page.locator(".work img").evaluate_all("imgs=>imgs.every(img=>img.naturalWidth===1280)")
    for _ in range(2):
        for width in (320, 390, 768, 1440):
            page.set_viewport_size({"width": width, "height": 844})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        before = page.locator("h1").inner_text()
        page.locator("#language").click()
        assert page.locator("h1").inner_text() != before
    with page.expect_download() as pending:
        page.locator("a[download]").click()
    zipped = temp / "downloaded.zip"
    pending.value.save_as(zipped)
    with ZipFile(zipped) as z:
        assert sorted(z.namelist()) == sorted(f"{name}/prompt.md" for name in IDS)
        for name in IDS:
            assert z.read(f"{name}/prompt.md") == load(name).brief().encode()
    page.locator('a[href="artifacts/ferry.html"]').click()
    assert page.locator("main h1").inner_text().strip()
    page.go_back()
    page.locator("a.cta").click()
    assert page.locator(".artifact").count() == len(IDS)
    page.close()
    assert not failures, failures


def inspect_demos(browser):
    page, failures = fresh_page(browser)
    for name in IDS:
        page.goto((ROOT / "examples" / "reference" / name / "index.html").as_uri())
        assert page.locator("main h1").is_visible()
        assert page.locator("main h1").inner_text().strip()
    page.close()
    assert not failures, failures


def inspect_alternate(temp, browser, demo):
    """A second valid composition must satisfy the same public requirements."""
    base = ROOT / "examples" / "alternate"
    html = (base / "afterlight" / "index.html").read_bytes()
    assert sha(html) == read(base / "sha256.json")["afterlight"]
    folder = temp / "poster"
    output = temp / "poster-report"
    cli("prepare", folder, "--task", "afterlight")
    (folder / "afterlight" / "index.html").write_bytes(html)
    cli("inspect", folder)
    args = ["--browser", browser] if browser else []
    cli("evaluate", folder, "--trusted-local", "-o", output, "--strict", *args)
    other = audit(output / "report.json")["results"][0]
    primary = next(r for r in demo["results"] if r["id"] == "afterlight")
    assert other["source_sha256"] != primary["source_sha256"]
    for case in CASES:
        first = primary["cases"][case]
        second = other["cases"][case]
        assert first["frames"]["initial"]["sha256"] != second["frames"]["initial"]["sha256"]
        assert all(check["pass"] for check in second["tests"].values())


def external(temp, browser):
    folder = temp / "input"
    args = ["--trusted-local"] + (["--browser", browser] if browser else [])
    cli("prepare", folder, "--task", "tide", "--task", "salvage")
    sources, controls = references(["tide", "salvage"])
    cli("inspect", folder, code=1)
    for name, html in sources.items():
        (folder / name / "index.html").write_text(html, encoding="utf-8")
    cli("inspect", folder)
    # A synthetic HTML-like label must not become markup in a report.
    meta = read(folder / "run.json")
    meta["label"] = "</script><div id=should-never-be-an-element></div>"
    write_json(folder / "run.json", meta)
    cli("evaluate", folder, "-o", temp / "good", "--strict", *args)
    target = folder / "tide" / "index.html"
    target.write_text(mutate(sources["tide"], controls["tide"]), encoding="utf-8")
    (folder / "salvage" / "index.html").unlink()
    cli("evaluate", folder, "-o", temp / "bad", "--strict", *args, code=1)
    difference = cli("compare", temp / "good" / "report.json", temp / "bad" / "report.json")
    assert "-geometry" in difference and "salvage/main" in difference
    assert audit(temp / "bad" / "report.json")["summary"]["submitted"] == 1
    assert "<div id=should-never-be-an-element>" not in (temp / "good" / "index.html").read_text(
        encoding="utf-8"
    )
    assert "should-never-be-an-element" not in (temp / "good" / "review.html").read_text(encoding="utf-8")

    # The .invalid domain cannot resolve and the worker also forbids any fetch.
    target.write_text(
        """<!doctype html><html lang=en><title>Offline control</title>
      <main><h1>Placeholder</h1></main><script>window.render=()=>{
      fetch('https://blocked.invalid/data').catch(()=>{})}</script></html>""",
        encoding="utf-8",
    )
    cli("evaluate", folder, "-o", temp / "placeholder", *args)
    artifact = audit(temp / "placeholder" / "report.json")["results"][0]
    for case in artifact["cases"].values():
        assert not case["tests"]["offline"]["pass"]
        assert not any(case["tests"][key]["pass"] for key in load("tide").spec["checks"])
    first = next((temp / "good" / "frames").glob("*.webp"))
    first.write_bytes(b"invalid image")
    cli("audit", temp / "good" / "report.json", code=2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("--browser")
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError("Run smoke checks with Python assertions enabled")
    report = args.report.resolve()
    doc = audit(report / "report.json")
    assert all(c["detected"] for c in doc["controls"]) and len(doc["controls"]) == len(IDS)
    with (report / "checks.csv").open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
        assert len(rows) == len(CASES) * sum(len(load(t).checks) for t in IDS)
        assert all(row["passed"] == "1" for row in rows)
    binary = str(Path(args.browser).resolve()) if args.browser else None
    with tempfile.TemporaryDirectory() as d:
        temporary = Path(d)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=binary, args=["--disable-gpu"])
            try:
                inspect_timeouts(browser)
                inspect_gallery(browser, report)
                inspect_portable(browser, report, temporary)
                inspect_review(browser, report, temporary)
                inspect_demos(browser)
                inspect_kit(browser, report, temporary)
            finally:
                browser.close()
        inspect_alternate(temporary, binary, doc)
        external(temporary, binary)
    print("Gallery, masked packet, examples, alternate poster, submission CLI and evidence checks passed.")


if __name__ == "__main__":
    main()
