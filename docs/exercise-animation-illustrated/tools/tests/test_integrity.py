"""Checks cannot stop silently (tools/integrity.py).

    python3 -m unittest discover -s tools/tests
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, TOOLS)
import integrity  # noqa: E402


def write(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(obj, f)


class Root:
    """A throwaway folder laid out like this one: out/measures, out/stills/stamps."""

    def __init__(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = self.tmp.name

    def build(self, clip, body, frames=1):
        write(integrity.measures_path(self.path, clip, body), {"meta": {"status": "ok"}, "frames": [{}] * frames})

    def checked(self, clip):
        """Every step run on the current build: frame checks, pose checks, stills."""
        pc = {}
        for b in integrity.BODIES:
            s = integrity.sha(integrity.measures_path(self.path, clip, b))
            pc[f"{clip}.{b}"] = {"measures_sha": s, "checks_sha": s, "pass": True}
            integrity.write_stamp(self.path, clip, b)
        return pc


class RunChecks(unittest.TestCase):
    def setUp(self):
        self.root = Root()
        for b in integrity.BODIES:
            self.root.build("squat", b)
            self.root.build("row", b)
        self.mdir = os.path.join(self.root.path, "out", "measures")
        write(os.path.join(self.mdir, "squat.male.spine.json"), {"not": "a clip"})

    def test_a_crash_fails_that_clip_and_the_others_still_run(self):
        def check(path):
            if "row.female" in path:
                raise KeyError("meta")
            return {"status": "ok"}, [{"rule": "r", "pass": True, "got": 1, "want": 1}]

        with mock.patch("traceback.print_exc"):
            res, crashed = integrity.run_checks(self.mdir, check)
        self.assertEqual(crashed, ["row.female"])
        self.assertEqual(sorted(res), ["row.female", "row.male", "squat.female", "squat.male"])
        self.assertFalse(res["row.female"]["rules"][0]["pass"])
        self.assertIn("crashed", res["row.female"]["rules"][0]["got"])
        for v in res.values():
            self.assertEqual(len(v["measures_sha"]), 64)

    def test_checks_script_exits_2_on_a_crash(self):
        # The real tools/checks.py, its check made to crash on one clip, writing into a throwaway root.
        script = (
            "import sys, runpy, os\n"
            f"sys.path.insert(0, {TOOLS!r})\n"
            f"sys.argv = ['checks.py']\n"
            "import clip_set\n"
            f"clip_set.root = lambda: {self.root.path!r}\n"
            "src = open(os.path.join(" + repr(TOOLS) + ", 'checks.py')).read()\n"
            "src = src.replace('if __name__ == \"__main__\":\\n    main()', '')\n"
            "g = {'__file__': os.path.join(" + repr(TOOLS) + ", 'checks.py'), '__name__': 'checks_under_test'}\n"
            "exec(compile(src, 'checks.py', 'exec'), g)\n"
            "def boom(path):\n"
            "    raise KeyError('meta')\n"
            "g['checks'].check = boom\n"
            "g['checks'].write_markdown = lambda res: None\n"
            "g['main']()\n"
        )
        r = subprocess.run([sys.executable, "-c", script], capture_output=True, text=True)
        self.assertEqual(r.returncode, integrity.CRASH, r.stdout[-500:] + r.stderr[-2000:])
        self.assertIn("CRASHED", r.stderr)
        res = json.load(open(os.path.join(self.root.path, "out", "checks.json")))
        self.assertTrue(all(not v["rules"][0]["pass"] for v in res.values()))


class Problems(unittest.TestCase):
    def setUp(self):
        self.root = Root()
        for b in integrity.BODIES:
            self.root.build("squat", b)

    def test_everything_ran_on_this_build(self):
        pc = self.root.checked("squat")
        self.assertEqual(integrity.problems(self.root.path, "squat", pc), [])

    def test_pose_checks_missing(self):
        pc = self.root.checked("squat")
        del pc["squat.female"]
        self.assertEqual(integrity.problems(self.root.path, "squat", pc), ["female: pose checks did not run"])

    def test_frame_checks_on_an_older_build(self):
        pc = self.root.checked("squat")
        pc["squat.male"]["checks_sha"] = "0" * 64
        self.assertEqual(integrity.problems(self.root.path, "squat", pc),
                         ["male: frame checks did not run on this build"])

    def test_rebuilt_after_the_checks(self):
        pc = self.root.checked("squat")
        self.root.build("squat", "male", frames=2)
        got = integrity.problems(self.root.path, "squat", pc)
        self.assertIn("male: pose checks ran on an older build", got)
        self.assertIn("male: stills drawn from an older build", got)

    def test_stills_not_rendered(self):
        pc = self.root.checked("squat")
        os.remove(integrity.stamp_path(self.root.path, "squat", "female"))
        self.assertEqual(integrity.problems(self.root.path, "squat", pc), ["female: stills not rendered"])

    def test_a_crashed_check(self):
        pc = self.root.checked("squat")
        pc["squat.male"]["crashed"] = True
        self.assertEqual(integrity.problems(self.root.path, "squat", pc), ["male: a check crashed"])


class Status(unittest.TestCase):
    def test_a_gap_is_never_done(self):
        import stills_status
        with mock.patch.object(stills_status.integrity, "problems", return_value=["male: pose checks did not run"]), \
                mock.patch.object(stills_status, "verdict", return_value="PASS"):
            rows = stills_status.rows()
        blocked = json.load(open(os.path.join(TOOLS, "stills_blocked.json")))
        for r in rows:
            if r["clip"] not in blocked:
                self.assertEqual(r["status"], "unchecked", r["clip"])


if __name__ == "__main__":
    unittest.main()
