"""Restore original CRUX evidence from this checkout. Python 3.12, offline.

The archive directory contains one copy of each distinct binary not already
linked directly from a project page. SHA256SUMS records every historical path.
This script checks all payloads before writing any missing file. It never
extracts an archive entry as a path and never replaces an existing file.
"""
from hashlib import sha256
from pathlib import Path
import re
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
EXTENSIONS = {".pptx", ".pdf", ".png"}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def safe_path(name):
    check(re.fullmatch(r"[a-zA-Z0-9_./-]+", name), "Invalid filename")
    parts = name.split("/")
    check(not any(part in ("", ".", "..") for part in parts), name)
    path = ROOT
    for part in parts:
        path /= part
        check(not path.is_symlink(), f"Symlink refused at {name}")
    return path


def restore():
    expected = {}
    for line in safe_path("SHA256SUMS").read_text(encoding="utf-8").splitlines():
        digest, name = line.split("  ", 1)
        check(re.fullmatch(r"[0-9a-f]{64}", digest), "Invalid SHA-256")
        safe_path(name)
        check(name not in expected, f"Duplicate entry {name}")
        expected[name] = digest
    assets = {name: h for name, h in expected.items() if Path(name).suffix in EXTENSIONS}
    bundles = sorted(n for n in expected if n.startswith("evidence/") and n.endswith(".zip"))
    check(len(assets) == 986 and bundles, "Unexpected inventory for CRUX Pilot 01")
    payloads, missing = {}, []
    for name, digest in assets.items():
        path = safe_path(name)
        if path.exists():
            data = path.read_bytes()
            check(sha256(data).hexdigest() == digest, f"Existing file differs at {name}")
            payloads[digest] = data
        else:
            missing.append(name)
    archived = set()
    for name in bundles:
        path = safe_path(name)
        check(sha256(path.read_bytes()).hexdigest() == expected[name], f"Invalid bundle {name}")
        with ZipFile(path) as archive:
            for info in archive.infolist():
                member = info.filename
                check(member in assets and member not in archived, f"Unexpected entry in {name}")
                check(0 < info.file_size < 2_000_000, f"Unexpected size for {member}")
                archived.add(member)
                data = archive.read(info)
                digest = assets[member]
                check(sha256(data).hexdigest() == digest, f"Digest mismatch in {name}")
                payloads[digest] = data
    check(set(assets.values()) == set(payloads), "Missing evidence. Download the complete repository.")
    for name in missing:
        path = safe_path(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as stream:
            stream.write(payloads[assets[name]])
    print(f"Validated {len(assets)} original files. Restored {len(missing)} missing paths.")


if __name__ == "__main__":
    restore()
