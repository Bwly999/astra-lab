"""Build a self-contained release HTML and a deterministic public source archive."""
from hashlib import sha256
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from build import HTML, MODS, ROOT, build

ARCHIVE = HTML.parent / "Cosmic-Creator-SOURCE.zip"
PREFIX = "cosmic-creator/"
# Opt in to every published file. Never include local environment files,
# generated tests, downloads, caches, Git history or the working tree wholesale.
FILES = tuple(sorted([
    ".gitignore", "LICENSE", "README.md", "RELEASE.md", "THIRD_PARTY.md",
    "requirements-art.txt", "requirements-test.txt",
    "docs/玩法指南.md", "docs/物理模型.md", "docs/测试记录.md",
    "art/comet.py", "art/encode.py", "art/nebula.py", "art/nebula.webp", "art/comet.webp",
    "scripts/build.py", "scripts/package.py", "scripts/preview.py", "scripts/find-eight.mjs",
    "src/shell.html", "src/base.css", "src/style.css",
    *(f"src/{name}.mjs" for name in MODS),
    "tests/dynamics.test.mjs", "tests/game.test.mjs", "tests/browser.py", "tests/release.py"
]))


def source_bytes():
    output = BytesIO()
    if len(set(FILES)) != len(FILES):
        raise ValueError("Duplicate source entry")
    with ZipFile(output, "w") as archive:
        for name in FILES:
            source = ROOT / name
            if not source.is_file() or source.resolve() != source or ROOT not in source.parents:
                raise ValueError(f"Missing source or unexpected link: {name}")
            info = ZipInfo(PREFIX + name, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            method = ZIP_STORED if source.suffix == ".webp" else ZIP_DEFLATED
            archive.writestr(info, source.read_bytes(), compress_type=method, compresslevel=9)
    return output.getvalue()


def main():
    html, archive = build(), source_bytes()
    HTML.parent.mkdir(parents=True, exist_ok=True)
    for file, data in [(HTML, html), (ARCHIVE, archive)]:
        file.write_bytes(data)
        print(f"{file.name}   {len(data):,} bytes   sha256 {sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
