"""Audit offline resources and reproduce both release files from a fresh extraction."""
from base64 import b64decode
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import HTML, ROOT, build
from package import ARCHIVE, FILES, PREFIX, source_bytes


def require(condition, problem):
    if not condition:
        raise RuntimeError(problem)


class Audit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = {}
        self.policy = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "meta" and values.get("http-equiv") == "Content-Security-Policy":
            self.policy = values["content"]
        for field in ("src", "href", "poster", "action", "srcset"):
            if field in values:
                require(values[field].startswith("data:"), f"Unexpected {tag} {field}")
        if tag == "img":
            kind, data = values["src"].split(",", 1)
            require(kind == "data:image/webp;base64", "Non-WebP image")
            self.images[values["id"]] = b64decode(data, validate=True)


def main():
    html = HTML.read_bytes()
    require(html == build(), "Run scripts/package.py to refresh the release")
    text = html.decode("utf-8")
    audit = Audit()
    audit.feed(text)
    audit.close()
    for rule in ["default-src 'none'", "connect-src 'none'", "img-src data:"]:
        require(audit.policy and rule in audit.policy, "Missing content policy " + rule)
    require(not re.search(r"https?://|@import\b|\b(fetch|WebSocket|XMLHttpRequest)\s*\(", text),
            "Unexpected network code or resource")
    require((ROOT / "LICENSE").read_text(encoding="utf-8").strip() in text, "Missing license")
    require(set(audit.images) == {"nebula", "nucleus"}, "Unexpected image list")
    credits = (ROOT / "THIRD_PARTY.md").read_text(encoding="utf-8")
    for ident, file in [("nebula", "nebula.webp"), ("nucleus", "comet.webp")]:
        source = (ROOT / "art" / file).read_bytes()
        require(audit.images[ident] == source, file + " changed during assembly")
        require(sha256(source).hexdigest() in credits, "Refresh the asset manifest for " + file)
    print("Offline policy, embedded art, asset fingerprints and MIT license verified.")
    require(ARCHIVE.read_bytes() == source_bytes(), "Source archive does not match the project")
    with TemporaryDirectory() as directory, ZipFile(ARCHIVE) as archive:
        require(archive.namelist() == [PREFIX + path for path in FILES], "Unexpected file list")
        require(archive.testzip() is None, "CRC mismatch")
        for item in archive.infolist():
            require(item.external_attr >> 16 == 0o100644, "Unexpected mode")
            require(".." not in Path(item.filename).parts, "Unsafe path")
            require(archive.read(item) == (ROOT / item.filename[len(PREFIX):]).read_bytes(), item.filename)
        archive.extractall(directory)
        checkout = Path(directory) / PREFIX
        subprocess.run([sys.executable, "scripts/package.py"], cwd=checkout, check=True)
        for file in [HTML, ARCHIVE]:
            copy = checkout / "dist" / file.name
            require(file.read_bytes() == copy.read_bytes(), "Rebuild mismatch for " + file.name)
    print(f"Verified {len(FILES)} allowed public files. HTML and ZIP reproduce byte for byte.")


if __name__ == "__main__":
    main()
