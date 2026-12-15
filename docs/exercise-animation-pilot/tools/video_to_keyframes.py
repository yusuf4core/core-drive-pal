#!/usr/bin/env python3
"""Turn a side-on phone video into joint-angle keyframes for the figure rig.

Two steps, so the slow one runs once:

  detect   video -> pose landmarks per frame (MediaPipe Pose Landmarker, offline, on this machine)
  angles   landmarks -> smoothed joint angles -> keyframes JSON in the rig's format (tools/keyframes.ts)

  python3 tools/video_to_keyframes.py detect squat.mov landmarks.json
  python3 tools/video_to_keyframes.py angles landmarks.json keyframes/back-squat-capture.json --id back-squat \
      --start 1.2 --end 5.4 --loop
  bun tools/build.ts --keyframes keyframes/back-squat-capture.json --as back-squat

`detect` needs `pip install -r tools/requirements.txt` and downloads the MediaPipe model once (from Google's model
storage) to tools/.models/. Nothing leaves the machine. `angles` is plain Python with no dependencies.

Filming: phone on a tripod at hip height, 3 to 4 m away, square-on to the side the figure faces, whole body and
the bar in frame, plain background, good light. One or more clean reps.

Angle conventions match tools/rig.ts (see the comment at the top of that file).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import urllib.request

MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task"

# MediaPipe Pose landmark indices.
LM = {
    "nose": 0,
    "ear": (7, 8),
    "shoulder": (11, 12),
    "elbow": (13, 14),
    "wrist": (15, 16),
    "index": (19, 20),
    "hip": (23, 24),
    "knee": (25, 26),
    "ankle": (27, 28),
    "heel": (29, 30),
    "toe": (31, 32),
}
CHANNELS = ["trunk", "hip", "knee", "ankle", "shoulder", "elbow", "wrist", "neck", "hip2", "knee2", "ankle2", "shoulder2", "elbow2"]


# --------------------------------------------------------------------------------------------------
# detect


def detect(video: str, out: str, model: str | None) -> None:
    try:
        import cv2  # type: ignore
        import mediapipe as mp  # type: ignore
        from mediapipe.tasks.python import vision  # type: ignore
        from mediapipe.tasks.python.core.base_options import BaseOptions  # type: ignore
    except ImportError:
        sys.exit("detect needs MediaPipe and OpenCV: pip install -r tools/requirements.txt")

    if model is None:
        here = os.path.dirname(os.path.abspath(__file__))
        model = os.path.join(here, ".models", "pose_landmarker_heavy.task")
    if not os.path.exists(model):
        os.makedirs(os.path.dirname(os.path.abspath(model)), exist_ok=True)
        print(f"Downloading the pose model to {model}")
        urllib.request.urlretrieve(MODEL_URL, model)

    cap = cv2.VideoCapture(video)
    if not cap.isOpened():
        sys.exit(f"Could not open {video}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    options = vision.PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model),
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    frames = []
    with vision.PoseLandmarker.create_from_options(options) as landmarker:
        i = 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result = landmarker.detect_for_video(image, int(round(i * 1000 / fps)))
            if result.pose_landmarks:
                pts = [[round(p.x, 5), round(p.y, 5), round(p.visibility or 0, 3)] for p in result.pose_landmarks[0]]
                frames.append({"t": i / fps, "lm": pts})
            else:
                frames.append({"t": i / fps, "lm": None})
            i += 1
    cap.release()
    found = sum(1 for f in frames if f["lm"])
    with open(out, "w") as fh:
        json.dump({"video": os.path.basename(video), "fps": fps, "width": width, "height": height, "frames": frames}, fh)
    print(f"{found}/{len(frames)} frames with a pose -> {out}")


# --------------------------------------------------------------------------------------------------
# angles


def wrap(d: float) -> float:
    x = (d + 180.0) % 360.0 - 180.0
    return 180.0 if x == -180.0 else x


def seg(a, b) -> float:
    return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


def angles_from_points(p: dict) -> dict:
    """p: named points in rig space (x forward, y up). Same maths as measure() in rig.ts."""
    t_t = seg(p["hip"], p["shoulder"])

    def leg(s):
        t_thigh = seg(p["hip"], p["knee" + s])
        t_shank = seg(p["knee" + s], p["ankle" + s])
        t_foot = seg(p["heel" + s], p["toe" + s])
        return wrap(t_thigh - t_t - 180), wrap(t_thigh - t_shank), wrap(t_foot - t_shank - 90)

    def arm(s):
        t_upper = seg(p["shoulder"], p["elbow" + s])
        t_fore = seg(p["elbow" + s], p["wrist" + s])
        return wrap(t_upper - t_t - 180), wrap(t_fore - t_upper), t_fore

    hip, knee, ankle = leg("")
    hip2, knee2, ankle2 = leg("2")
    shoulder, elbow, t_fore = arm("")
    shoulder2, elbow2, _ = arm("2")
    return {
        "trunk": wrap(90 - t_t),
        "hip": hip,
        "knee": knee,
        "ankle": ankle,
        "shoulder": shoulder,
        "elbow": elbow,
        "wrist": wrap(seg(p["wrist"], p["index"]) - t_fore),
        "neck": wrap(t_t - seg(p["shoulder"], p["ear"])),
        "hip2": hip2,
        "knee2": knee2,
        "ankle2": ankle2,
        "shoulder2": shoulder2,
        "elbow2": elbow2,
    }


def unwrap(vals: list[float]) -> list[float]:
    out = [vals[0]]
    for v in vals[1:]:
        d = v - out[-1]
        d = (d + 180) % 360 - 180
        out.append(out[-1] + d)
    return out


def fill_gaps(vals: list[float | None]) -> list[float]:
    """Linear interpolation over missing frames; ends hold the nearest value."""
    idx = [i for i, v in enumerate(vals) if v is not None]
    if not idx:
        raise ValueError("no usable frames")
    out = list(vals)
    for i in range(len(out)):
        if out[i] is not None:
            continue
        prev = max((j for j in idx if j < i), default=None)
        nxt = min((j for j in idx if j > i), default=None)
        if prev is None:
            out[i] = vals[nxt]
        elif nxt is None:
            out[i] = vals[prev]
        else:
            u = (i - prev) / (nxt - prev)
            out[i] = vals[prev] + (vals[nxt] - vals[prev]) * u
    return out  # type: ignore[return-value]


def smooth(vals: list[float], fps: float, cutoff_hz: float) -> list[float]:
    """Zero-phase Gaussian low-pass. A Gaussian's -3 dB point is about 0.1325 / sigma (sigma in seconds)."""
    if cutoff_hz <= 0:
        return vals
    sigma = 0.1325 / cutoff_hz * fps
    r = max(1, int(math.ceil(3 * sigma)))
    kernel = [math.exp(-0.5 * (k / sigma) ** 2) for k in range(-r, r + 1)]
    n = len(vals)
    out = []
    for i in range(n):
        acc = 0.0
        w = 0.0
        for k, kv in zip(range(-r, r + 1), kernel):
            j = min(n - 1, max(0, i + k))  # hold the ends
            acc += vals[j] * kv
            w += kv
        out.append(acc / w)
    return out


def resample(vals: list[float], src_fps: float, dst_fps: float, start: float, end: float) -> list[float]:
    out = []
    n = int(round((end - start) * dst_fps))
    for f in range(n + 1):
        t = (start + f / dst_fps) * src_fps
        i = int(math.floor(t))
        u = t - i
        a = vals[min(len(vals) - 1, max(0, i))]
        b = vals[min(len(vals) - 1, max(0, i + 1))]
        out.append(a + (b - a) * u)
    return out


def close_loop(rows: list[list[float]], fps: float, blend_s: float) -> list[list[float]]:
    """Blend the last blend_s seconds towards the first frame so the clip loops without a jump."""
    n = len(rows)
    m = max(1, min(n - 1, int(round(blend_s * fps))))
    out = [r[:] for r in rows]
    for k in range(m + 1):
        i = n - 1 - m + k
        u = k / m
        u = 0.5 - 0.5 * math.cos(math.pi * u)
        out[i] = [a + (b - a) * u for a, b in zip(rows[i], rows[0])]
    return out


def decimate(rows: list[list[float]], tol: float) -> list[int]:
    keep = [0]
    start = 0
    while start < len(rows) - 1:
        end = start + 1
        for cand in range(start + 2, len(rows)):
            ok = True
            for f in range(start + 1, cand):
                u = (f - start) / (cand - start)
                if any(abs(rows[start][c] + (rows[cand][c] - rows[start][c]) * u - rows[f][c]) > tol for c in range(len(rows[0]))):
                    ok = False
                    break
            if not ok:
                break
            end = cand
        keep.append(end)
        start = end
    return keep


ANCHORS = {
    # Where the rig pins the figure, matching tools/exercises.ts.
    "ankle": {"joint": "ankle", "at": {"x": 0, "y": 7}},
    "hip-bench": {"joint": "hip", "at": {"x": 0, "y": 56}},
    "grip-bar": {"joint": "grip", "at": {"x": 0, "y": 228}},
    "elbow-floor": {"joint": "elbow", "at": {"x": 0, "y": 4.2}},
}


def angles(landmarks_path: str, out: str, args) -> dict:
    with open(landmarks_path) as fh:
        data = json.load(fh)
    frames = data["frames"]
    src_fps = float(data["fps"])
    aspect = data["width"] / data["height"] if data.get("height") else 1.0
    usable = [f for f in frames if f["lm"]]
    if len(usable) < 3:
        sys.exit("Too few frames with a pose. Check the framing and light.")

    # The near side faces the camera: its landmarks are more visible.
    def vis(side: int) -> float:
        keys = ["shoulder", "elbow", "wrist", "hip", "knee", "ankle"]
        return sum(f["lm"][LM[k][side]][2] for f in usable for k in keys)

    near = 0 if (args.side == "left" or (args.side == "auto" and vis(0) >= vis(1))) else 1
    far = 1 - near

    # Facing: the nose is in front of the ears. The rig faces +x, so mirror if they face left on screen.
    nose_ahead = [f["lm"][LM["nose"]][0] - f["lm"][LM["ear"][near]][0] for f in usable]
    facing_right = sorted(nose_ahead)[len(nose_ahead) // 2] > 0
    sx = 1.0 if facing_right else -1.0

    def pt(lm, i):
        # Normalised image coords -> a square space (x scaled by aspect), y up.
        return (sx * lm[i][0] * aspect, -lm[i][1])

    series: dict[str, list[float | None]] = {c: [] for c in CHANNELS}
    min_vis = args.min_visibility
    for f in frames:
        lm = f["lm"]
        if not lm:
            for c in CHANNELS:
                series[c].append(None)
            continue
        p = {
            "shoulder": pt(lm, LM["shoulder"][near]),
            "hip": pt(lm, LM["hip"][near]),
            "ear": pt(lm, LM["ear"][near]),
        }
        for name in ["elbow", "wrist", "index", "knee", "ankle", "heel", "toe"]:
            p[name] = pt(lm, LM[name][near])
            p[name + "2"] = pt(lm, LM[name][far])
        a = angles_from_points(p)
        weak_near = min(lm[LM[k][near]][2] for k in ["shoulder", "hip", "knee", "ankle"]) < min_vis
        for c in CHANNELS:
            series[c].append(None if weak_near else a[c])

    start = args.start if args.start is not None else 0.0
    end = args.end if args.end is not None else frames[-1]["t"]
    cols = []
    for c in CHANNELS:
        known = [v for v in series[c] if v is not None]
        if not known:
            sys.exit("No frame had the near side clearly visible. Film square-on to the side.")
        filled = fill_gaps(series[c])
        cols.append(resample(smooth(unwrap(filled), src_fps, args.cutoff), src_fps, args.fps, start, end))
    rows = [list(r) for r in zip(*cols)]
    if args.loop:
        rows = close_loop(rows, args.fps, args.loop_blend)
    # Keep each channel continuous (it may pass 180), shifted by whole turns so it starts in (-180, 180].
    # Wrapping frame by frame would make keyframe interpolation swing the long way round.
    shift = [wrap(v) - v for v in rows[0]]
    rows = [[v + s for v, s in zip(r, shift)] for r in rows]
    keep = decimate(rows, args.tolerance)
    kf = {
        "id": args.id,
        "name": args.name or args.id.replace("-", " ").capitalize(),
        "status": "needs coach review",
        "source": f"video {data.get('video', '?')} {start:.2f}-{end:.2f} s, MediaPipe Pose, smoothed at {args.cutoff} Hz",
        "fps": args.fps,
        "frames": len(rows) - 1,
        "loop": bool(args.loop),
        "anchor": ANCHORS[args.anchor],
        "arms": {"upper": args.arm_upper, "fore": args.arm_fore},
        "channels": CHANNELS,
        "keys": [[f] + [round(v, 1) for v in rows[f]] for f in keep],
    }
    with open(out, "w") as fh:
        json.dump(kf, fh)
        fh.write("\n")
    missing = sum(1 for v in series["knee"] if v is None)
    print(
        f"{len(rows)} frames at {args.fps} fps, {len(keep)} keyframes -> {out}\n"
        f"near side {'left' if near == 0 else 'right'}, facing {'right' if facing_right else 'left'} on screen, "
        f"{missing}/{len(frames)} source frames filled in"
    )
    return kf


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("detect", help="video -> landmarks JSON")
    d.add_argument("video")
    d.add_argument("out")
    d.add_argument("--model", help="a pose_landmarker .task file (default: download the heavy model once)")
    a = sub.add_parser("angles", help="landmarks JSON -> keyframes JSON")
    a.add_argument("landmarks")
    a.add_argument("out")
    a.add_argument("--id", required=True, help="exercise id, e.g. back-squat")
    a.add_argument("--name")
    a.add_argument("--start", type=float, help="seconds into the video where the rep starts")
    a.add_argument("--end", type=float, help="seconds into the video where the rep ends")
    a.add_argument("--fps", type=float, default=30.0)
    a.add_argument("--cutoff", type=float, default=4.0, help="low-pass cutoff in Hz (0 = no smoothing)")
    a.add_argument("--tolerance", type=float, default=0.5, help="keyframe tolerance in degrees")
    a.add_argument("--side", choices=["auto", "left", "right"], default="auto", help="the body side nearest the camera")
    a.add_argument("--min-visibility", type=float, default=0.5)
    a.add_argument("--loop", action="store_true", help="blend the end into the start so it loops")
    a.add_argument("--loop-blend", type=float, default=0.3, help="seconds to blend when looping")
    a.add_argument("--anchor", choices=sorted(ANCHORS), default="ankle")
    a.add_argument("--arm-upper", type=float, default=1.0, help="how long the upper arm looks side-on (wide grips < 1)")
    a.add_argument("--arm-fore", type=float, default=1.0)
    args = ap.parse_args(argv)
    if args.cmd == "detect":
        detect(args.video, args.out, args.model)
    else:
        angles(args.landmarks, args.out, args)


if __name__ == "__main__":
    main()
