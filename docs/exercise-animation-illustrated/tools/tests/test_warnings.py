"""Advisory ranges are warnings, never a pass hiding a failure (coach review, 21 December 2026).

    ./py -m unittest discover -s tools/tests
"""
import os
import sys
import unittest
from unittest import mock

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, TOOLS)
import pose_checks  # noqa: E402

M = {f"{k}_{s}": v for k, v in (("knee", 100), ("hip", 50), ("elbow", 90), ("ankle", 10), ("shoulder", 30)) for s in "lr"}
M.update({"trunk": 10})


class Position(unittest.TestCase):
    def test_advisory_out_of_range_is_a_warning_not_a_failure(self):
        rows = pose_checks.check_position(M, {"hip": [60, 90], "knee": [80, 120], "advisory": ["hip"]}, (0, 0))
        hip = next(r for r in rows if r[0].startswith("Hip"))
        knee = next(r for r in rows if r[0].startswith("Knee"))
        self.assertEqual((hip[1], hip[4]), (True, "warning"))
        self.assertEqual(len(knee), 4)
        self.assertTrue(knee[1])

    def test_a_range_not_named_advisory_still_fails(self):
        rows = pose_checks.check_position(M, {"hip": [60, 90], "advisory": ["knee"]}, (0, 0))
        self.assertFalse(next(r for r in rows if r[0].startswith("Hip"))[1])

    def test_other_side_gets_its_own_row(self):
        m = dict(M, hip_r=170)
        rows = pose_checks.check_position(m, {"hip": [40, 60], "hip_other": [160, 180], "advisory": ["hip_other"]}, (0, 0),
                                          {"leg": "l"})
        names = [r[0] for r in rows]
        self.assertIn("Hip (inside angle, trunk to thigh), other side", names)

    def test_symmetry_tolerance_and_advisory(self):
        m = dict(M, ankle_l=0, ankle_r=8)
        self.assertFalse(pose_checks.check_symmetry(m)[1])
        self.assertTrue(pose_checks.check_symmetry(m, True, {"ankle": 10})[1])
        row = pose_checks.check_symmetry(m, True, None, True)
        self.assertEqual((row[1], row[4]), (True, "warning"))


class FrameMarks(unittest.TestCase):
    def test_warning_and_dropped_frame_rules(self):
        import importlib.util
        # Loaded under its own name: tools/checks.py imports the 3D pilot's module, also called checks.
        sys.path.insert(0, os.path.normpath(os.path.join(TOOLS, "..", "..", "exercise-animation-3d-pilot", "tools")))
        sys.modules.pop("checks", None)
        spec_ = importlib.util.spec_from_file_location("library_frame_checks", os.path.join(TOOLS, "checks.py"))
        checks = importlib.util.module_from_spec(spec_)
        spec_.loader.exec_module(checks)
        spec = {"frame_warnings": ["Back knee"], "frame_dropped": ["Grip width"]}
        res = [{"rule": "Back knee just off the floor (cm)", "pass": False, "got": "18", "want": "1 to 12"},
               {"rule": "Grip width (x)", "pass": False, "got": "2", "want": "1"},
               {"rule": "Front knee bent", "pass": False, "got": "1", "want": "2"}]
        meta = {"exercise": "x"}
        with mock.patch("pose_frames.spec_rules", return_value=spec):
            out = checks.coach_marks(meta, res)
        self.assertEqual([r["rule"] for r in out], ["Back knee just off the floor (cm)", "Front knee bent"])
        self.assertEqual((out[0]["pass"], out[0]["advisory"]), (True, "warning"))
        self.assertFalse(out[1]["pass"])
        self.assertEqual(meta["dropped"], ["Grip width (x)"])


if __name__ == "__main__":
    unittest.main()
