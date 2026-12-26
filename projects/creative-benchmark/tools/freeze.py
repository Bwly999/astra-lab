"""Maintainer tool. Re-freeze only after reviewing task, worker and fixture changes."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from astra.submissions import EXAMPLES, validate_control, write_json
from astra.suite import IDS, ROOT, dataset_manifest, parse, sha, verify


def main():
    manifest = dataset_manifest()
    hashes = {}
    for name in IDS:
        html = (EXAMPLES / "reference" / name / "index.html").read_bytes()
        recipe = (EXAMPLES / "controls" / f"{name}.json").read_bytes()
        validate_control(name, parse(recipe), html.decode())
        hashes[name] = {"source": sha(html), "control": sha(recipe)}
    write_json(ROOT / "manifest.json", manifest)
    write_json(EXAMPLES / "sha256.json", hashes)
    alternate = EXAMPLES / "alternate"
    write_json(
        alternate / "sha256.json",
        {p.parent.name: sha(p.read_bytes()) for p in sorted(alternate.glob("*/index.html"))},
    )
    print(verify())


if __name__ == "__main__":
    main()
