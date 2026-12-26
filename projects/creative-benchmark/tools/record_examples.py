"""Record a compact calibration snapshot from a verified full demo, with a fresh gallery image."""

import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from astra.gallery import model, page
from astra.reports import audit
from astra.scoring import passed
from astra.submissions import write_json
from astra.suite import IDS, require


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory", type=Path, help="Complete bundled demo including controls")
    p.add_argument("--out", type=Path, required=True, help="A new directory for the compact evidence")
    p.add_argument("--browser")
    args = p.parse_args()
    directory = args.directory.resolve()
    doc = audit(directory / "report.json")
    require(
        doc["run"]["kind"] == "reference"
        and tuple(doc["run"]["tasks"]) == IDS
        and doc["challenge_seed"] is None
        and passed(doc["results"])
        and len(doc["controls"]) == len(IDS)
        and all(c["detected"] for c in doc["controls"]),
        "Expected a clean full reference demonstration",
    )
    # Only run the trusted, regenerated report application.
    require(
        (directory / "index.html").read_text(encoding="utf-8") == page(model(directory, doc, False)),
        "Local gallery does not match this release",
    )
    args.out.mkdir(parents=True, exist_ok=False)
    snapshots = {
        "scope": "Bundled references and intentional negative controls only. No model runs or human judgments.",
        "suite_sha256": doc["run"]["suite_sha256"],
        "sample_id": doc["sample_id"],
        "version": doc["version"],
        "environment": doc["environment"],
        "browsers": sorted(set(item["browser"] for item in doc["results"])),
        "summary": doc["summary"],
        "sources": {r["id"]: r["source_sha256"] for r in doc["results"]},
        "check_count": sum(len(c["tests"]) for r in doc["results"] for c in r["cases"].values()),
        "loss_count": sum(len(keys) for c in doc["controls"] for keys in c["losses"].values()),
        "controls": doc["controls"],
    }
    write_json(args.out / "calibration.json", snapshots)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser, args=["--disable-gpu"])
        try:
            tab = browser.new_page(
                viewport={"width": 1440, "height": 930}, offline=True, reduced_motion="reduce"
            )
            tab.goto((directory / "index.html").as_uri())
            tab.wait_for_function("() => document.querySelectorAll('.cover img').length === 10")
            tab.evaluate(
                "async () => Promise.all([...document.querySelectorAll('.cover img')].map(img=>img.decode()))"
            )
            tab.screenshot(path=args.out / "gallery.png")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
