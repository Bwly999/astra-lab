import contextlib
import io
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path

from astra.__main__ import parser, run
from astra.reports import audit, compare, sample_id
from astra.submissions import write_json
from astra.suite import read
from tools.make_kit import build as build_kit


class ReportTests(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.path = Path(d.name)
        submission = self.path / "in"
        self.inbox = submission
        self.result = self.path / "initial"
        self.doc = self.result / "report.json"
        self.invoke("prepare", submission, "--task", "tide")
        info = read(submission / "run.json")
        info["label"] = "</script><script>example_malicious_label()</script>"
        write_json(submission / "run.json", info)
        self.assertEqual(self.invoke("inspect", submission), 1)
        status = self.invoke("evaluate", submission, "--trusted-local", "--strict", "-o", self.result)
        self.assertEqual(status, 1)

    def invoke(self, *parts):
        with contextlib.redirect_stdout(io.StringIO()):
            return run(parser().parse_args([str(s) for s in parts]))

    def test_incomplete_artifact_and_gallery_mask(self):
        doc = audit(self.doc)
        self.assertEqual(doc["summary"]["submitted"], 0)
        self.assertEqual(doc["summary"]["unobserved_cases"], 3)
        self.assertEqual(set(doc["summary"]["macro_percent"].values()), {0})
        gallery = (self.result / "index.html").read_text(encoding="utf-8")
        packet = (self.result / "review.html").read_text(encoding="utf-8")
        self.assertNotIn("<script>example_malicious_label()", gallery)
        self.assertNotIn("example_malicious_label", packet)
        self.assertNotIn('"macro_percent":', packet)
        self.assertNotIn('"source_sha256":', packet)
        self.assertNotIn("window.render = function", packet)
        self.assertIn("Content-Security-Policy", gallery)
        self.assertNotIn(str(self.path), gallery)
        self.assertEqual(len((self.result / "checks.csv").read_text().splitlines()), 37)

    def test_fingerprint_and_score_tampering(self):
        doc = read(self.doc)
        for key in ("sample_id", "challenge_seed"):
            bad = {**doc, key: 1}
            write_json(self.doc, bad)
            with self.assertRaises(ValueError):
                audit(self.doc)
        doc["summary"]["macro_percent"]["access"] = 100
        write_json(self.doc, doc)
        with self.assertRaises(ValueError):
            audit(self.doc)

    def test_prevent_deriving_paths_from_output(self):
        doc = read(self.doc)
        doc["results"][0]["cases"]["main"]["frames"]["bad"] = {"path": "../irrelevant", "sha256": "test"}
        doc["sample_id"] = sample_id(doc["results"], doc["run"]["suite_sha256"])
        write_json(self.doc, doc)
        with self.assertRaisesRegex(ValueError, "image path"):
            audit(self.doc)

    def test_audit_rejects_changed_provenance_and_protocol(self):
        original = read(self.doc)
        for path, value in [
            (("run", "kind"), "model"),
            (("run", "attempt"), True),
            (("run", "extra"), "unexpected"),
            (("environment", "adapter"), "unknown"),
            (("environment", "browser_settings", "device_scale_factor"), True),
            (("environment", "case_viewports", "main", "width"), 640),
            (("environment", "started_utc"), "2030-01-01T01:00:00"),
            (("summary", "macro_percent", "data"), False),
            (("results", 0, "cases", "main", "tests", "load", "detail"), ["invalid"]),
            (("results", 0, "cases", "main", "issue"), ""),
        ]:
            with self.subTest(path=path):
                trial = deepcopy(original)
                obj = trial
                for key in path[:-1]:
                    obj = obj[key]
                obj[path[-1]] = value
                write_json(self.doc, trial)
                with self.assertRaises(ValueError):
                    audit(self.doc)

    def test_reference_kit_refuses_external_submissions(self):
        dest = self.path / "kit"
        with self.assertRaisesRegex(ValueError, "unseeded"):
            build_kit(self.result, dest)
        self.assertFalse(dest.exists())

    def test_csv_must_match_if_present(self):
        matrix = self.result / "checks.csv"
        rows = matrix.read_bytes()
        self.assertIn(b",0\r\n", rows)
        matrix.write_bytes(rows.replace(b",0\r\n", b",1\r\n", 1))
        with self.assertRaisesRegex(ValueError, "CSV"):
            audit(self.doc)
        matrix.unlink()
        self.assertEqual(audit(self.doc)["summary"]["submitted"], 0)

    def test_runner_python_is_part_of_a_matched_comparison(self):
        other = self.result / "other.json"
        doc = read(self.doc)
        doc["environment"]["runner_python"] = "0.0.0"
        write_json(other, doc)
        with self.assertRaisesRegex(ValueError, "matched browsers"):
            compare(self.doc, other)

    def test_only_matched_conditions_are_comparable(self):
        self.assertEqual(self.invoke("compare", self.doc, self.doc), 0)
        dest = self.path / "other"
        self.assertEqual(
            self.invoke("evaluate", self.inbox, "--trusted-local", "--challenge-seed", "0", "-o", dest), 0
        )
        with self.assertRaisesRegex(ValueError, "challenge"):
            compare(self.doc, dest / "report.json")
