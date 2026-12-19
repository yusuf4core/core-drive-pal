"""Copy the finished stills into the app and write the list the app reads.

    python3 tools/app_export.py <app repo root>

For every exercise whose status is done (tools/stills_status.py): its WebP stills (both bodies, light and dark, start,
end and any middle) go to apps/mobile/assets/exercise-figures/, and packages/core/src/exercise-figures-data.ts lists
each library exercise with its clip, positions and, for a small movement, the direction arrow the app draws over the
end still (from out/stills/raw/<clip>-<body>.arrow.json). Stills of exercises no longer done are removed. Then run
`node scripts/exercise-figures.mjs` in apps/mobile to rewrite the image map.
"""
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import pose_frames  # noqa: E402
import stills_status  # noqa: E402

WEBP = os.path.join(ROOT, "out", "stills", "webp")
RAW = os.path.join(ROOT, "out", "stills", "raw")


def main():
    app = sys.argv[1]
    assets = os.path.join(app, "apps", "mobile", "assets", "exercise-figures")
    os.makedirs(assets, exist_ok=True)
    rows = [r for r in stills_status.rows() if r["status"] == "done"]
    keep, entries, total = set(), [], 0
    for r in rows:
        clip = r["clip"]
        meta = json.load(open(os.path.join(ROOT, "out", "measures", f"{clip}.male.json")))["meta"]
        positions = [p for p in ("start", "middle", "end") if p in pose_frames.frames_for(clip, meta)]
        arrows = {}
        for body in ("male", "female"):
            a = os.path.join(RAW, f"{clip}-{body}.arrow.json")
            rules = pose_frames.spec_rules(clip) or {}
            if rules.get("camera", {}).get("arrow") and os.path.exists(a):
                g = json.load(open(a))
                arrows[body] = {k: g[k] for k in ("x", "tip", "tail", "width", "head")}
            for pos in positions:
                for mode in ("light", "dark"):
                    name = f"{clip}-{body}-{pos}-{mode}.webp"
                    src = os.path.join(WEBP, name)
                    if not os.path.exists(src):
                        raise SystemExit(f"missing {src}")
                    shutil.copy(src, os.path.join(assets, name))
                    keep.add(name)
                    total += os.path.getsize(src)
        entries.append((r["lib"], clip, positions, arrows))
    for f in os.listdir(assets):
        if f.endswith(".webp") and f not in keep:
            os.remove(os.path.join(assets, f))
    lines = ["// Written by docs/exercise-animation-illustrated/tools/app_export.py from the stills that pass every check",
             "// and their independent review. Do not edit by hand.",
             "",
             "export type FigureArrow = { x: number; tip: number; tail: number; width: number; head: number };",
             "",
             "/** Library exercise id -> the clip its stills come from, the positions it has, and for a small movement the",
             " * arrow drawn over the end still for each body (fractions of the picture's width and height). */",
             "export const FIGURE_DATA: Readonly<Record<string, { clip: string; positions: readonly (\"start\" | \"middle\" | \"end\")[]; "
             "arrows?: { male?: FigureArrow; female?: FigureArrow } }>> = {"]
    for lib, clip, positions, arrows in entries:
        pos = ", ".join(f'"{p}"' for p in positions)
        extra = f", arrows: {json.dumps(arrows, separators=(', ', ': '))}" if arrows else ""
        extra = extra.replace('"male"', "male").replace('"female"', "female")
        for k in ("x", "tip", "tail", "width", "head"):
            extra = extra.replace(f'"{k}"', k)
        lines.append(f'  "{lib}": {{ clip: "{clip}", positions: [{pos}]{extra} }},')
    lines += ["};", ""]
    out = os.path.join(app, "packages", "core", "src", "exercise-figures-data.ts")
    open(out, "w").write("\n".join(lines))
    print("APP %d exercises, %d stills, %.1f MB (%.0f KB an exercise)" % (len(entries), len(keep), total / 1e6,
                                                                       total / 1024 / max(len(entries), 1)))


if __name__ == "__main__":
    main()
