import json
import unittest
from copy import deepcopy

from astra.checks.briefing import decision
from astra.checks.ferry import State, _tiles, route
from astra.checks.press import _overflow
from astra.checks.relay import critical, intersects, meets, spaced
from astra.checks.salvage import _view, reconcile
from astra.checks.tide import signed
from astra.submissions import mutate, references
from astra.suite import (
    CASES,
    IDS,
    PROTOCOL,
    ROOT,
    canonical,
    check_spec,
    dataset_manifest,
    load,
    parse,
    read,
    select,
    verify,
)
from astra.variants import variant


class DatasetTests(unittest.TestCase):
    def test_manifest_roundtrip(self):
        self.assertEqual(read(ROOT / "manifest.json"), dataset_manifest())
        self.assertEqual(len(verify()), 64)
        self.assertEqual(len(set(IDS)), 10)
        self.assertEqual(sum(len(load(n).checks) * len(CASES) for n in IDS), 378)

    def test_prompts_are_complete_and_self_contained(self):
        for key in IDS:
            task = load(key)
            self.assertEqual(list(task.fixtures), list(CASES))
            brief = task.brief()
            self.assertIn("window.render(input)", brief)
            for c, obj in task.fixtures.items():
                self.assertIn(json.dumps(obj, ensure_ascii=False, indent=2), brief)
                self.assertIn(f"### {c}", brief)
            for _, definition in task.checks.values():
                self.assertIn(definition, brief)
            for dimension in PROTOCOL["human"]:
                for anchor in task.spec["rubric"][dimension]:
                    self.assertIn(anchor, brief)
            self.assertNotIn("examples/reference", brief)

    def test_mutations_introduce_real_differences(self):
        sources, ops = references(IDS)
        self.assertEqual({v["kind"] for v in ops.values()}, {"corrupt", "deceptive", "incomplete"})
        for key, original in sources.items():
            self.assertNotEqual(original, mutate(original, ops[key]))
            self.assertIn("location.protocol", original)

    def test_schema_and_selection(self):
        for value in (["unknown"], ["vessel", "vessel"], ["../"], ["../examples"]):
            with self.assertRaises(ValueError):
                select(value)
        invalid = deepcopy(load("tide").spec)
        invalid["rubric"]["craft"] = ["works"]
        with self.assertRaises(ValueError):
            check_spec(invalid, "tide")
        for payload in ('{"a":1,"a":2}', '{"x":1e999}', '["a",NaN]', r'"\ud800"'):
            with self.assertRaises(ValueError):
                parse(payload)

    def test_challenge_is_reproducible_and_nonmutating(self):
        for name in IDS:
            baseline = load(name)
            original = canonical(baseline.fixtures)
            a = load(name, 1337)
            self.assertEqual(a, load(name, 1337))
            self.assertEqual(a.fixtures["main"], baseline.fixtures["main"])
            self.assertEqual(a.fixtures["pocket"], baseline.fixtures["pocket"])
            self.assertNotEqual(a.fixtures["drift"], baseline.fixtures["drift"])
            seen = {canonical(variant(name, baseline.fixtures["drift"], i)) for i in range(64)}
            self.assertGreaterEqual(len(seen), 3)
            self.assertEqual(canonical(baseline.fixtures), original)
        for seed in (-1, False, 0.5, 2**31):
            with self.assertRaises(ValueError):
                load("ferry", seed)

    def test_generated_challenges_keep_reachable_edges(self):
        base = {n: load(n).fixtures["drift"] for n in ("press", "ferry", "salvage", "tide")}
        for i in range(96):
            press = variant("press", base["press"], i)
            for reason in ("sheet", "ink"):
                _overflow(press, [j["copies"] for j in press["jobs"]], reason)
            rows = variant("ferry", base["ferry"], i)["rows"]
            start = State(next(iter(_tiles(rows, "S"))), _tiles(rows, "P"), False)
            for target in ("shore", "reef", "full", "complete"):
                self.assertTrue(route(rows, start, target))
            records = variant("salvage", base["salvage"], i)["records"]
            lots, _, _ = reconcile(records)
            self.assertTrue(
                any(
                    1 < len(_view(lots, c, -1)) < len(lots) and _view(lots, c, -1) != _view(lots, c, 0)
                    for c in "abcdefghijklmnopqrstuvwxyz0123456789"
                )
            )
            tide = variant("tide", base["tide"], i)
            for rec in tide["records"]:
                if rec["cm"] is not None:
                    self.assertTrue(
                        tide["axis"][0] <= rec["low"] < rec["cm"] < rec["high"] <= tide["axis"][1]
                    )


class CommissionTests(unittest.TestCase):
    def test_critical_path_total_and_tie(self):
        fixture = load("relay").fixtures["main"]
        self.assertEqual(critical(fixture), (82, ("a", "b", "d", "f", "g")))
        fixture["steps"][2]["minutes"] = 21
        self.assertEqual(critical(fixture)[1], ("a", "b", "d", "f", "g"))
        fixture["steps"][2]["minutes"] = 22
        self.assertEqual(critical(fixture)[1], ("a", "c", "e", "f", "g"))

    def test_diagram_geometry(self):
        box = (5, 5, 30, 25)
        self.assertTrue(meets((15, 7), box))
        self.assertFalse(meets((16, 15), box))
        self.assertTrue(intersects((0, 0), (35, 35), box))
        self.assertTrue(intersects((0, 15), (40, 15), box))
        self.assertFalse(intersects((4, 0), (4, 30), box))
        self.assertFalse(spaced([box, (33, 5, 70, 25)], 320, 100))
        self.assertTrue(spaced([box, (37, 5, 70, 25)], 320, 100))

    def test_board_recommendations(self):
        f = load("briefing").fixtures
        self.assertEqual(decision(f["main"])[1], ["Canal Yard", "336 places", "35 cr left"])
        self.assertEqual(decision(f["drift"])[0]["id"], "a")
        self.assertEqual(decision(f["pocket"]), (None, ["Rework the options", "0 places", "75 cr short"]))
        f["drift"]["options"][1]["cost"] -= 1
        self.assertEqual(decision(f["drift"])[0]["id"], "p")

    def test_signed_readings(self):
        self.assertEqual([signed(i) for i in (0, None, -2, 4)], ["0", "Missing", "-2", "+4"])
