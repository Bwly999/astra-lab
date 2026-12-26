"""Exercise coordinator components on one real public baseline, never on arms or holdouts."""
from contextlib import redirect_stdout
from io import StringIO
import csv
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
sys.path[:0]=[str(ROOT/"official"),str(ROOT/"prototype")]
import blind, core, lab, pilot, results
from kit.judge import dump,evaluate,signature


class Controls(unittest.TestCase):
    def test_budget(self):
        with tempfile.TemporaryDirectory() as loc, patch.object(lab,"RUNS",Path(loc)),redirect_stdout(StringIO()):
            lab.start()
            with self.assertRaises(FileExistsError):
                lab.start()
            for i in range(1,12):
                (Path(loc)/f"{i:02d}").mkdir()
            with self.assertRaisesRegex(SystemExit,"last call"):
                lab.run(False,[],"exhaustion control")
            with patch.object(lab.time,"time",return_value=2000):
                dump(Path(loc)/"clock_credit.json",{"seconds":2000})
                self.assertEqual(lab.elapsed({"epoch":0}),1100)
            (Path(loc)/"12").mkdir()
            with self.assertRaisesRegex(SystemExit,"remaining"):
                lab.run(True,None,"exhaustion control")

    def test_empty_ratings_have_no_score(self):
        self.assertIsNone(results.blind({},[],"main"))
        self.assertIsNone(results.interval({1:1},{1:"test"}))
        self.assertEqual(results.interval({i:0 for i in range(4)},{i:"test" for i in range(4)}),[0.,0.])

    def test_seals_precede_randomness(self):
        with patch.object(pilot,"check_seals",side_effect=ValueError("unsealed")), \
             patch.object(pilot.secrets,"token_hex") as draw:
            with self.assertRaisesRegex(ValueError,"unsealed"):
                pilot.draw(None)
            draw.assert_not_called()

    def test_cannot_overwrite(self):
        with tempfile.TemporaryDirectory() as wd:
            p=Path(wd)/"entry.json"
            core.once(p,{"entry":1})
            with self.assertRaises(FileExistsError):
                core.once(p,{"entry":2})
            self.assertEqual(core.read(p),{"entry":1})

    def test_public_baseline_artifacts_and_packet(self):
        with tempfile.TemporaryDirectory() as wd:
            folder=Path(wd)
            p=core.PROTO/"dev"/"07_orientation.json"
            res=evaluate(core.PROTO/"src",p,folder/"public",repeat=True)
            self.assertTrue(res["deterministic"])
            self.assertFalse(res["severe"])
            self.assertEqual(res["required"],res["visible"])
            for kind in ("mid","end"):
                dest=folder/kind
                internal="CONTROL_PRIVATE_LABEL"
                key=blind.packet(dest,[("control",p,[(internal,folder/"public")])],kind)
                self.assertEqual(len(key),1)
                token=next(iter(key))
                self.assertTrue((dest/"task-01"/token/"page-1.png").exists())
                for f in dest.rglob("*"):
                    if f.is_file():
                        self.assertNotIn(internal.encode(),f.read_bytes())
                if kind=="end":
                    with self.assertRaisesRegex(ValueError,"Missing or invalid"):
                        blind.parse_csv(dest/"ratings.csv",key)
                    self.assertNotIn("ratings.csv",blind.material(dest))
                else:
                    self.assertNotIn("feedback.json",blind.material(dest))

    def test_review_inputs_forbidden(self):
        for value in ("../input","test/other","4",""):
            with self.assertRaises(ValueError):
                core.slug(value)

    def test_identical_task_constraints(self):
        notes=[(core.LAB/"prompts"/(m+".md")).read_text().replace("arms/"+m,"arms/WORK") for m in "ABC"]
        self.assertTrue(notes[1].startswith(notes[0]))
        self.assertTrue(notes[2].startswith(notes[1]))
        self.assertNotIn("多路线",notes[0])
        self.assertNotIn("review_request.json",notes[1])

    def test_all_source_is_parseable(self):
        for root in [core.LAB,core.PROTO]:
            for path,rel in core.files(root):
                if path.suffix==".py":
                    compile(path.read_text(),str(rel),"exec")


if __name__=="__main__":
    unittest.main(verbosity=2)
