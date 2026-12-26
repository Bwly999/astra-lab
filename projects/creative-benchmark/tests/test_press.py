"""Guard the production arithmetic and physical grid assumptions."""

import unittest

from PIL import Image

from astra.checks.press import _distinct, _overflow, _proof, remaining
from astra.suite import load


class PressOracleTests(unittest.TestCase):
    def test_setup_is_paid_per_active_edition(self):
        fixture = load("press").fixtures["main"]
        self.assertEqual(remaining(fixture, [0, 0, 0]), (0, 12, 40))
        self.assertEqual(remaining(fixture, [1, 0, 0]), (1, 11, 36))
        self.assertEqual(remaining(fixture, [2, 0, 0]), (2, 10, 35))
        self.assertEqual(remaining(fixture, [1, 1, 0]), (2, 10, 29))

    def test_each_fixture_can_isolate_both_limits(self):
        for case, fixture in load("press").fixtures.items():
            starting = [job["copies"] for job in fixture["jobs"]]
            with self.subTest(case=case):
                for i, job in enumerate(fixture["jobs"]):
                    trial = starting.copy()
                    trial[i] += 1
                    self.assertLessEqual(trial[i], job["limit"])
                    self.assertGreaterEqual(min(remaining(fixture, trial)[1:]), 0)
                for target in ("sheet", "ink"):
                    trial = starting.copy()
                    i, trial_value = _overflow(fixture, starting, target)
                    trial[i] = trial_value
                    _, free, ink = remaining(fixture, trial)
                    self.assertEqual((free < 0, ink < 0), (target == "sheet", target == "ink"))

    def test_overlap_fails_even_with_correct_ids(self):
        fixture = {"rows": 1, "columns": 2, "jobs": [{"id": "leaf"}]}
        sample = {
            "dimensions": [200, 100],
            "slots": [
                {"n": "0", "job": "leaf", "visible": True, "rect": [0, 0, 100, 100]},
                {"n": "1", "job": "", "visible": True, "rect": [100, 0, 100, 100]},
            ],
        }
        self.assertTrue(_proof(sample, fixture, [1]))
        sample["slots"][1]["rect"][0] -= 5
        self.assertFalse(_proof(sample, fixture, [1]))

    def test_raster_threshold(self):
        white = Image.new("RGB", (32, 32), "white")
        self.assertFalse(_distinct(white, Image.new("RGB", white.size, (242, 242, 242))))
        self.assertTrue(_distinct(white, Image.new("RGB", white.size, (241, 241, 241))))
