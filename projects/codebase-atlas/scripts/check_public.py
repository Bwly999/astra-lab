"""Opt-in smoke tests. Download two fixed, licensed releases and discard their maps."""

import hashlib
import io
import json
import subprocess
import tarfile
import tempfile
import urllib.request
import zipfile
from base64 import b64encode
from pathlib import Path, PurePosixPath

PACKAGING_URL = (
    "https://files.pythonhosted.org/packages/20/12/"
    "38679034af332785aac8774540895e234f4d07f7545804097de4b666afd8/"
    "packaging-25.0-py3-none-any.whl"
)
PACKAGING_HASH = "29572ef2b1f17581046b3a2227d5c611fb25ec70ca1ba8554b24b0e69331a484"
ARRAY_URL = "https://registry.npmjs.org/d3-array/-/d3-array-3.2.4.tgz"
ARRAY_HASH = (
    "tdQAmyA18i4J7wprpYq8ClcxZy3SC31QMeByyCFyRt7BVHdREQZ5lpzoe5mFEYZUWe+oq8HBvk9JjpibyEV4Jg=="
)


def fetch(url, expected):
    with urllib.request.urlopen(url, timeout=30) as stream:
        raw = stream.read(1024 * 1024)
    actual = (
        hashlib.sha256(raw).hexdigest()
        if expected == PACKAGING_HASH
        else b64encode(hashlib.sha512(raw).digest()).decode()
    )
    if actual != expected:
        raise RuntimeError("Release checksum mismatch. Refusing to extract files.")
    return io.BytesIO(raw)


def save(root, path, content):
    rel = PurePosixPath(path)
    if rel.is_absolute() or ".." in rel.parts or "\\" in path or ":" in path:
        raise ValueError("Unexpected path in public test archive")
    out = root / rel
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_bytes(content)


def packaging(root):
    # Dual-licensed Apache-2.0 OR BSD-2-Clause. Preserve license files in the temporary copy.
    with zipfile.ZipFile(fetch(PACKAGING_URL, PACKAGING_HASH)) as release:
        for name in release.namelist():
            if (
                name.startswith("packaging/")
                and name.endswith(".py")
                or "/licenses/LICENSE" in name
            ):
                save(root, name, release.read(name))
    assert len(list(root.rglob("LICENSE*"))) >= 2
    return {
        ("packaging/requirements.py", "packaging/specifiers.py"),
        ("packaging/markers.py", "packaging/_parser.py"),
    }


def array(root):
    # ISC. Read only ordinary source and license members, without tar extraction.
    with tarfile.open(fileobj=fetch(ARRAY_URL, ARRAY_HASH), mode="r:gz") as release:
        for item in release:
            if not item.isfile() or not item.name.startswith("package/"):
                continue
            name = item.name.removeprefix("package/")
            if name == "LICENSE" or (name.startswith("src/") and name.endswith(".js")):
                save(root, name, release.extractfile(item).read())
    assert (root / "LICENSE").is_file()
    return {("src/index.js", "src/max.js"), ("src/median.js", "src/quantile.js")}


def run(name, fixture):
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        subject = work / name
        expected = fixture(subject)
        graph, atlas = work / "graph.json", work / "map.html"
        subprocess.run(
            ["codebase-atlas", "scan", str(subject), "--json", str(graph), "-o", str(atlas)],
            check=True,
            capture_output=True,
        )
        files = json.loads(graph.read_text(encoding="utf-8"))["head"]["files"]
        assert files and all(f["status"] == "ok" for f in files)
        links = {(f["path"], d["target"]) for f in files for d in f["imports"] if d["target"]}
        assert expected <= links, sorted(expected - links)
        assert atlas.read_bytes().startswith(b"<!doctype html>")
        unresolved = sum(
            d["resolution"] not in {"local", "external"} for f in files for d in f["imports"]
        )
        print(
            f"{name} | {len(files)} parsed | {len(links)} local pairs | "
            f"{unresolved} unresolved | {len(expected)} required pairs verified"
        )


if __name__ == "__main__":
    run("packaging-25.0", packaging)
    run("d3-array-3.2.4", array)
