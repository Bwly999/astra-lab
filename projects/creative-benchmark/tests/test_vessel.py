"""A small closed prism with a hand-computable signed volume."""

import unittest
from math import cos, radians, sin, sqrt

from PIL import Image

from astra.checks.vessel import _closed, _profile, _project, _silhouette, _volume


class VesselTests(unittest.TestCase):
    def setUp(self):
        self.fixture = {"sides": 4, "sections": [[0, 30], [60, 30]]}
        self.vertices = [[x, y, z] for z in (0, 60) for x, y in ((30, 0), (0, 30), (-30, 0), (0, -30))] + [
            [0, 0, 0],
            [0, 0, 60],
        ]
        self.faces = []
        for i in range(4):
            j = (i + 1) % 4
            self.faces.extend([[8, j, i], [9, i + 4, j + 4], [i, j, i + 4], [j, j + 4, i + 4]])

    def test_prism_and_alternate_diagonal(self):
        self.assertTrue(_profile(self.vertices, self.fixture))
        self.assertTrue(_closed(self.vertices, self.faces, self.fixture))
        self.assertAlmostEqual(_volume(self.vertices, self.faces), 30 * 30 * 2 * 60)
        self.faces[2:4] = [[0, 1, 5], [0, 5, 4]]
        self.assertTrue(_closed(self.vertices, self.faces, self.fixture))

    def test_unseen_reversed_face_has_same_volume(self):
        v = _volume(self.vertices, self.faces)
        self.faces[0].reverse()
        self.assertEqual(v, _volume(self.vertices, self.faces))
        self.assertFalse(_closed(self.vertices, self.faces, self.fixture))

    def test_invalid_surfaces(self):
        for bad in (
            self.faces[:-1],
            self.faces + self.faces[-1:],
            [face[::-1] for face in self.faces],
            [[1, 1, 1]] + self.faces[1:],
        ):
            with self.subTest(faces=bad):
                self.assertFalse(_closed(self.vertices, bad, self.fixture))

    def test_angular_wrap_and_too_much_twist(self):
        for offset, allowed in ((44, True), (45, True), (46, False)):
            angles = [radians(a + base) for base in (-20, -20 + offset) for a in (0, 90, 180, 270)]
            points = [(30 * cos(a), 30 * sin(a), 60 * (i // 4)) for i, a in enumerate(angles)]
            self.assertEqual(_profile(points + self.vertices[-2:], self.fixture), allowed)

    def test_spurious_radius_and_center(self):
        self.vertices[0][0] *= 1.09
        self.assertFalse(_profile(self.vertices, self.fixture))
        self.vertices[0][0] = 30
        self.vertices[-1][0] = 0.02
        self.assertFalse(_profile(self.vertices, self.fixture))

    def test_camera_and_empty_paint(self):
        points = list(_project(self.vertices, 60, 0))
        self.assertAlmostEqual(points[1][0], 30)
        self.assertAlmostEqual(points[9][1], -30 * cos(radians(20)))
        self.assertAlmostEqual(points[0][1], 30 * (sin(radians(20)) + cos(radians(20))))
        turned = list(_project(self.vertices, 60, 45))
        self.assertAlmostEqual(turned[0][0], -30 / sqrt(2))
        self.assertFalse(_silhouette(Image.new("RGB", (220, 220)), points, self.faces))
