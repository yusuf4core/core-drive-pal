# Every finished clip on another pair of bodies, with one command:
#
#   ./py tools/render_library.py --set <name> --male <male .blend> --female <female .blend>
#
# For each exercise that has a form spec (specs/<exercise>.md) it builds the clip on the body given, runs the frame
# checks, renders every frame light and dark, makes the 12-frame contact sheets and encodes the WebPs. Everything of
# the set goes under out/bodies/<name>/ (tools/clip_set.py), so the Meshy clips in build/ and out/ are not touched.
# The character files are ones the converter made (tools/meshy_to_character.py and the steps after it): any body with
# the 53-bone rig and the part meshes will do, and its painted texture is looked for beside the file.
#
#   --set ""            the Meshy bodies' own places (build/, out/): rebuilds the library where it stands
#   --male, --female    one or both; a body left out is skipped
#   --only a,b          only these exercises
#   --steps a,b         of build, check, render, sheets, webp (default: all, in that order)
#   --jobs n            Blender processes at once (default 6)
#   --tint B            muscle tint option (default B: skin only)
#
# A failed check does not stop the run: the failures are printed and written to the set's out/checks.json.
import argparse
import glob
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
import toolenv  # noqa: E402
BLENDER = toolenv.BLENDER
STEPS = ["build", "check", "render", "sheets", "webp"]


def run(cmd, env, log):
    with open(log, "w") as f:
        return subprocess.run(cmd, cwd=ROOT, env=env, stdout=f, stderr=subprocess.STDOUT).returncode


def main():
    toolenv.require()
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", required=True)
    ap.add_argument("--male")
    ap.add_argument("--female")
    ap.add_argument("--only", default="")
    ap.add_argument("--steps", default=",".join(STEPS))
    ap.add_argument("--jobs", type=int, default=6)
    ap.add_argument("--tint", default="B")
    a = ap.parse_args()
    bodies = {b: os.path.abspath(f) for b, f in (("male", a.male), ("female", a.female)) if f}
    if not bodies:
        sys.exit("give --male, --female or both")
    exercises = sorted(os.path.basename(f)[:-3] for f in glob.glob(os.path.join(ROOT, "specs", "*.md")))
    if a.only:
        exercises = [e for e in exercises if e in a.only.split(",")]
    steps = [s for s in STEPS if s in a.steps.split(",")]
    env = dict(os.environ, CLIP_SET=a.set, MESHY_TINT=a.tint)
    root = os.path.join(ROOT, "out", "bodies", a.set) if a.set else ROOT
    logs = os.path.join(root, "out", "logs")
    os.makedirs(logs, exist_ok=True)
    clips = [(e, b) for b in bodies for e in exercises]
    build_dir = os.path.join(root, "build", "textured")
    measures = lambda e, b: os.path.join(root, "out", "measures", f"{e}.{b}.json")
    frames = lambda e, b: os.path.join(root, "out", "frames", f"{e}.{b}")
    pool = ThreadPoolExecutor(a.jobs)

    if "build" in steps:
        def build(c):
            e, b = c
            # Blender can exit 0 after a crash in the script: only a result written by this very run counts. (An hour's
            # grace used to let the last good build stand in for a crashed one: found 26 December 2026.)
            before = os.path.getmtime(measures(e, b)) if os.path.exists(measures(e, b)) else 0.0
            code = run([BLENDER, "-b", "--factory-startup", "-P", os.path.join(HERE, "meshy_textured.py"), "--", "build", b,
                        e, bodies[b]], env, os.path.join(logs, f"build.{e}.{b}.log"))
            log = open(os.path.join(logs, f"build.{e}.{b}.log"), errors="replace").read()
            ok = code == 0 and "Traceback (most recent call last)" not in log and os.path.exists(measures(e, b)) and \
                os.path.getmtime(measures(e, b)) > before
            print("built" if ok else "BUILD FAILED", e, b, flush=True)
            return ok
        built = list(pool.map(build, clips))
        clips = [c for c, ok in zip(clips, built) if ok]
    else:
        clips = [c for c in clips if os.path.exists(measures(*c))]

    if "check" in steps:
        out = subprocess.run([sys.executable, os.path.join(HERE, "checks.py")], cwd=ROOT, env=env, capture_output=True, text=True)
        with open(os.path.join(logs, "checks.txt"), "w") as f:
            f.write(out.stdout + out.stderr)
        if out.returncode not in (0, 1):   # 0 all pass, 1 some fail; anything else is a crash (tools/integrity.py)
            print(out.stdout[-2000:] + out.stderr[-3000:], flush=True)
            sys.exit(f"CHECKS CRASHED (exit {out.returncode}): see {os.path.join(logs, 'checks.txt')}. Nothing counts as done.")
        clip = ""
        for line in out.stdout.splitlines():
            if line.rstrip().endswith("pass"):
                clip = line.strip()
                print(clip)
            elif "FAIL" in line:
                print("   ", line.strip())

    if "render" in steps:
        def render(c):
            e, b = c
            with open(measures(e, b)) as f:
                n = len(json.load(f)["frames"])
            subprocess.run(["rm", "-rf", frames(e, b)])
            code = run([BLENDER, "-b", os.path.join(build_dir, f"{e}.{b}.blend"), "-P", os.path.join(HERE, "meshy_textured.py"),
                        "--", "render", frames(e, b), ",".join(str(i) for i in range(n - 1))], env,
                       os.path.join(logs, f"render.{e}.{b}.log"))
            subprocess.run(["rm", "-rf", os.path.join(frames(e, b), "raw")])
            print("rendered" if code == 0 else "RENDER FAILED", e, b, n - 1, "frames", flush=True)
        list(pool.map(render, clips))

    if "sheets" in steps:
        os.makedirs(os.path.join(root, "out", "sheets"), exist_ok=True)

        def sheet(c):
            e, b = c
            for theme in ("light", "dark"):
                fs = sorted(glob.glob(os.path.join(frames(e, b), theme, "*.png")))
                if not fs:
                    continue
                pick = [fs[k * len(fs) // 12] for k in range(12)]
                run([BLENDER, "-b", "--factory-startup", "-P", os.path.join(HERE, "contact_sheet.py"), "--",
                     os.path.join(root, "out", "sheets", f"{e}.{b}-{theme}.png"), "360", "6", theme] + pick, env,
                    os.path.join(logs, f"sheet.{e}.{b}.{theme}.log"))
        list(pool.map(sheet, clips))

    if "webp" in steps:  # one at a time: the encoder's working files are shared
        names = [f"{e}.{b}" for e, b in clips if os.path.isdir(os.path.join(frames(e, b), "light"))]
        if names:
            # The app clips first: opaque on the card colours (out/webp/opaque/). Then the transparent by-product,
            # with the review copies and posters (out/webp/).
            subprocess.run([sys.executable, os.path.join(HERE, "make_webp.py")] + names, cwd=ROOT, env=dict(env, OPAQUE="1"))
            subprocess.run([sys.executable, os.path.join(HERE, "make_webp.py")] + names, cwd=ROOT, env=dict(env, REVIEW="1"))
    print("DONE", a.set or "(the Meshy bodies)", len(clips), "clips under", os.path.relpath(root, ROOT) or ".")


if __name__ == "__main__":
    main()
