"""Frame rules for the exercises in tools/library.py, one list per exercise, from specs/<exercise>.md ("Checks").
tools/checks.py adds them to the 3D pilot's rules, so every clip is checked the same way: every frame, both sides,
the worse side reported. Angles are degrees, distances centimetres. World axes: x to the body's left, y backwards
(a standing body faces -y), z up.
"""
import math


def rules(ck):
    every, key, peak, spread, planted, sides, slower_down = ck.every, ck.key, ck.peak, ck.spread, ck.planted, ck.sides, ck.slower_down
    J, A, META = ck.J, ck.A, ck.META
    X = lambda x, n: x["x"][n]
    sub = lambda a, b: [a[i] - b[i] for i in range(3)]
    norm = lambda v: math.sqrt(sum(c * c for c in v))
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))

    def ang(a, b):
        d = dot(a, b) / max(norm(a) * norm(b), 1e-9)
        return math.degrees(math.acos(max(-1.0, min(1.0, d))))

    mid = lambda x, n: [(J(x, f"{n}_l")[i] + J(x, f"{n}_r")[i]) / 2 for i in range(3)]
    trunk_dir = lambda x: sub(mid(x, "shoulder"), mid(x, "hip"))
    from_vertical = lambda v: ang(v, [0, 0, 1])
    forearm_vertical = sides(lambda x, s: min(from_vertical(sub(J(x, f"wrist_{s}"), J(x, f"elbow_{s}"))),
                                              from_vertical(sub(J(x, f"elbow_{s}"), J(x, f"wrist_{s}")))))
    neck = lambda x: ang(x["head_dir"], trunk_dir(x))
    side_view = lambda v: [0.0, v[1], v[2]]
    body_line = sides(lambda x, s: 180 - ang(side_view(sub(J(x, f"shoulder_{s}"), J(x, f"hip_{s}"))),
                                             side_view(sub(J(x, f"hip_{s}"), J(x, f"ankle_{s}")))))
    sh_y = lambda x: mid(x, "shoulder")[1]
    grip_ratio = lambda x: x["grip_x"] / META["shoulder_x"]
    hand_ratio = lambda x: (abs(J(x, "wrist_l")[0]) + abs(J(x, "wrist_r")[0])) / 2 / META["shoulder_x"]

    def tuck(x, s):
        """Upper arm from the trunk's line, seen square to the body's front (0: by the side, 90: straight out)."""
        t = trunk_dir(x)
        t = [c / norm(t) for c in t]
        u = sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}"))
        along = -dot(u, t)
        return math.degrees(math.atan2(abs(u[0]), along))

    def yaxis(q):
        w, a, b, c = q
        return [2 * (a * b - w * c), 1 - 2 * (a * a + c * c), 2 * (b * c + w * a)]

    wrist_bend = sides(lambda x, s: ang(side_view(yaxis(x["world_rot"][f"hand_{s}"])), side_view(yaxis(x["world_rot"][f"lowerarm_{s}"]))))

    def planted_in(rule, names, phases, hi):
        def r(fr, meta):
            ps = [p for p in meta["phases"] if p[0] in phases]
            t0, t1 = min(p[1] for p in ps), max(p[2] for p in ps)
            sel = [x for x in fr if t0 + 0.02 <= x["t"] <= t1 - 0.02]
            worst = 0.0
            for n in names:
                p0 = sel[0]["joints"][n]
                worst = max(worst, max(math.dist(p0, x["joints"][n]) for x in sel) * 100)
            return rule, worst <= hi, ck.fmt(worst), f"at most {hi}"
        return r

    def moved(rule, names, hi):
        def r(fr, meta):
            worst = max(math.dist(fr[0]["joints"][n], x["joints"][n]) for n in names for x in fr) * 100
            return rule, worst <= hi, ck.fmt(worst), f"at most {hi}"
        return r

    feet = [planted("Feet planted: ankle drift (cm)", "ankle", 0.2),
            planted("Heels and balls of the feet stay down: ball drift (cm)", "ball", 0.2)]
    closed = every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0)
    R = {}
    R["bench-press"] = [
        key("Bar touches the lower chest (cm gap)", "bottom", lambda x: x["bar_back_cm"], 0, 3),
        key("Touch point from the shoulder joints, towards the feet (cm)", "bottom", lambda x: (sh_y(x) - x["bar"][1]) * 100, 6, 18),
        key("Lockout over the shoulder joints (cm, + towards the head)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -4, 4),
        key("Elbows at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        every("Bar never over the face (cm towards the head from the shoulder joints)", lambda x: (x["bar"][1] - sh_y(x)) * 100, -99, 3),
        key("Forearms upright at the touch (° from vertical)", "bottom", forearm_vertical, 0, 20),
        key("Elbows tucked at the touch (° between upper arm and trunk)", "bottom", sides(tuck), 45, 75),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips on the bench (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Grip a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.2, 1.6),
        closed,
        every("Bar clears the body elsewhere (cm)", lambda x: x["bar_body_cm"], -0.5, 999),
        slower_down,
    ]
    R["overhead-press"] = [
        every("Bar stays over the midfoot (cm, + is forward)", lambda x: x["bar_fwd_cm"], -6, 7),
        key("Bar starts in front of the shoulder joints (cm)", "rack", lambda x: (sh_y(x) - x["bar"][1]) * 100, 3, 12),
        key("Bar rests on the front of the shoulders (cm gap)", "rack", lambda x: x["bar_back_cm"], 0, 3),
        key("Lockout over the shoulder joints (cm)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -5, 5),
        key("Elbows at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 10),
        key("Forearms upright in the rack position (° from vertical)", "rack", forearm_vertical, 0, 20),
        every("Bar clears the head (cm)", lambda x: X(x, "bar_head_cm"), 0.5, 999),
        every("Trunk: a small lean back at most", lambda x: A(x, "trunk"), -10, 3),
        every("No leg drive: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 5),
        *feet,
        every("Hands just outside the shoulders (grip width / shoulder width)", grip_ratio, 1.05, 1.5),
        closed,
        slower_down,
    ]
    R["barbell-row"] = [
        every("Trunk a little above parallel", lambda x: A(x, "trunk"), 60, 80),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Knees soft", sides(lambda x, s: A(x, f"knee_{s}")), 15, 35),
        key("Arms straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        key("Bar touches the torso at the top (cm gap)", "top", lambda x: x["bar_back_cm"], 0, 3),
        peak("Elbows bend past a right angle at the top", sides(lambda x, s: A(x, f"elbow_{s}")), 95, 150),
        every("Bar near the midfoot (cm, + is forward)", lambda x: x["bar_fwd_cm"], -18, 6),
        every("Bar clears the legs (cm)", lambda x: x["bar_legs_cm"], 0.5, 999),
        *feet,
        every("Head in line with the trunk (° between them)", neck, 0, 30),
        every("Knees over the toes (° from the foot line, seen from above)", sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 15),
        every("Grip a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.1, 1.6),
        closed,
        slower_down,
    ]
    R["push-up"] = [
        every("One line from shoulders to ankles, from the side (° at the hip, 180 is straight)", body_line, 170, 180),
        key("Arms straight at the top: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        key("Elbows bend to a right angle or more at the bottom", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 90, 130),
        key("Chest just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "low_trunk_cm"), 2, 8),
        key("Elbows tucked at the bottom (° between upper arm and trunk)", "bottom", sides(tuck), 30, 60),
        key("Hands under the shoulders at the top (cm)", "top", sides(lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), -6, 6),
        every("Hands a little wider than the shoulders (hand width / shoulder width)", hand_ratio, 1.1, 1.6),
        moved("Hands stay put: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        every("Palms flat on the floor (cm, lowest point of the hands)", lambda x: X(x, "low_hand_cm"), -0.6, 0.5),
        planted("Toes stay put: ball drift (cm)", "ball", 0.2),
        every("Legs straight: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the body (° between head and trunk)", neck, 0, 20),
        every("Only hands and toes touch the floor: head, trunk and legs clear (cm)",
              lambda x: min(X(x, "low_head_cm"), X(x, "low_trunk_cm"), X(x, "low_leg_cm")), 2, 999),
        slower_down,
    ]
    R["plank"] = [
        every("One line from shoulders to ankles, from the side (° at the hip, 180 is straight)", body_line, 170, 180),
        every("Hips level with the body: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -5, 10),
        every("Legs straight: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 5),
        every("Elbows under the shoulders (cm)", sides(lambda x, s: (J(x, f"elbow_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), -5, 5),
        every("Elbows at a right angle", sides(lambda x, s: A(x, f"elbow_{s}")), 80, 100),
        every("Forearms flat on the floor (cm, lowest point)", lambda x: X(x, "low_forearm_cm"), -1, 1),
        planted("Toes stay put: ball drift (cm)", "ball", 0.2),
        moved("Elbows and hands stay put (cm)", ["elbow_l", "elbow_r", "wrist_l", "wrist_r"], 0.3),
        every("Head in line with the body (° between head and trunk)", neck, 0, 15),
        every("Only forearms and toes touch the floor: head, trunk and legs clear (cm)",
              lambda x: min(X(x, "low_head_cm"), X(x, "low_trunk_cm"), X(x, "low_leg_cm")), 2, 999),
        moved("A hold: the shoulders barely move (cm)", ["shoulder_l", "shoulder_r"], 1.0),
    ]
    R["forward-lunge"] = [
        peak("Front knee flexion at the bottom (Comfort 2015: 117 ± 6)", lambda x: A(x, "knee_l"), 105, 125),
        peak("Front hip flexion at the bottom (Comfort 2015: 93 ± 7)", lambda x: A(x, "hip_l"), 75, 105),
        peak("Front ankle dorsiflexion at the bottom (Comfort 2015: 25 ± 4)", lambda x: A(x, "ankle_l"), 16, 33),
        every("Trunk upright", lambda x: A(x, "trunk"), -2, 15),
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 10),
        key("Front knee no more than 6 cm past the toes at the bottom (cm)", "bottom", lambda x: (J(x, "toe_l")[1] - J(x, "knee_l")[1]) * 100, -99, 6),
        key("Front knee over the foot at the bottom (° from the foot line, seen from above)", "bottom", lambda x: A(x, "knee_track_l"), 0, 12),
        planted_in("Front foot flat and planted from landing to push-off: ankle, ball and heel drift (cm)",
                   ["ankle_l", "ball_l", "heel_l"], ("descent", "bottom", "ascent"), 0.3),
        moved("Back foot pivots on its ball: ball drift (cm)", ["ball_r"], 1.0),
        key("Standing tall between reps: knee", "stand", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        key("Feet together again between reps (cm between the ankles, front to back)", "stand",
            lambda x: abs(J(x, "ankle_l")[1] - J(x, "ankle_r")[1]) * 100, 0, 2),
        slower_down,
    ]
    R["dumbbell-curl"] = [
        every("No swinging: trunk", lambda x: A(x, "trunk"), -3, 3),
        every("Upper arms by the sides (° forward of vertical)", sides(lambda x, s: math.degrees(math.atan2(
            J(x, f"shoulder_{s}")[1] - J(x, f"elbow_{s}")[1], J(x, f"shoulder_{s}")[2] - J(x, f"elbow_{s}")[2]))), -5, 15),
        moved("Elbows move little (cm)", ["elbow_l", "elbow_r"], 5.0),
        key("Arms nearly straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        peak("Elbows fully bent at the top", sides(lambda x, s: A(x, f"elbow_{s}")), 120, 150),
        every("Wrists neutral, from the side (° of bend between hand and forearm)", wrist_bend, 0, 10),
        every("Elbows close to the body (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -3, 9),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        slower_down,
    ]
    R["hip-thrust"] = [
        key("Hips fully extended at the top: hip angle", "top", sides(lambda x, s: A(x, f"hip_{s}")), -5, 8),
        key("Shoulders, hips and knees level at the top (° from level)", "top",
            sides(lambda x, s: abs(90 - from_vertical(sub(J(x, f"knee_{s}"), J(x, f"shoulder_{s}"))))), 0, 10),
        key("Shins upright at the top (° from vertical)", "top",
            sides(lambda x, s: from_vertical(sub(J(x, f"knee_{s}"), J(x, f"ankle_{s}")))), 0, 10),
        key("Knees near a right angle at the top", "top", sides(lambda x, s: A(x, f"knee_{s}")), 80, 100),
        every("No arching past level: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -8, 999),
        key("Hips lowered at the bottom: hip angle", "bottom", sides(lambda x, s: A(x, f"hip_{s}")), 40, 100),
        every("Hips stay off the floor (cm)", lambda x: X(x, "low_trunk_cm"), 2, 999),
        every("Upper back stays on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.5),
        every("Bar pad stays on the hips (cm gap)", lambda x: X(x, "pad_body_cm"), -1.5, 1.0),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        *feet,
        every("Knees stay over the feet (cm outside the ankle; the shins are upright, so there is no line to compare)",
              sides(lambda x, s: A(x, f"knee_out_{s}")), -4, 6),
        closed,
        slower_down,
    ]
    R["lat-pulldown"] = [
        key("Arms long at the top: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 5, 30),
        # ACE: pull towards the top or middle of the chest. Under the chin by 2 cm is the collarbones; 20 cm is mid chest.
        key("Bar finishes under the chin, at the upper to mid chest (cm from the chin down to the bar)", "bottom",
            lambda x: (x["chin"][2] - x["bar"][2]) * 100, 2, 20),
        key("Bar close to the chest at the bottom (cm gap)", "bottom", lambda x: x["bar_back_cm"], 0, 4),
        every("Bar passes in front of the face (cm)", lambda x: X(x, "bar_head_cm"), 0.5, 999),
        every("A slight lean back, no more", lambda x: A(x, "trunk"), -25, 0),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        key("Elbows drawn down at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 80, 140),
        key("Forearms upright at the bottom (° from vertical)", "bottom", forearm_vertical, 0, 25),
        every("Grip wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.3, 1.9),
        every("Seated: hips on the seat (cm)", lambda x: X(x, "seat_cm"), -1.5, 1.0),
        every("Knees at a right angle", sides(lambda x, s: A(x, f"knee_{s}")), 80, 100),
        *feet,
        closed,
        slower_down,
    ]
    return R
