"""Check that the route oracle exercises each promised edge case."""

import unittest

from astra.checks.ferry import State, _tiles, route, step
from astra.suite import load


class FerryOracleTests(unittest.TestCase):
    def test_rejected_boarding_preserves_passenger(self):
        rows = ["SPPD"]
        start = State((0, 0), _tiles(rows, "P"), False)
        boarded, event = step(rows, start, "right")
        self.assertEqual(event, "aboard")
        self.assertEqual(boarded.waiting, {(2, 0)})
        self.assertEqual(step(rows, boarded, "right"), (boarded, "full"))
        self.assertEqual(step(rows, start, "up"), (start, "shore"))

    def test_terminal_trip(self):
        rows = ["SP.", "..D"]
        start = State((0, 0), _tiles(rows, "P"), False)
        self.assertEqual(len(route(rows, start, "complete")), 3)
        with self.assertRaises(ValueError):
            route(rows, start, "full")

    def test_every_fixture_supports_probes_and_delivery(self):
        for case, fixture in load("ferry").fixtures.items():
            rows = fixture["rows"]
            with self.subTest(case=case):
                self.assertEqual(len(_tiles(rows, "S")), 1)
                self.assertEqual(len(_tiles(rows, "D")), 1)
                self.assertEqual(len(set(map(len, rows))), 1)
                start = State(next(iter(_tiles(rows, "S"))), _tiles(rows, "P"), False)
                for target in ("full", "shore", "reef", "complete"):
                    state, events = start, []
                    for action in route(rows, start, target):
                        state, event = step(rows, state, action)
                        events.append(event)
                    self.assertEqual(events[-1], target)
                    if target == "complete":
                        self.assertFalse(state.aboard or state.waiting)
                        self.assertIn(state.pos, _tiles(rows, "D"))
                        self.assertEqual(events.count("aboard"), len(start.waiting))
                        self.assertEqual(events.count("delivered"), len(start.waiting) - 1)
