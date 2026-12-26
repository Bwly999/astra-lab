"""Offline tests for the joint release. Run with python3 docs/test_guards.py."""
import unittest
from copy import deepcopy

from check_deck import chart_rows_match, facts, inspect_deck, digest
from workflow import ARENA, STUDIO, DEST, SLUG, read, verify_arena
from preference import winner


class IntegrityTest(unittest.TestCase):
    def setUp(self):
        self.manifest = read(ARENA / "manifest.json")
        self.ids = verify_arena(self.manifest)
        self.text = "合成数据 常规请求 5.30 → 1.18 ms −77.7% 超大请求 1.00 → 1.40 ms +40% 超大请求待复测，暂不合并"

    def test_critical_copy(self):
        facts(self.text)
        for token in ("5.30", "1.18", "1.00", "1.40", "−77.7%", "+40%", "待复测", "暂不合并", "超大请求"):
            with self.subTest(token=token), self.assertRaises(ValueError):
                facts(self.text.replace(token, ""))
        with self.assertRaises(ValueError):
            facts(self.text + " 立即合并")

    def test_reversed_series(self):
        bad = [[None, "基线", "候选"], ["常规请求", 5.30, 1.18], ["超大请求", 1.4, 1.0]]
        with self.assertRaises(ValueError):
            chart_rows_match([{"cache": bad}])

    def test_one_bad_slide_blocks_release(self):
        self.manifest["designs"][9]["series"][1]["delta"] = "−40%"
        with self.assertRaises(ValueError):
            verify_arena(self.manifest)

    def test_duplicate_arena_design(self):
        self.manifest["designs"][-1] = deepcopy(self.manifest["designs"][0])
        with self.assertRaises(ValueError):
            verify_arena(self.manifest)

    def test_preference_integrity(self):
        a, b = self.ids[:2]
        obj = [{"id": k, "pass": True, "tests": dict(facts=True, bounds=True, size=True, contrast=True)}
               for k in (a, b)]
        export = {"schema":"astra.personal.arena/1", "case": self.manifest["case"], "objective":obj,
                  "history":[dict(a=a,b=b,choice="skip"), dict(a=a,b=b,choice="b")], "rated":1,
                  "ranking":[dict(id=a,played=1,elo=1484),dict(id=b,played=1,elo=1516)]}
        self.assertEqual(winner(export, self.manifest, self.ids), b)
        export["ranking"][0]["elo"] = 1599
        with self.assertRaises(ValueError):
            winner(export, self.manifest, self.ids)

    def test_package(self):
        manifest = read(DEST / "manifest.json")
        for item in manifest["files"]:
            self.assertEqual(digest((DEST / item["path"]).read_bytes()), item["sha256"])
        result = inspect_deck(DEST / (SLUG + ".pptx"), [STUDIO / "renders/compute.png"])
        self.assertEqual(len(result["pages"]), 6)
        self.assertEqual(result["pages"][1]["chart_frames"], 1)
        self.assertEqual(result["pages"][4]["tables"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
