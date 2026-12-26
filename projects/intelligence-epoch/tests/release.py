"""Rebuild the game and the ZIP from a clean extraction, without npm installs."""

from pathlib import Path, PurePosixPath
import hashlib
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
HTML = "Intelligence-Epoch.html"
IMAGE = "intelligence-epoch-preview.png"
SOURCE = "intelligence-epoch-source.zip"
PREFIX = "intelligence-epoch"


def require(check, message):
    if not check:
        raise ValueError(message)


def pack(root, dest):
    subprocess.run(
        [sys.executable, "tools/package.py", "--out", str(dest)], cwd=root, check=True
    )


def verify(base):
    output = base / "output"
    pack(ROOT, output)
    with zipfile.ZipFile(output / SOURCE) as archive:
        names = archive.namelist()
        require(names == sorted(set(names)), "Archive entries must be unique and sorted")
        for entry in archive.infolist():
            parts = PurePosixPath(entry.filename).parts
            require(parts[0] == PREFIX and ".." not in parts, "Invalid archive path")
            require(entry.external_attr >> 16 == 0o100644, "Expected a regular file")
            require(
                not set(parts) & {".git", "node_modules", "reports", ".env", "dist"},
                "Unexpected local metadata in release",
            )
            original = ROOT.joinpath(*parts[1:])
            require(archive.read(entry) == original.read_bytes(), str(original))
        archive.extractall(base)
    clone = base / PREFIX
    # Reconstruct from sources alone. The release file is checked separately.
    (clone / "index.html").rename(base / "bundled.html")
    subprocess.run(["node", "tools/build.mjs"], cwd=clone, check=True)
    require(
        (clone / "index.html").read_bytes() == (base / "bundled.html").read_bytes(),
        "The HTML in the archive was stale",
    )
    cases = sorted((clone / "tests").glob("*.test.mjs"))
    require(len(cases) > 0, "No tests found in the archive")
    subprocess.run(["node", "--test", *map(str, cases)], cwd=clone, check=True)
    second = base / "second"
    pack(clone, second)
    for name in (HTML, IMAGE, SOURCE):
        data = (output / name).read_bytes()
        require(data == (second / name).read_bytes(), f"Reproduction mismatch in {name}")
        print(f"Verified {name} {hashlib.sha256(data).hexdigest()}")
    print(f"PASS: all {len(names)} entries and all three release artifacts reproduced")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="intelligence-epoch-") as tmp:
        verify(Path(tmp))
