"""Deterministic, allow-listed public source archive and offline build check."""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import subprocess
import sys

from build import ROOT, OUTPUT, build

PUBLIC_FILES = {
    ".gitattributes",
    ".gitignore",
    "LICENSE",
    "README.md",
    "THIRD_PARTY.md",
    "RELEASE_NOTES.md",
    "requirements-dev.txt",
}
FOLDERS = {
    "src": {".mjs", ".html", ".css"},
    "assets": {".webp", ".svg", ".woff2"},
    "docs": {".md", ".webp", ".json"},
    "licenses": {".txt"},
    "tools": {".py", ".sh"},
    "tests": {".mjs", ".py"},
}
PREFIX = "wanwu-chaiqian"
ARCHIVE = OUTPUT.with_name("万物拆迁-SOURCE.zip")


def public_sources():
    paths = [ROOT / name for name in PUBLIC_FILES]
    for folder, suffixes in FOLDERS.items():
        for item in (ROOT / folder).iterdir():
            if item.is_file() and not item.name.startswith(".") and item.suffix in suffixes:
                paths.append(item)
    for item in sorted(paths):
        if item.is_symlink() or not item.is_file() or ROOT not in item.resolve().parents:
            raise ValueError("Invalid source file " + str(item))
        yield item


def package():
    build()
    with ZipFile(ARCHIVE, "w", ZIP_DEFLATED, compresslevel=9) as z:
        for path in public_sources():
            name = PREFIX + "/" + path.relative_to(ROOT).as_posix()
            info = ZipInfo(name, (2026, 12, 26, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if path.suffix == ".sh" else 0o100644) << 16
            z.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    work = ROOT / ".build"
    work.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=work) as tmp:
        with ZipFile(ARCHIVE) as z:
            if z.testzip() is not None:
                raise ValueError("Damaged source archive")
            z.extractall(tmp)
            print("Archive entries", len(z.namelist()))
        isolated = Path(tmp) / PREFIX
        subprocess.run(
            [sys.executable, "-I", "tools/build.py"], cwd=isolated, check=True, stdout=subprocess.PIPE
        )
        if (isolated / "dist" / OUTPUT.name).read_bytes() != OUTPUT.read_bytes():
            raise RuntimeError("Freshly extracted build differs")
    print("Isolated rebuild matches")
    for item in [OUTPUT, ARCHIVE]:
        print(sha256(item.read_bytes()).hexdigest(), item.name, item.stat().st_size)


if __name__ == "__main__":
    package()
