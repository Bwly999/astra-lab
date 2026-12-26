"""Offline build checks. Python standard library, plus optional Node syntax check."""

from pathlib import Path
from html.parser import HTMLParser
import base64
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build
import package

ROOT = build.ROOT


class Inspector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.references = []
        self.hyperlinks = []
        self.styles = []
        self.scripts = []
        self.csp = ""
        self.block = None

    def handle_starttag(self, tag, attrs):
        params = dict(attrs)
        if "id" in params:
            self.ids.append(params["id"])
        for attr in ["src", "href", "xlink:href", "poster", "srcset", "action", "formaction"]:
            if attr in params:
                source = params[attr]
                if source.startswith("#"):
                    self.references.append(source[1:])
                else:
                    self.hyperlinks.append(source)
        if tag in ("script", "style"):
            self.block = tag
        if tag == "meta" and params.get("http-equiv", "").lower() == "content-security-policy":
            self.csp = params.get("content", "")

    def handle_endtag(self, tag):
        if self.block == tag:
            self.block = None

    def handle_data(self, data):
        if self.block == "script":
            self.scripts.append(data)
        if self.block == "style":
            self.styles.append(data)


def webp_dimensions(raw):
    assert raw[0:4] == b"RIFF" and raw[8:12] == b"WEBP"

    def uint(start, length):
        return int.from_bytes(raw[start : start + length], "little")

    kind = raw[12:16]
    if kind == b"VP8X":
        return uint(24, 3) + 1, uint(27, 3) + 1
    if kind == b"VP8 ":
        return uint(26, 2) & 0x3FFF, uint(28, 2) & 0x3FFF
    if kind == b"VP8L":
        return 1 + (uint(21, 4) & 0x3FFF), 1 + ((uint(21, 4) >> 14) & 0x3FFF)
    raise ValueError(kind)


class Portable(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.file = build.build(Path(cls.tmp.name) / "猫猫大盗.html")
        cls.page = cls.file.read_text(encoding="utf-8")
        cls.inspect = Inspector()
        cls.inspect.feed(cls.page)
        cls.inspect.close()
        start = cls.page.index("const BUNDLE=") + len("const BUNDLE=")
        cls.data = json.JSONDecoder().raw_decode(cls.page[start:])[0]

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_repeatable(self):
        second = build.build(Path(self.tmp.name) / "second.html")
        self.assertEqual(second.read_bytes(), self.file.read_bytes())
        self.assertIn((ROOT / "LICENSE").read_text(encoding="utf-8").strip(), self.page)
        self.assertNotIn("/* GAME */", self.page)
        self.assertNotIn("@icon(", self.page)

    def test_no_external_requests(self):
        doc = self.inspect
        self.assertEqual(len(doc.hyperlinks), 1)
        self.assertTrue(doc.hyperlinks[0].startswith("data:image/svg+xml;base64,"))
        icon = base64.b64decode(doc.hyperlinks[0].split(",", 1)[1], validate=True).decode()
        self.assertEqual(icon, (ROOT / "src" / "favicon.svg").read_text(encoding="utf-8"))
        self.assertNotRegex(icon, r"(?i)src=|href=|url\(")
        self.assertEqual(len(doc.scripts), 1)
        self.assertEqual(len(doc.styles), 1)
        self.assertIn("default-src 'none'", doc.csp)
        self.assertIn("img-src data:", doc.csp)
        self.assertNotIn("unsafe-eval", doc.csp)
        self.assertNotRegex(doc.styles[0], r'(?i)@import|url\(\s*["\']?(?!#|data:)')
        self.assertNotRegex(doc.scripts[0], r"\b(?:import|fetch|open|eval|sendBeacon)\s*\(")
        self.assertNotRegex(doc.scripts[0], r"\b(?:XMLHttpRequest|WebSocket|EventSource|serviceWorker)\b")

    def test_local_icons(self):
        doc = self.inspect
        self.assertEqual(len(doc.ids), len(set(doc.ids)))
        self.assertFalse(set(doc.references) - set(doc.ids))
        for name in (
            "paw",
            "eye",
            "cat",
            "fish",
            "box",
            "wind",
            "read",
            "muted",
            "spark",
            "check",
            "pointer",
        ):
            self.assertIn("i-" + name, doc.ids)

    def test_baked_files(self):
        dims = {}
        self.assertEqual(len(self.data["img"]), 5 + len(self.data["levels"]))
        for name, encoded in self.data["img"].items():
            url, payload = encoded.split(",", 1)
            self.assertEqual(url, "data:image/webp;base64")
            raw = base64.b64decode(payload, validate=True)
            self.assertEqual(raw, (ROOT / "assets" / (name + ".webp")).read_bytes())
            dims[name] = webp_dimensions(raw)
            if name.startswith("room"):
                self.assertEqual(dims[name], (1496, 1331))
        self.assertGreater(dims["cover0"][0], dims["cover0"][1])
        self.assertLess(dims["cover1"][0], dims["cover1"][1])
        for key, atlas in self.data["atlas"].items():
            self.assertEqual(atlas, json.loads((ROOT / "assets" / (key + ".json")).read_text()))
            width, height = dims[key]
            for piece, frames in atlas["frames"].items():
                self.assertTrue(frames, piece)
                for x, y, w, h, dx, dy, z in frames:
                    self.assertGreater(min(w, h), 0)
                    self.assertGreaterEqual(min(x, y), 0)
                    self.assertLessEqual(x + w, width, piece)
                    self.assertLessEqual(y + h, height, piece)

    def test_level_source(self):
        self.assertEqual(
            self.data["levels"], json.loads((ROOT / "src" / "levels.json").read_text(encoding="utf-8"))
        )

    def test_public_archive(self):
        """The release includes the standalone build inputs, never a local checkout."""
        temp = Path(self.tmp.name)
        release = package.package(temp / "SOURCE.zip")
        names = package.public_files()
        self.assertTrue(
            {"LICENSE", "README.md", "THIRD_PARTY.md", "HOW_TO_PLAY.md", "RELEASE.md"}.issubset(names)
        )
        with ZipFile(release) as archive:
            for item in archive.infolist():
                path = Path(item.filename)
                self.assertEqual(path.parts[0], package.FOLDER)
                self.assertFalse(
                    set(path.parts) & {"..", ".git", "dist", "node_modules", ".env", "__pycache__"}
                )
                self.assertFalse(item.extra)
                self.assertEqual(item.external_attr >> 16, 0o100644)
            archive.extractall(temp)
        source = temp / package.FOLDER
        subprocess.run([sys.executable, source / "tools/build.py"], cwd=source, check=True)
        self.assertEqual((source / "dist/猫猫大盗.html").read_bytes(), self.file.read_bytes())
        subprocess.run([sys.executable, source / "tools/package.py"], cwd=source, check=True)
        self.assertEqual((source / "dist/SOURCE.zip").read_bytes(), release.read_bytes())

    @unittest.skipUnless(shutil.which("node"), "Install Node to check bundled syntax")
    def test_inline_script_syntax(self):
        subprocess.run(["node", "--check"], input=self.inspect.scripts[0].encode("utf-8"), check=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
