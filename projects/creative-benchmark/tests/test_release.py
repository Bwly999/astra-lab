"""Cross-check the public release, docs and recorded example evidence."""

import re
import tomllib
import unittest
from pathlib import Path

from astra import __version__
from astra.submissions import EXAMPLES, references
from astra.suite import CASES, IDS, PROTOCOL, ROOT, load, read, sha, verify

BASE = Path(__file__).resolve().parents[1]


class ReleaseTests(unittest.TestCase):
    def test_all_assets_are_manifested(self):
        self.assertEqual({d.name for d in (ROOT / "tasks").iterdir() if d.is_dir()}, set(IDS))
        self.assertEqual({d.name for d in (EXAMPLES / "reference").iterdir() if d.is_dir()}, set(IDS))
        self.assertEqual({d.stem for d in (EXAMPLES / "controls").glob("*.json")}, set(IDS))
        for name in IDS:
            self.assertEqual({p.stem for p in (ROOT / "tasks" / name / "cases").glob("*.json")}, set(CASES))
        config = tomllib.loads((BASE / "pyproject.toml").read_text(encoding="utf-8"))
        self.assertEqual(config["project"]["version"], __version__)
        self.assertEqual(config["project"]["license"], PROTOCOL["license"])

    def test_alternate_positive_control(self):
        alternate = EXAMPLES / "alternate"
        html = (alternate / "afterlight" / "index.html").read_bytes()
        self.assertEqual(read(alternate / "sha256.json"), {"afterlight": sha(html)})
        self.assertNotEqual(sha(html), read(EXAMPLES / "sha256.json")["afterlight"]["source"])
        self.assertIn(b"window.render", html)
        self.assertLessEqual(len(html), 262144)

    def test_calibration_belongs_to_actual_release(self):
        record = read(BASE / "docs" / "evidence" / "calibration.json")
        self.assertEqual(record["suite_sha256"], verify())
        sources, ops = references(IDS)
        self.assertEqual(record["sources"], {key: sha(s.encode()) for key, s in sources.items()})
        self.assertEqual(record["check_count"], sum(len(load(n).checks) for n in IDS) * len(CASES))
        self.assertEqual(
            record["loss_count"],
            sum(len(failures) for c in record["controls"] for failures in c["losses"].values()),
        )
        self.assertEqual([c["targets"] for c in record["controls"]], [ops[n]["fails"] for n in IDS])
        self.assertEqual(set(record["summary"]["human"].values()), {None})

    def test_local_document_links(self):
        docs = list(BASE.glob("*.md")) + list((BASE / "docs").glob("*.md")) + [EXAMPLES / "README.md"]
        for doc in docs:
            links = re.findall(r"\]\(([^)\s]+)\)", doc.read_text(encoding="utf-8"))
            for link in links:
                if link.startswith(("https://", "#")):
                    continue
                destination = (doc.parent / link.split("#")[0]).resolve()
                self.assertTrue(
                    destination.is_relative_to(BASE) and destination.exists(), f"{doc.name} {link}"
                )

    def test_reference_documents_are_standalone(self):
        sources, _ = references(IDS)
        for name, html in sources.items():
            self.assertNotRegex(html, r'(?i)(?:src|href)\s*=\s*["\']https?://')
            self.assertNotRegex(html, r'(?i)(?:@import|url\()\s*["\']?https?://')
            self.assertIn("window.render", html, name)
            self.assertLessEqual(len(html.encode()), 262144)
