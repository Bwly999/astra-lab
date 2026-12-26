"""Assert the complete original fixture topology through the installed console script."""

import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

from codebase_atlas.model import ScanError
from codebase_atlas.scan import analyze
from scripts.demo import SAMPLE, history

# Hand-written expectation, intentionally independent of parser output.
EXPECTED = {
    "app/alerts.ts": {"app/format.ts", "engine/forecast.ts", "shared/types.ts"},
    "app/chart.tsx": {"app/format.ts", "shared/types.ts"},
    "app/dashboard.tsx": {"app/chart.tsx", "engine/forecast.ts", "shared/types.ts"},
    "app/format.ts": set(),
    "engine/adjust.ts": {"shared/units.ts"},
    "engine/currents.ts": {"engine/swell.ts"},
    "engine/forecast.ts": {
        "engine/adjust.ts",
        "engine/currents.ts",
        "shared/types.ts",
        "shared/units.ts",
        "storage/cache.js",
    },
    "engine/swell.ts": {"engine/currents.ts"},
    "ingest/__init__.py": {"ingest/reader.py"},
    "ingest/decode.py": {"model/sample.py"},
    "ingest/reader.py": {"ingest/decode.py", "model/checks.py", "model/sample.py"},
    "ingest/report.py": {"ingest/reader.py", "model/stats.py"},
    "model/checks.py": {"model/sample.py"},
    "model/sample.py": set(),
    "model/stats.py": {"model/sample.py"},
    "shared/clock.js": set(),
    "shared/constants.ts": set(),
    "shared/types.ts": set(),
    "shared/units.ts": {"shared/constants.ts"},
    "storage/cache.js": {"storage/keys.js"},
    "storage/keys.js": {"shared/clock.js"},
    "storage/sync.mjs": {"storage/cache.js"},
}
BASE = "cd05dbadd6704d4778bd37e5eff1d540b83c29bf"
HEAD = "6af6d431ce08296204e3917109c13d1c66d0e18d"


def topology(snapshot):
    return {
        f["path"]: {i["target"] for i in f["imports"] if i["target"]} for f in snapshot["files"]
    }


def command(*args, ok=True):
    p = subprocess.run(
        ["codebase-atlas", *map(str, args)], text=True, capture_output=True, timeout=25, check=False
    )
    if ok and p.returncode:
        raise AssertionError(p.stderr)
    if not ok and not p.returncode:
        raise AssertionError("Expected a nonzero exit")
    return p


class CliTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.repo = self.work / "repo"
        self.output, self.json = self.work / "atlas.html", self.work / "atlas.json"

    def run_cli(self, *args):
        command(*args, "-o", self.output, "--json", self.json, "--name", "Tidepool")
        return json.loads(self.json.read_text(encoding="utf-8"))

    def test_console_scan_full_known_graph(self):
        g = self.run_cli("scan", SAMPLE)
        self.assertEqual(g["schema"], "codebase-atlas/1")
        self.assertIsNone(g["base"])
        self.assertIsNone(g["changes"])
        self.assertIsNone(g["head"]["commit"])
        self.assertEqual(topology(g["head"]), EXPECTED)
        self.assertEqual(sum(len(s) for s in EXPECTED.values()), 29)
        self.assertEqual(sum(len(f["calls"]) for f in g["head"]["files"]), 21)
        self.assertEqual(sum(i["typeOnly"] for f in g["head"]["files"] for i in f["imports"]), 5)
        for file in g["head"]["files"]:
            self.assertEqual(file["status"], "ok")
        self.assertIn("Tidepool · Codebase Atlas", self.output.read_text(encoding="utf-8"))

    def test_scan_reproducible_and_no_accidental_overwrite(self):
        g = self.run_cli("scan", SAMPLE, "--include", "app/*", "--exclude", "*alerts*")
        self.assertEqual(len(g["head"]["files"]), 3)
        original = self.output.read_bytes()
        result = command("scan", SAMPLE, "-o", self.output, ok=False)
        self.assertIn("already exists", result.stderr)
        self.assertEqual(self.output.read_bytes(), original)
        self.run_cli("scan", SAMPLE, "--include", "app/*", "--exclude", "*alerts*", "--force")
        self.assertEqual(self.output.read_bytes(), original)
        command("scan", SAMPLE, "-o", self.work / "input.ts", "--force", ok=False)
        command("scan", SAMPLE, "-o", self.work / "big.html", "--max-files", "0", ok=False)

    def test_reproducible_history_and_embedded_json(self):
        self.assertEqual(history(self.repo), (BASE, HEAD))
        g = self.run_cli("diff", self.repo, "main~1", "HEAD")
        self.assertEqual(g["base"]["commit"], BASE)
        self.assertEqual(g["head"]["commit"], HEAD)
        self.assertEqual(g["otherChanges"], 0)
        self.assertEqual(topology(g["head"]), EXPECTED)
        old = EXPECTED.copy()
        del old["engine/adjust.ts"]
        old["engine/forecast.ts"] = (old["engine/forecast.ts"] - {"engine/adjust.ts"}) | {
            "engine/legacy.ts"
        }
        old["app/chart.tsx"] = {"shared/units.ts", "shared/types.ts"}
        old["engine/legacy.ts"] = set()
        self.assertEqual(topology(g["base"]), old)
        self.assertEqual(
            {c["path"]: c["status"] for c in g["changes"]},
            {
                "app/chart.tsx": "modified",
                "engine/adjust.ts": "added",
                "engine/forecast.ts": "modified",
                "engine/legacy.ts": "deleted",
                "model/checks.py": "modified",
                "shared/units.ts": "modified",
            },
        )
        doc = self.output.read_text(encoding="utf-8")
        embedded = doc.split('<script id="metadata" type="application/json">', 1)[1].split(
            "</script>", 1
        )[0]
        self.assertEqual(json.loads(embedded), g)
        self.assertEqual(
            self.json.read_bytes(), (SAMPLE.parent / "tidepool.atlas.json").read_bytes()
        )
        self.assertEqual(
            self.output.read_bytes(), (SAMPLE.parent / "tidepool.atlas.html").read_bytes()
        )

    def test_ignores_work_tree_and_local_config(self):
        history(self.repo)
        (self.repo / "engine/forecast.ts").write_text("not valid syntax here...", encoding="utf-8")
        (self.repo / "irrelevant.ts").write_text("export const newFile = 42;", encoding="utf-8")
        # Deliberately invalid local config would stop Git if it were consulted.
        (self.repo / ".git/config").write_text("[malformed", encoding="utf-8")
        g = self.run_cli("diff", self.repo, BASE[:9], HEAD[:10])
        self.assertEqual(topology(g["head"]), EXPECTED)
        self.assertNotIn("irrelevant.ts", self.output.read_text(encoding="utf-8"))

    def test_equal_revisions_and_narrow_diff(self):
        history(self.repo)
        equal = analyze(self.repo, revisions=("HEAD", HEAD))
        self.assertEqual(equal["changes"], [])
        self.assertEqual(equal["head"], equal["base"])
        filtered = self.run_cli("diff", self.repo, "HEAD^", "HEAD", "--include", "engine/*")
        self.assertEqual(filtered["otherChanges"], 3)
        self.assertEqual(len(filtered["changes"]), 3)

    def test_rejects_invalid_revision_and_external_objects(self):
        history(self.repo)
        for ref in ("--help", "HEAD:app/dashboard.tsx", "HEAD..main", "nonexistent"):
            with self.subTest(ref=ref), self.assertRaises(ScanError):
                analyze(self.repo, revisions=(ref, "HEAD"))
        alternates = self.repo / ".git/objects/info/alternates"
        alternates.parent.mkdir(exist_ok=True)
        alternates.write_text("another-store\n", encoding="utf-8")
        with self.assertRaises(ScanError):
            analyze(self.repo, revisions=(BASE, HEAD))

    def test_git_symlink_blob_is_skipped_and_deleted_files_keep_before_facts(self):
        history(self.repo)
        path = self.repo / "storage" / "mock.js"
        try:
            path.symlink_to("../shared/clock.js")
        except OSError:
            self.skipTest("symlink creation not allowed")
        git = [
            "git",
            "-C",
            str(self.repo),
            "-c",
            "user.name=Fixture",
            "-c",
            "user.email=fixture@example.invalid",
            "-c",
            "commit.gpgsign=false",
        ]
        subprocess.run([*git, "add", "storage/mock.js"], check=True)
        subprocess.run([*git, "commit", "-qm", "Add a test symlink"], check=True)
        g = analyze(self.repo, revisions=(BASE, "HEAD"))
        self.assertEqual(g["head"]["omitted"]["symlinks"], 1)
        self.assertNotIn("storage/mock.js", topology(g["head"]))
        self.assertIn("engine/legacy.ts", topology(g["base"]))
        self.assertEqual(g["otherChanges"], 1)

    def test_packed_refs(self):
        history(self.repo)
        subprocess.run(["git", "-C", str(self.repo), "pack-refs", "--all"], check=True)
        g = analyze(self.repo, revisions=("main~1", "HEAD"))
        self.assertEqual(g["head"]["commit"], HEAD)

    @unittest.skipUnless(hasattr(os, "symlink"), "symlinks unsupported")
    def test_output_through_a_directory_link_cannot_escape_scan_root(self):
        self.repo.mkdir()
        try:
            (self.repo / "reports").symlink_to(self.work, target_is_directory=True)
        except OSError:
            self.skipTest("symlink creation not allowed")
        command("scan", self.repo, "-o", self.repo / "reports/report.html", ok=False)
        self.assertFalse((self.work / "report.html").exists())

    def test_output_cannot_be_a_symlink(self):
        marker = self.work / "ordinary.html"
        marker.write_text("keep me", encoding="utf-8")
        try:
            self.output.symlink_to(marker)
        except OSError:
            self.skipTest("symlink creation not allowed")
        command("scan", SAMPLE, "--force", "-o", self.output, ok=False)
        self.assertEqual(marker.read_text(encoding="utf-8"), "keep me")
