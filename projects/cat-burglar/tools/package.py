"""Build the public source archive from an explicit, auditable allowlist."""

import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FOLDER = "cat-burglar"
# Keeping this list explicit prevents private project settings, caches, raw
# renders, nested archives and locally installed tools from entering a release.
MEMBERS = {
    "": ".gitattributes .gitignore README.md HOW_TO_PLAY.md RELEASE.md LICENSE THIRD_PARTY.md",
    "art": """
        actors.py cover.py export.py finish.py interior.py marmalade.py pack.py
        requirements.txt roommate.py rooms.py sets.py studio.py study.py toys.py
    """,
    "assets": """
        cat.json cat.webp cover0.webp cover1.webp room0.webp room1.webp
        room2.webp room3.webp room4.webp room5.webp tao.json tao.webp toys.json toys.webp
    """,
    "docs": "DEVELOPMENT.md gameplay.webp mobile.webp",
    "src": """
        app.mjs favicon.svg geometry.mjs icons.svg index.html input.mjs levels.json
        panels.mjs scene.mjs simulation.mjs sound.mjs style.css title.svg
    """,
    "tests": """
        audio.py browser.py capture.py layout.py logic.test.mjs medals.json playthrough.py
        portable.py realtime.py routes.json
    """,
    "tools": "build.py package.py render.py",
}


def public_files():
    names = []
    for directory, members in MEMBERS.items():
        for name in members.split():
            path = ROOT / directory / name
            if path.resolve() != path or not path.is_file():
                raise ValueError(f"Missing source file or unexpected symlink: {path}")
            names.append(path.relative_to(ROOT).as_posix())
    if len(names) != len(set(names)):
        raise ValueError("Repeated release path")
    return sorted(names)


def package(out):
    names = public_files()
    if out.resolve() in [ROOT / path for path in names]:
        raise ValueError("Output path conflicts with a source file")
    out.parent.mkdir(exist_ok=True, parents=True)
    with ZipFile(out, mode="w") as archive:
        for path in names:
            # Do not embed local clocks, permission bits, extra fields or xattrs.
            item = ZipInfo(f"{FOLDER}/{path}", (2026, 12, 26, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, (ROOT / path).read_bytes(), ZIP_DEFLATED, 9)
    with ZipFile(out) as finished:
        if finished.testzip() or finished.namelist() != [f"{FOLDER}/{p}" for p in names]:
            raise ValueError("Invalid source archive")
    print(f"{out} ({out.stat().st_size:,} bytes, {len(names)} files)")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("-o", "--output", type=Path, default=ROOT / "dist" / "SOURCE.zip")
    package(parser.parse_args().output)
