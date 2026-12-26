"""Independent reconciliation examples for the workbench probes."""

import unittest

from astra.checks.salvage import _view, reconcile
from astra.suite import load


class SeedLedgerOracleTests(unittest.TestCase):
    def test_casefold_tie_break_and_invalid_latest_record(self):
        first = dict(code=" ab-09 ", name="Spring  pea", rev=4, count="0002")
        rows = [
            first,
            dict(first, code="AB-09", name="Late\t  pea", count=" 0 "),
            dict(first, rev=0, count=300),
            dict(first, rev=99, count="-1"),
        ]
        self.assertEqual(reconcile(rows), ([("AB-09", "Late pea", 4, 0)], 1, 2))
        self.assertEqual(reconcile(rows[::-1]), ([("AB-09", "Spring pea", 4, 2)], 1, 2))

    def test_types_and_numeric_bounds(self):
        valid = dict(code="ZZ-99", name="Vetch", count="9999", rev=99)
        invalid = [
            None,
            3,
            [],
            {},
            dict(valid, count=True),
            dict(valid, rev=False),
            dict(valid, rev="99"),
            dict(valid, count=10000),
            dict(valid, count="01234"),
            dict(valid, count=1.1),
            dict(valid, name="\t"),
            dict(valid, code="ß-99"),
        ]
        self.assertEqual(reconcile(invalid + [valid]), ([("ZZ-99", "Vetch", 99, 9999)], len(invalid), 0))

    def test_numeric_sort_with_ties_and_literal_search(self):
        a = ("AA-01", "<b>Blue [a]</b>", 1, 10)
        b = ("BB-02", "Bright vetch", 2, 2)
        c = ("CC-03", "Rose", 3, 10)
        rows = [b, c, a]
        self.assertEqual(_view(rows, "", 1), [b, a, c])
        self.assertEqual(_view(rows, "", -1), [a, c, b])
        self.assertEqual(_view(rows, "  BLUE\t [  ", 0), [a])
        self.assertEqual(_view(rows, "++", 0), [])

    def test_fixtures_have_meaningful_recovery_queries(self):
        for case, fixture in load("salvage").fixtures.items():
            lots, invalid, replaced = reconcile(fixture["records"])
            with self.subTest(case=case):
                self.assertTrue(invalid and replaced)
                self.assertTrue(any(" " in row[1] for row in lots))
                self.assertTrue(
                    any(
                        1 < len(_view(lots, c, -1)) < len(lots) and _view(lots, c, -1) != _view(lots, c, 0)
                        for c in "abcdefghijklmnopqrstuvwxyz0123456789"
                    )
                )
