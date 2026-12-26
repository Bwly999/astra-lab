"""Package only the enumerated release inputs. Requires Python 3.9+."""

import argparse
import hashlib
import io
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
PREFIX = "intelligence-epoch/"
FILES = {
    "": ".gitattributes .gitignore LICENSE README.md index.html package.json preview.png",
    "docs": "coast.png gallery.png trial.png trace.png ending.png playtest.md mechanics.md soak.csv",
    "src": """
        app.js catalog.js circuit.js compare.js demos.js dialogs.js engine.js
        eras.js format.js icons.js installations.js kite.js observations.js
        page.html panels.js pixel.js postcard.js presentation.js questions.js
        room.js sky.js souvenirs.js storage.js style.css traces.js
    """,
    "tools": "build.mjs package.py preview.cjs sim.mjs",
    "tests": """
        balance.mjs browser.cjs collector.cjs content.test.mjs engine.test.mjs examples.mjs flight.cjs
        harness.cjs inspect_deck.py portable.cjs recovery.cjs release.py soak.cjs storage.test.mjs
    """,
}


def contents():
    entries = {}
    for folder, files in FILES.items():
        for name in files.split():
            path = ROOT / folder / name
            if path.resolve() != path or not path.is_file():
                raise ValueError(f"Expected a regular release input at {path}")
            entries[path.relative_to(ROOT).as_posix()] = path.read_bytes()
    # Missing new sources would make a valid-looking, incomplete release.
    for folder in ("src", "tools", "tests"):
        for path in (ROOT / folder).glob("*"):
            if path.suffix in {".py", ".cjs", ".mjs", ".js", ".css", ".html"}:
                if path.relative_to(ROOT).as_posix() not in entries:
                    raise ValueError(f"Unlisted release input at {path}")
    return entries


def archive(entries):
    buf = io.BytesIO()
    with ZipFile(buf, "w") as z:
        for name, data in sorted(entries.items()):
            entry = ZipInfo(PREFIX + name, (2026, 12, 21, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    buf.seek(0)
    with ZipFile(buf) as z:
        if z.testzip() or len(z.infolist()) != len(entries):
            raise ValueError("ZIP verification failed")
        for name, data in entries.items():
            if z.read(PREFIX + name) != data:
                raise ValueError(f"Content mismatch for {name}")
    return buf.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "dist")
    out = parser.parse_args().out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    items = contents()
    for filename, data in [
        ("Intelligence-Epoch.html", items["index.html"]),
        ("intelligence-epoch-preview.png", items["preview.png"]),
        ("intelligence-epoch-source.zip", archive(items)),
    ]:
        target = out / filename
        if target.is_symlink():
            raise ValueError(f"Expected a regular file at {target}")
        target.write_bytes(data)
        print(f"{hashlib.sha256(data).hexdigest()}  {target}  ({len(data)} bytes)")


if __name__ == "__main__":
    main()
