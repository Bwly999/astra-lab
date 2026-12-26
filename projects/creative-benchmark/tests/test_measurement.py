import unittest
from copy import deepcopy

from astra.review import aggregate, blank
from astra.scoring import empty_result, passed, sensitivity, summarize, summary
from astra.suite import load


def result(name, ok):
    output = empty_result(name, "missing")
    if ok:
        for case in output["cases"].values():
            case["issue"] = None
            for key in case["tests"]:
                case["tests"][key] = {"pass": True, "detail": ""}
        output["source_sha256"] = "0" * 64
    return summarize(output)


class ScoringTests(unittest.TestCase):
    def test_task_macro_includes_missing(self):
        good = result("salvage", True)
        absent = result("marks", False)
        scores = summary([good, absent])
        self.assertTrue(passed([good]))
        self.assertFalse(passed([good, absent]))
        self.assertEqual(scores["submitted"], 1)
        self.assertEqual(scores["unobserved_cases"], 3)
        self.assertEqual(set(scores["macro_percent"].values()), {50})
        self.assertEqual(set(scores["human"].values()), {None})
        self.assertNotIn("total", scores)

    def test_missing_probe_not_a_caught_control(self):
        good = result("tide", True)
        bad = result("tide", False)
        control = {"name": "Test", "kind": "corrupt", "reason": "Unit fixture", "fails": ["geometry"]}
        self.assertFalse(sensitivity(good, bad, control)["detected"])
        bad = deepcopy(good)
        bad["cases"]["drift"]["tests"]["geometry"]["pass"] = False
        summarize(bad)
        change = sensitivity(good, bad, control)
        self.assertTrue(change["detected"])
        self.assertEqual(change["losses"], {"main": [], "drift": ["geometry"], "pocket": []})
        for axis in ("function", "access"):
            self.assertEqual(change["before"][axis], change["after"][axis])
        self.assertLess(change["after"]["data"]["percent"], 100)

    def test_case_and_axis_isolation(self):
        value = result("afterlight", True)
        value["cases"]["pocket"]["tests"]["contrast"]["pass"] = False
        totals = summary([summarize(value)])
        self.assertEqual(totals["macro_percent"]["data"], 100)
        self.assertEqual(totals["case_macro_percent"]["main"]["access"], 100)
        self.assertEqual(totals["case_macro_percent"]["pocket"]["access"], 75)
        self.assertEqual(totals["macro_percent"]["access"], 91.67)
        self.assertEqual(len(load("afterlight").checks), 12)


class ReviewTests(unittest.TestCase):
    """Pure validation fixtures. None of these records enter a report."""

    def setUp(self):
        self.doc = {"sample_id": "test-sample", "results": [{"id": "briefing"}]}
        self.sheet = blank(self.doc)
        self.sheet["reviewer"] = "test-fixture"

    def test_blank_is_not_zero(self):
        obs = aggregate(self.doc, [self.sheet])
        self.assertEqual(obs["reviewer_independence"], "unverified")
        axis = obs["distributions"]["briefing"]["novelty"]
        self.assertEqual(axis, {"counts_0_through_4": [0] * 5, "unrated": 1, "observed": 0})
        self.sheet["scores"]["briefing"].update(novelty=0, reason="Unit fixture")
        after = aggregate(self.doc, [self.sheet])
        self.assertEqual(after["distributions"]["briefing"]["novelty"]["counts_0_through_4"], [1, 0, 0, 0, 0])

    def test_reject_invalid_sheets(self):
        for invalid in (-1, 5, 3.5, True, "4"):
            s = deepcopy(self.sheet)
            s["scores"]["briefing"].update(craft=invalid, reason="test")
            with self.assertRaises(ValueError):
                aggregate(self.doc, [s])
        for sheets in (
            [],
            [self.sheet, self.sheet],
            [{**self.sheet, "sample_id": "different"}],
            [self.sheet, {**self.sheet, "mode": "hands-on", "reviewer": "second"}],
        ):
            with self.assertRaises(ValueError):
                aggregate(self.doc, sheets)
        self.sheet["scores"]["briefing"]["craft"] = 1
        with self.assertRaises(ValueError):
            aggregate(self.doc, [self.sheet])
