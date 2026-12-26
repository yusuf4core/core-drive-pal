"""Frame rules for the exercises in tools/library.py, one list per exercise, from specs/<exercise>.md ("Checks").
tools/checks.py adds them to the 3D pilot's rules, so every clip is checked the same way: every frame, both sides,
the worse side reported. Angles are degrees, distances centimetres. World axes: x to the body's left, y backwards
(a standing body faces -y), z up.
"""
import math
import os


def no_jumps(fr, meta):
    """Every clip: no joint may jump. A jump is a joint moving more than 8 mm in one frame and more than twice as far
    as in the frame before and the frame after (a smooth move changes speed gradually, however fast it is)."""
    worst, where = 0.0, "none"
    for n in fr[0]["joints"]:
        st = [math.dist(fr[f]["joints"][n], fr[f + 1]["joints"][n]) * 1000 for f in range(len(fr) - 1)]
        for i in range(1, len(st) - 1):
            nb = max(st[i - 1], st[i + 1], 1e-6)
            if st[i] > 8 and st[i] / nb > worst:
                worst, where = st[i] / nb, f"{n}, frame {i}: {st[i]:.0f} mm against {nb:.0f} mm"
    return ("No joint jumps (over 8 mm in a frame and more than twice its neighbours)", worst <= 2.0,
            where if worst > 2.0 else "none", "none")


def no_pass_through(fr, meta):
    """Every clip: the hands and arms never sit more than 1 cm inside the trunk, head or legs, and no equipment sits
    more than 1 cm inside the body or the body inside it (tools/pass_through.py). Skin on skin and skin on a pad
    press in a little, and 1 cm is under two pixels at the size the app shows; anything deeper is a pass-through."""
    out = []
    for key, name in (("arms", "Hands and arms never pass into the trunk, head or legs (cm inside)"),
                      ("kit", "Equipment never passes into the body, nor the body into it (cm inside)")):
        if "through" not in fr[0]:
            out.append((name, False, "not measured: rebuild the clip", "at most 1.0"))
            continue
        worst = max(fr, key=lambda x: x["through"][f"{key}_cm"])
        d = worst["through"][f"{key}_cm"]
        got = "0" if d < 0.05 else f"{d:.1f} ({worst['through'][f'{key}_where']}, frame {worst['f']})"
        out.append((name, d <= 1.0, got, "at most 1.0"))
    return out


def rule_name(r):
    """The name a rule built by the 3D pilot's every, key, peak, spread or planted closes over (None for others)."""
    cells = dict(zip(r.__code__.co_freevars, (c.cell_contents for c in (r.__closure__ or ()))))
    return cells.get("rule")


def _swap(rules, start, new):
    """A copy of a pilot rule list with the rule whose name starts with `start` replaced by `new` (exactly one)."""
    hits = [i for i, r in enumerate(rules) if (rule_name(r) or "").startswith(start)]
    assert len(hits) == 1, (start, hits)
    out = list(rules)
    out[hits[0]] = new
    return out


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
        # 1.65 to 2.2 joint widths (was 1.2 to 1.6): "about 1.5 to 2 times the real shoulder breadth (acromion to
        # acromion), not the rig's joint spacing" (coach review, 21 December 2026, page 4), the acromion breadth taken
        # as 1.1 times the joint spacing (the factor is for the reviewer to check).
        every("Grip 1.5 to 2 shoulder breadths (grip width / shoulder joint width, 1.1 joint widths to a breadth)", grip_ratio, 1.65, 2.2),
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
    def below_trunk(x, s):
        """How far the wrist is below the line from hip to shoulder, seen from the side (cm, + is towards the floor)."""
        h, sh, w = J(x, f"hip_{s}"), J(x, f"shoulder_{s}"), J(x, f"wrist_{s}")
        ty, tz = sh[1] - h[1], sh[2] - h[2]
        n = math.hypot(ty, tz)
        return ((w[1] - h[1]) * tz - (w[2] - h[2]) * ty) / n * 100 * (-1 if ty < 0 else 1)

    def arm_to_trunk(x, s):
        """° between the upper arm and the line from the shoulder joints down to the hip joints (0 is along the side)."""
        return ang(sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}")), sub(mid(x, "hip"), mid(x, "shoulder")))

    # Rewritten on 17 December 2026, before the clip was rebuilt, from Yusuf's brief for it: elbows back close to the
    # ribs at roughly 30 to 45 degrees from the torso, dumbbells beside the lower ribs and never into the hips or
    # thighs, wrists neutral, torso still. The lower ribs are taken as 0.35 to 0.60 of the way from the hip joints to
    # the shoulder joints (my figure, from where the tenth rib and the bottom of the breastbone sit).
    R["dumbbell-row"] = [
        every("Trunk a little above parallel", lambda x: A(x, "trunk"), 60, 80),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Knees soft", sides(lambda x, s: A(x, f"knee_{s}")), 15, 35),
        key("Arms straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        key("Hands hang under the shoulders at the bottom (cm, + is towards the feet)", "bottom",
            sides(lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), -4, 4),
        peak("Elbows bend past a right angle at the top", sides(lambda x, s: A(x, f"elbow_{s}")), 95, 150),
        key("Upper arms 30 to 45° from the trunk at the top (° between the upper arm and the line from shoulder to hip)",
            "top", sides(arm_to_trunk), 30, 45),
        every("Elbows stay close to the ribs (cm outside the shoulder joints)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -6, 10),
        key("Dumbbells finish beside the lower ribs (handle centre: 0 at the hip joints, 1 at the shoulder joints)", "top",
            lambda x: X(x, "db_along"), 0.35, 0.60),
        key("Hands come up beside the trunk at the top (cm below the line from hip to shoulder)", "top",
            sides(below_trunk), -4, 12),
        every("Dumbbells never reach the hips or thighs (cm clear of the legs)", lambda x: X(x, "db_leg_cm"), 1.5, 999),
        every("Both hands move together: wrist heights (cm apart)",
              lambda x: abs(J(x, "wrist_l")[2] - J(x, "wrist_r")[2]) * 100, 0, 1.5),
        every("Palms face each other (° from facing straight inwards)", lambda x: X(x, "palm_in_deg"), 0, 20),
        every("Wrists neutral, seen from the side (° of bend between hand and forearm)", wrist_bend, 0, 15),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        *feet,
        every("Head in line with the trunk (° between them)", neck, 0, 30),
        every("Knees over the toes (° from the foot line, seen from above)", sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 15),
        slower_down,
    ]
    R["dumbbell-rdl"] = [
        every("Dumbbells stay over the midfoot (cm, + is forward)", lambda x: x["bar_fwd_cm"], -4, 10),
        # Knee flexion 0 to 35 (was 10 to 35, corrected 19 December 2026 from the cited sources): ACE and NASM say only
        # "slight knee bend", Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth, and the
        # spec's own start is "about 0 to 15". No source gives a 10 degree floor, and the standing rule (knee at least
        # 170 inside) left a window of one value at the top.
        every("Knees soft and nearly fixed: knee flexion", sides(lambda x, s: A(x, f"knee_{s}")), 0, 35),
        spread("Knee angle changes little (no squatting the weight)", sides(lambda x, s: A(x, f"knee_{s}")), 12),
        peak("Hip flexion at the bottom (Lee 2018, barbell: 80 ± 16)", sides(lambda x, s: A(x, f"hip_{s}")), 64, 100),
        peak("Trunk lean at the bottom", lambda x: A(x, "trunk"), 55, 80),
        key("Standing just short of upright at the top: trunk", "top", lambda x: A(x, "trunk"), 0, 8),
        key("Handles reach mid-shin or a little above (share of the shin: 0 at the ankle joint, 1 at the knee joint)",
            "bottom", lambda x: X(x, "db_shin_share"), 0.4, 0.8),
        every("Arms straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        every("Arms close to vertical (° from vertical)", sides(lambda x, s: math.degrees(math.atan2(
            abs(J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]), J(x, f"shoulder_{s}")[2] - J(x, f"wrist_{s}")[2]))), 0, 30),
        every("Dumbbells travel beside the legs, never into them (cm clear of the legs)", lambda x: X(x, "db_leg_cm"), 1.0, 12),
        every("Both hands move together: wrist heights (cm apart)",
              lambda x: abs(J(x, "wrist_l")[2] - J(x, "wrist_r")[2]) * 100, 0, 1.5),
        every("Palms face each other (° from facing straight inwards)", lambda x: X(x, "palm_in_deg"), 0, 20),
        every("Wrists neutral, seen from the side (° of bend between hand and forearm)", wrist_bend, 0, 15),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        *feet,
        every("Head in line with the trunk (° between them)", neck, 0, 30),
        every("Knees over the toes (° from the foot line, seen from above)", sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 15),
        slower_down,
    ]
    R["calf-raise"] = [
        key("Heels below the balls of the feet at the bottom (ankle, ° past a right angle: - is the stretch)", "bottom",
            lambda x: [X(x, "ankle_l_deg"), X(x, "ankle_r_deg")], -25, -15),
        key("Up on the balls of the feet at the top (ankle, ° past a right angle)", "top",
            lambda x: [X(x, "ankle_l_deg"), X(x, "ankle_r_deg")], 20, 30),
        every("Knees straight, not locked: knee", sides(lambda x, s: A(x, f"knee_{s}")), 1, 8),
        spread("Knees do not bend and straighten", sides(lambda x, s: A(x, f"knee_{s}")), 3),
        every("Body upright: trunk", lambda x: A(x, "trunk"), -5, 5),
        every("Hips over the ankles (cm in front)", sides(lambda x, s: (J(x, f"ankle_{s}")[1] - J(x, f"hip_{s}")[1]) * 100), -4, 4),
        planted("Balls of the feet stay put on the block: ball drift (cm)", "ball", 0.2),
        every("Toes on the block, not through it or off it (cm, lowest point of the toes above the block)",
              lambda x: X(x, "toe_block_cm"), -0.6, 1.0),
        every("Heels stay off the floor (cm, lowest point of the feet)", lambda x: X(x, "sole_block_cm"), 1.0, 999),
        every("Both heels move together: heel heights (cm apart)",
              lambda x: abs(J(x, "heel_l")[2] - J(x, "heel_r")[2]) * 100, 0, 1.0),
        every("Shoulder pads rest on the shoulders (cm gap)", lambda x: X(x, "pad_gap_cm"), -0.6, 1.0),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        every("Head level (° between head and trunk)", neck, 0, 15),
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
    def push_up_variant(hands, extra_rules):
        """The push-up's rules for a variant on a box or with the hands together: the floor measures become measures
        from the surface the hands (or the toes) are on."""
        return [
            every("One line from shoulders to ankles, from the side (° at the hip, 180 is straight)", body_line, 170, 180),
            key("Arms straight at the top: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
            key("Elbows bend to a right angle or more at the bottom", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 90, 130),
            # The first draft measured the chest alone. With the feet on a box the head gets there first.
            key("Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two)", "bottom",
                lambda x: min(X(x, "chest_gap_cm"), X(x, "head_gap_cm")), 2, 8),
            every("Head and chest clear of that surface (cm)", lambda x: min(X(x, "chest_gap_cm"), X(x, "head_gap_cm")), 2, 999),
            *hands,
            moved("Hands stay put: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
            every("Palms flat on their surface (cm, lowest point of the hands)", lambda x: X(x, "hand_surface_cm"), -0.6, 0.5),
            planted("Toes stay put: ball drift (cm)", "ball", 0.2),
            every("Toes on their surface (cm, lowest point of the feet)", lambda x: X(x, "foot_surface_cm"), -0.6, 0.5),
            every("Legs straight: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
            every("Head in line with the body (° between head and trunk)", neck, 0, 20),
            *extra_rules,
            slower_down,
        ]

    def slope(x):
        """How far the body slopes up from the ankles to the shoulders (° from level, seen from the side)."""
        a, b = mid(x, "ankle"), mid(x, "shoulder")
        return math.degrees(math.atan2(b[2] - a[2], abs(b[1] - a[1])))

    # The first draft of the two box push-ups asked for the hands under the shoulders at the top, as on the floor.
    # On a box the shoulders travel along the body on the way down, so the test moved to the bottom (see the specs).
    wide = [
        key("Elbows tucked at the bottom (° between upper arm and trunk)", "bottom", sides(tuck), 30, 60),
        key("Hands beside the chest at the bottom (cm towards the feet from the shoulder joints)", "bottom",
            sides(lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), 0, 12),
        every("Hands a little wider than the shoulders (hand width / shoulder width)", hand_ratio, 1.1, 1.6),
    ]
    R["incline-push-up"] = push_up_variant(wide, [
        every("Body slopes up to the hands (° from level; Ebben 2011 used boxes of 30.5 and 61 cm)", slope, 10, 45),
        every("Only hands and toes touch: trunk and legs clear of the floor (cm)", lambda x: min(X(x, "low_trunk_cm"), X(x, "low_leg_cm")), 2, 999),
    ])
    R["decline-push-up"] = push_up_variant(wide, [
        every("Body slopes down to the hands (° from level; Ebben 2011 used boxes of 30.5 and 61 cm)", slope, -30, -3),
        every("Shins clear of the box (cm)", lambda x: X(x, "leg_box_cm"), 1, 999),
        every("Only hands and toes touch: trunk and legs clear of the floor (cm)", lambda x: min(X(x, "low_trunk_cm"), X(x, "low_leg_cm")), 2, 999),
    ])
    R["diamond-push-up"] = push_up_variant([
        key("Elbows not flared at the bottom (° between upper arm and trunk)", "bottom", sides(tuck), 0, 60),
        key("Hands under the chest at the top (cm towards the feet from the shoulder joints)", "top",
            sides(lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), 2, 20),
        # The first draft asked for the wrists within 0.6 of the shoulder joints' width. Hands 17 to 19 cm long,
        # turned in until the fingertips meet, cannot do that on either body, so the gap itself is measured.
        every("Hands together: gap between them (cm)", lambda x: X(x, "hands_gap_cm"), 0, 5),
        every("Wrists inside the shoulders (hand width / shoulder width)", hand_ratio, 0.3, 1.0),
    ], [
        every("Only hands and toes touch: trunk and legs clear of the floor (cm)", lambda x: min(X(x, "low_trunk_cm"), X(x, "low_leg_cm")), 2, 999),
    ])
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
    thigh_level = sides(lambda x, s: math.degrees(math.atan2(
        J(x, f"hip_{s}")[2] - J(x, f"knee_{s}")[2], math.hypot(J(x, f"hip_{s}")[0] - J(x, f"knee_{s}")[0],
                                                              J(x, f"hip_{s}")[1] - J(x, f"knee_{s}")[1]))))
    shin_lean = sides(lambda x, s: math.degrees(math.atan2(
        J(x, f"ankle_{s}")[1] - J(x, f"knee_{s}")[1], J(x, f"knee_{s}")[2] - J(x, f"ankle_{s}")[2])))
    R["bodyweight-squat"] = [
        key("Thighs level or nearly at the bottom (° above level)", "bottom", thigh_level, -5, 15),
        peak("Knee flexion at the bottom", sides(lambda x, s: A(x, f"knee_{s}")), 100, 125),
        key("Shins and trunk roughly parallel at the bottom (° between them, side view)", "bottom",
            lambda x: abs(A(x, "trunk") - max(shin_lean(x))), 0, 12),
        every("Trunk lean never past 50°", lambda x: A(x, "trunk"), -5, 50),
        every("Weight over the feet: shoulders in front of the midfoot (cm)", lambda x: X(x, "balance_cm"), -6, 10),
        *feet,
        every("Knees track over the toes (° between knee line and foot line, seen from above)",
              sides(lambda x, s: A(x, f"knee_track_{s}")), 0, 12),
        key("Knees do not cave in at the bottom (cm the knee sits outside the ankle)", "bottom",
            sides(lambda x, s: A(x, f"knee_out_{s}")), 0, 15),
        every("Feet a little wider than the hips (ankle width / hip width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / (abs(J(x, "hip_l")[0]) + abs(J(x, "hip_r")[0])), 1.2, 1.8),
        key("Standing tall at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), -5, 5),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        every("Hands clear the legs (cm)", lambda x: X(x, "hands_legs_cm"), 1.0, 999),
        slower_down,
    ]
    R["barbell-curl"] = [
        every("No swinging: trunk", lambda x: A(x, "trunk"), -3, 3),
        every("Upper arms by the sides (° forward of vertical)", sides(lambda x, s: math.degrees(math.atan2(
            J(x, f"shoulder_{s}")[1] - J(x, f"elbow_{s}")[1], J(x, f"shoulder_{s}")[2] - J(x, f"elbow_{s}")[2]))), -5, 15),
        moved("Elbows move little (cm)", ["elbow_l", "elbow_r"], 5.0),
        key("Arms nearly straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        peak("Elbows fully bent at the top", sides(lambda x, s: A(x, f"elbow_{s}")), 120, 150),
        every("Wrists neutral, from the side (° of bend between hand and forearm)", wrist_bend, 0, 10),
        every("Elbows close to the body (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -3, 9),
        every("Grip about shoulder width (grip width / shoulder width)", grip_ratio, 0.9, 1.3),
        closed,
        every("Bar clears the body (cm)", lambda x: x["bar_body_cm"], 0.3, 999),
        moved("Only the arms move: shoulder joints stay put (cm)", ["shoulder_l", "shoulder_r"], 2.0),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        slower_down,
    ]
    R["reverse-curl"] = R["barbell-curl"][:-1] + [
        key("Palms down: the gripping side of the hands faces the body at the bottom (° from facing straight back)", "bottom",
            lambda x: X(x, "palm_back_deg"), 0, 25),
        slower_down,
    ]
    shoulder_z = lambda x: mid(x, "shoulder")[2] * 100
    R["barbell-shrug"] = [
        spread("Shoulders rise (cm, shoulder joints)", shoulder_z, 12, 4),
        spread("Straight up, no rolling: shoulder joints forward and back (cm)", lambda x: sh_y(x) * 100, 1.5),
        every("Arms stay straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        spread("Elbows do not bend to lift the bar (° of change)", lambda x: (A(x, "elbow_l") + A(x, "elbow_r")) / 2, 3),
        spread("The bar rises with the shoulders (cm, bar rise minus shoulder rise)", lambda x: x["bar"][2] * 100 - shoulder_z(x), 1.5),
        every("No swinging: trunk", lambda x: A(x, "trunk"), -3, 3),
        spread("Head stays where it is (cm)", lambda x: J(x, "head")[2] * 100, 1.0),
        every("Wrists neutral, from the side (° of bend between hand and forearm)", wrist_bend, 0, 10),
        every("Palms down: the gripping side of the hands faces the body (° from facing straight back)", lambda x: X(x, "palm_back_deg"), 0, 25),
        every("Grip about shoulder width (grip width / shoulder width)", grip_ratio, 0.9, 1.3),
        closed,
        every("Bar clears the body (cm)", lambda x: x["bar_body_cm"], 0.3, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        slower_down,
    ]
    R["close-grip-bench"] = [
        key("Bar touches the lower chest (cm gap)", "bottom", lambda x: x["bar_back_cm"], 0, 3),
        key("Touch point from the shoulder joints, towards the feet (cm)", "bottom", lambda x: (sh_y(x) - x["bar"][1]) * 100, 8, 24),
        key("Lockout over the shoulder joints (cm, + towards the head)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -4, 4),
        key("Elbows at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        every("Bar never over the face (cm towards the head from the shoulder joints)", lambda x: (x["bar"][1] - sh_y(x)) * 100, -99, 3),
        key("Forearms upright at the touch (° from vertical)", "bottom", forearm_vertical, 0, 20),
        key("Elbows close to the ribs at the touch (° between upper arm and trunk)", "bottom", sides(tuck), 0, 35),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips on the bench (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Hands in line with the shoulders (grip width / shoulder width)", grip_ratio, 0.9, 1.15),
        closed,
        every("Bar clears the body elsewhere (cm)", lambda x: x["bar_body_cm"], -0.5, 999),
        slower_down,
    ]

    upper_arm_upright = sides(lambda x, s: from_vertical(sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}"))))
    R["lying-triceps-extension"] = [
        key("Lockout over the shoulder joints (cm, + towards the head)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -4, 4),
        key("Elbows straight at the top", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        key("Elbows bend past a right angle at the bottom", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 90, 130),
        key("Bar comes down to the forehead or just behind the head (cm gap)", "bottom", lambda x: X(x, "bar_head_cm"), 1, 6),
        every("Bar clears the head (cm)", lambda x: X(x, "bar_head_cm"), 1, 999),
        every("Upper arms stay close to upright (° from vertical)", upper_arm_upright, 0, 20),
        every("Elbows shoulder width apart (cm outside the shoulder joints)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -6, 6),
        moved("Only the forearms move: shoulder joints stay put (cm)", ["shoulder_l", "shoulder_r"], 3.0),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips on the bench (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Hands in line with the shoulders (grip width / shoulder width)", grip_ratio, 0.9, 1.15),
        closed,
        slower_down,
    ]

    R["goblet-squat"] = [
        key("Hips below the knees at the bottom (° the thighs sit above level: below 0 is past level)", "bottom", thigh_level, -15, 0),
        peak("Knee flexion at the bottom", sides(lambda x, s: A(x, f"knee_{s}")), 115, 140),
        every("Back straight, trunk lean never past 45°", lambda x: A(x, "trunk"), -5, 45),
        every("Weight over the feet: shoulders in front of the midfoot (cm)", lambda x: X(x, "balance_cm"), -6, 10),
        *feet,
        every("Knees track over the toes while they are bent 30° or more (° from the foot line, seen from above)",
              sides(lambda x, s: A(x, f"knee_track_{s}") if A(x, f"knee_{s}") >= 30 else 0.0), 0, 12),
        key("Knees do not cave in at the bottom (cm the knee sits outside the ankle)", "bottom",
            sides(lambda x, s: A(x, f"knee_out_{s}")), 0, 15),
        every("Feet about shoulder width apart (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.8, 1.3),
        key("Standing tall at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), -5, 5),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        every("Dumbbell upright against the chest (° between dumbbell and trunk)", lambda x: X(x, "db_trunk_deg"), 0, 10),
        key("Dumbbell held at the chest (cm gap)", "top", lambda x: X(x, "db_body_cm"), 0.3, 4),
        every("Dumbbell clears the body (cm)", lambda x: X(x, "db_body_cm"), 0.3, 999),
        every("Both hands on the dumbbell (cm gap, palms to the top head)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Elbows close to the ribs (cm outside the shoulder joints)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -10, 6),
        every("Arms clear the legs (cm)", lambda x: X(x, "arms_legs_cm"), 0.3, 999),
        slower_down,
    ]
    arm_up = sides(lambda x, s: math.degrees(math.atan2(J(x, f"shoulder_{s}")[1] - J(x, f"wrist_{s}")[1],
                                                         J(x, f"shoulder_{s}")[2] - J(x, f"wrist_{s}")[2])))
    R["front-raise"] = [
        every("No swinging: trunk", lambda x: A(x, "trunk"), -3, 3),
        key("Arms level with the shoulders at the top (° the arm is raised from hanging, 90 is level)", "top", arm_up, 80, 100),
        key("Dumbbells start in front of the thighs (cm gap)", "bottom", lambda x: X(x, "db_body_cm"), 0.3, 3),
        every("Elbows straight or a little bent", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 20),
        every("Hands about shoulder width apart (hand width / shoulder width)", hand_ratio, 0.85, 1.25),
        key("Handles level at the bottom, palms to the thighs (° of tilt)", "bottom", lambda x: X(x, "handle_tilt_deg"), 0, 6),
        key("Hands turned out a little at the top, inner ends of the dumbbells up (° of tilt)", "top", lambda x: X(x, "handle_tilt_deg"), 8, 30),
        every("Wrists neutral, from the side (° of bend between hand and forearm)", wrist_bend, 0, 10),
        moved("Shoulders stay down and back: shoulder joints move little (cm)", ["shoulder_l", "shoulder_r"], 3.0),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.3, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    R["seated-dumbbell-press"] = [
        # 0 to 30 (was 0 to 15): "allow handle clearance up to ~30 cm" (coach review, 21 December 2026, page 21). The
        # grip width rule below is dropped by the spec ("remove bottom absolute grip width").
        key("Dumbbells start at shoulder level (cm the handles sit above the shoulder joints)", "bottom",
            lambda x: (x["bar"][2] - mid(x, "shoulder")[2]) * 100, 0, 30),
        key("Lockout over the shoulder joints (cm)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -5, 5),
        key("Elbows straight at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 10),
        key("Forearms upright at the bottom (° from vertical)", "bottom", forearm_vertical, 0, 25),
        every("Hands shoulder width or a little wider (grip width / shoulder width)", grip_ratio, 1.0, 1.6),
        every("Palms face forward (° from facing straight ahead)", lambda x: X(x, "palm_fwd_deg"), 0, 25),
        every("Trunk upright, no arch: trunk", lambda x: A(x, "trunk"), -5, 5),
        every("Back against the bench back (cm gap)", lambda x: X(x, "back_cm"), -0.6, 1.5),
        every("Seated on the bench (cm gap)", lambda x: X(x, "seat_cm"), -0.6, 1.5),
        every("Dumbbells clear the head and shoulders (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        *feet,
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    over_hip = lambda x, s: (J(x, f"knee_{s}")[1] - J(x, f"hip_{s}")[1]) * 100
    over_shoulder = lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100
    knee = lambda x, s: A(x, f"knee_{s}")
    bug = []
    # u > 0 ("out"): the right arm and the left leg reach. "out-other": the left arm and the right leg.
    for ph, arm, leg, name in (("out", "r", "l", "right arm and left leg"), ("out-other", "l", "r", "left arm and right leg")):
        still_arm, still_leg = leg, arm
        bug += [
            key(f"Reach, {name}: the leg nearly straight (knee)", ph, lambda x, leg=leg: knee(x, leg), 0, 20),
            key(f"Reach, {name}: the foot just short of the floor (cm, lowest point)", ph, lambda x, leg=leg: X(x, f"leg_floor_{leg}_cm"), 2, 12),
            key(f"Reach, {name}: the hand and forearm just short of the floor (cm, lowest point)", ph, lambda x, arm=arm: X(x, f"arm_floor_{arm}_cm"), 2, 12),
            key(f"Reach, {name}: the other knee stays at a right angle", ph, lambda x, s=still_leg: knee(x, s), 80, 100),
            key(f"Reach, {name}: the other knee stays over the hip (cm)", ph, lambda x, s=still_leg: over_hip(x, s), -6, 6),
            key(f"Reach, {name}: the other arm stays over the shoulder (cm)", ph, lambda x, s=still_arm: over_shoulder(x, s), -6, 6),
        ]
    R["cable-crunch"] = [
        every("Kneeling tall: thighs upright (° from vertical)",
              sides(lambda x, s: from_vertical(sub(J(x, f"hip_{s}"), J(x, f"knee_{s}")))), 0, 10),
        moved("Hips stay put (cm): hips and pelvis", ["hip_l", "hip_r", "pelvis"], 1.0),
        spread("Hips locked: pelvis tilt change (°)", lambda x: X(x, "pelvis_tilt_deg"), 3),
        key("Tall at the start, a little forward: trunk lean", "top", lambda x: A(x, "trunk"), 0, 15),
        peak("The spine curls down: trunk lean at the bottom", lambda x: A(x, "trunk"), 45, 75),
        key("Elbows come down towards the thighs (cm above the hip joints)", "bottom", lambda x: X(x, "elbow_hip_cm"), -10, 15),
        every("Hands stay by the head: knuckles to the head joint (cm)",
              sides(lambda x, s: math.dist(J(x, f"hand_{s}"), J(x, "head")) * 100), 0, 25),
        every("Hands closed on the rope (cm gap, palm and fingers)", lambda x: X(x, "hand_rope_cm"), -0.8, 1.0),
        every("Rope and cable clear of the head and face (cm)", lambda x: X(x, "rope_head_cm"), 0.5, 999),
        every("Knees on the mat (cm)", lambda x: X(x, "knee_mat_cm"), -0.8, 1.0),
        every("Feet rest on the mat (cm)", lambda x: X(x, "foot_mat_cm"), -0.8, 1.0),
        planted("Knees stay put: knee drift (cm)", "knee", 0.2),
        slower_down,
    ]
    # Written 18 December 2026 from PureGym and Gravitus: knee and hand on the bench, trunk close to parallel, flat
    # back, arm hanging straight, elbow back close to the side until just past the trunk, forearm upright, dumbbell to
    # the waist or hip, palm in, shoulders and hips square, one second at the top, two seconds down.
    # Written 18 December 2026 from BodBot and LoadMuscle: one hand on the frame at about shoulder height, feet
    # shoulder-width, leaning back with the arm straight and the body straight, pulled into the frame, a pause, a slow
    # lowering, no momentum, no shrugging.
    # Written 18 December 2026 from NASM, Coach, PureGym and Hinge Health: an inverted V, legs straight, hands a
    # little wider than the shoulders, elbows tucked at about 45 degrees, the head down between the hands until it is
    # just above the floor, a pause, arms not locked at the top.
    def turned_out(x, s):
        v = sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}"))
        return math.degrees(math.asin(min(1.0, abs(v[0]) / math.sqrt(sum(q * q for q in v)))))

    # Written 18 December 2026 from Peloton, Coach and StrengthLog: standing knee soft, back flat, hinge at the hips,
    # trunk and back leg one line about parallel to the floor, hips and shoulders square, eyes on the floor ahead.
    # Written 18 December 2026 from PureGym, REP Fitness, Life Time and ACE: the ball of the foot on a step, the heel
    # below it at the bottom, as high as it goes at the top, a pause there, a slow lowering, no bouncing; the dumbbell
    # on the working side, the other hand holding on, the free knee bent.
    # Written 18 December 2026 from Coach and StrengthLog: hands slightly wider than the shoulders, overhand, heels on
    # the floor, straight from head to heels, pulled up until the chest nearly touches, lowered slowly; no chin jab,
    # no hip sag, no hip thrust.
    # Written 18 December 2026 from StrengthLog, Coach and WebMD: straight arms overhead, the upper arms vertical and
    # still, elbows forward and about shoulder width, only the elbows bend, the dumbbells behind the head without
    # touching it, torso still and braced, pressed back up, not locked.
    R["db-overhead-tricep"] = [
        every("Standing tall, torso still: trunk", lambda x: A(x, "trunk"), -3, 6),
        spread("Torso does not rock", lambda x: A(x, "trunk"), 3),
        every("Upper arms up by the head (° forward of vertical)", sides(lambda x, s: math.degrees(math.atan2(
            J(x, f"shoulder_{s}")[1] - J(x, f"elbow_{s}")[1], J(x, f"elbow_{s}")[2] - J(x, f"shoulder_{s}")[2]))), 0, 20),
        every("Elbows about shoulder width (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -4, 8),
        moved("Elbows stay put (cm)", ["elbow_l", "elbow_r"], 4.0),
        key("Arms straight overhead at the top, not locked: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 4, 15),
        peak("Dumbbells lowered behind the head: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 90, 145),
        key("Hands behind the head at the bottom (cm behind the head joint)", "bottom", lambda x: X(x, "hands_behind_head_cm"), 0, 999),
        every("Arms clear of the head (cm)", lambda x: X(x, "arm_head_cm"), 0.5, 999),
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), 0, 1.0),
        every("Dumbbells clear of the head and body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbells clear of each other (cm)", lambda x: X(x, "db_db_cm"), 0.5, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    R["table-row"] = [
        every("Straight from head to heels: no hip sag or thrust (° bend at the hips)", lambda x: X(x, "body_line_deg"), 0, 10),
        key("Arms straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        key("Chest pulled up to the table at the top (cm gap)", "top", lambda x: X(x, "chest_table_cm"), 0, 3),
        every("Back clear of the floor (cm)", lambda x: X(x, "back_floor_cm"), 1, 999),
        every("Heels on the floor (cm, lowest point of the feet)", lambda x: X(x, "heel_floor_cm"), -0.6, 0.6),
        every("Hands slightly wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.05, 1.5),
        every("Hands closed on the table edge (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        every("Both hands move together: elbows (° apart)", lambda x: abs(A(x, "elbow_l") - A(x, "elbow_r")), 0, 5),
        every("Head in line with the trunk, no chin jab (° between them)", neck, 0, 20),
        every("Legs straight: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 10),
        slower_down,
    ]
    R["single-leg-db-calf-raise"] = [
        key("Heel below the ball of the foot at the bottom (ankle, ° past a right angle: - is the stretch)", "bottom",
            lambda x: X(x, "ankle_deg"), -25, -15),
        key("Up on the ball of the foot at the top (ankle, ° past a right angle)", "top", lambda x: X(x, "ankle_deg"), 20, 30),
        every("Standing knee straight, not locked: knee", lambda x: A(x, "knee_l"), 1, 8),
        spread("Standing knee does not bend and straighten", lambda x: A(x, "knee_l"), 3),
        every("Free knee bent, the foot behind: knee", lambda x: A(x, "knee_r"), 60, 100),
        every("Free foot off the step (cm)", lambda x: X(x, "free_foot_cm"), 5, 999),
        every("Body upright: trunk", lambda x: A(x, "trunk"), -5, 5),
        every("Hip over the ankle (cm in front)", lambda x: (J(x, "ankle_l")[1] - J(x, "hip_l")[1]) * 100, -4, 4),
        moved("Ball of the foot stays put on the step: ball drift (cm)", ["ball_l"], 0.2),
        every("Toes on the step, not through it or off it (cm, lowest point of the toes above the step)",
              lambda x: X(x, "toe_block_cm"), -0.6, 1.0),
        every("Heel stays off the floor (cm, lowest point of the foot)", lambda x: X(x, "sole_floor_cm"), 1.0, 999),
        every("Dumbbell clear of the body (cm)", lambda x: X(x, "db_body_cm"), 1.0, 999),
        every("Hand closed on the dumbbell (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Other hand holds the upright (cm gap)", lambda x: X(x, "hand_upright_cm"), -0.8, 1.0),
        every("Head level (° between head and trunk)", neck, 0, 15),
        slower_down,
    ]
    R["bw-single-leg-rdl"] = [
        key("Trunk about parallel to the floor at the bottom (° from upright)", "bottom", lambda x: A(x, "trunk"), 65, 90),
        key("Trunk and back leg in one line at the bottom (° off straight)", "bottom", lambda x: X(x, "line_deg"), 0, 15),
        key("Back leg about parallel to the floor at the bottom (° below level)", "bottom", lambda x: X(x, "back_leg_deg"), -10, 20),
        key("Back foot off the floor during the hinge (cm)", "bottom", lambda x: X(x, "back_foot_cm"), 10, 999),
        every("Standing knee soft, not locked and not squatting: knee", lambda x: A(x, "knee_l"), 5, 30),
        every("Hips square to the floor, not opening (° the hip line tilts)", lambda x: X(x, "hips_roll_deg"), 0, 5),
        every("Shoulders square to the floor (° the shoulder line tilts)", lambda x: X(x, "shoulders_roll_deg"), 0, 5),
        every("Balanced over the standing foot (cm, body's mean point from the middle of the foot)",
              lambda x: X(x, "balance_cm"), -5, 5),
        moved("Standing foot planted: ankle drift (cm)", ["ankle_l"], 0.3),
        every("Head in line with the trunk, eyes down (° between them)", neck, 0, 25),
        slower_down,
    ]
    # Written 18 December 2026 from Legion and Sweat, on top of the bodyweight rules: a dumbbell in the hand opposite
    # the standing leg, lowered straight towards the floor, held all the way, clear of the legs and the floor.
    R["single-leg-rdl"] = [
        *R["bw-single-leg-rdl"][:-1],
        every("Hand closed on the dumbbell (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbell clear of the legs and body (cm)", lambda x: X(x, "db_body_cm"), 1.0, 999),
        every("Dumbbell clear of the floor (cm)", lambda x: X(x, "db_floor_cm"), 3.0, 999),
        slower_down,
    ]
    R["pike-push-up"] = [
        every("Inverted V: hips high (° between trunk and legs at the hips)", lambda x: X(x, "hip_angle_deg"), 45, 100),
        every("Legs straight: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 10),
        key("Arms straight but not locked at the top: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 3, 15),
        key("Elbows bend to a right angle or so at the bottom", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 75, 130),
        key("Head just above the floor at the bottom (cm)", "bottom", lambda x: X(x, "head_floor_cm"), 1, 6),
        every("Head never touches the floor (cm)", lambda x: X(x, "head_floor_cm"), 1, 999),
        key("Head comes down between the hands (cm from the middle)", "bottom", lambda x: X(x, "head_x_cm"), 0, 8),
        key("Head level with the hands at the bottom (cm, + towards the feet)", "bottom", lambda x: X(x, "head_hands_cm"), -12, 12),
        key("Elbows tucked, not flared (° the upper arm turns out from straight back)", "bottom", sides(turned_out), 0, 50),
        every("Hands a little wider than the shoulders (hand width / shoulder width)", hand_ratio, 1.05, 1.5),
        moved("Hands stay put: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        every("Palms flat on the floor (cm, lowest point of the hands)", lambda x: X(x, "hand_floor_cm"), -0.6, 0.5),
        planted("Toes stay put: ball drift (cm)", "ball", 0.2),
        every("Toes on the floor (cm, lowest point of the feet)", lambda x: X(x, "foot_floor_cm"), -0.6, 0.5),
        every("Trunk clear of the floor (cm)", lambda x: X(x, "low_trunk_cm"), 5, 999),
        every("Head in line with the trunk (° between head and trunk)", neck, 0, 25),
        slower_down,
    ]
    R["door-frame-row"] = [
        key("Leaning back with the arm straight at the start (° the body leans back)", "bottom",
            lambda x: X(x, "body_back_deg"), 20, 40),
        key("Arm straight at the start: elbow", "bottom", lambda x: A(x, "elbow_l"), 0, 12),
        every("Body straight from head to heels (° bend at the hips)", lambda x: X(x, "body_line_deg"), 0, 10),
        every("Never past upright (° the body leans back)", lambda x: X(x, "body_back_deg"), 0, 45),
        peak("Elbow bends well past a right angle at the top", lambda x: A(x, "elbow_l"), 100, 140),
        key("Pulled in towards the frame at the top (cm from the trunk to the frame)", "top",
            lambda x: X(x, "chest_frame_cm"), 0, 30),
        every("Elbow close to the side (cm outside the shoulder joint)",
              lambda x: (abs(J(x, "elbow_l")[0]) - abs(J(x, "shoulder_l")[0])) * 100, -8, 10),
        every("Hand stays on the frame (cm gap)", lambda x: X(x, "hand_frame_cm"), -0.8, 1.0),
        every("Hips square, no twisting (° the hip line tilts)", lambda x: X(x, "hips_roll_deg"), 0, 5),
        *feet,
        every("Head in line with the trunk (° between them)", neck, 0, 20),
        slower_down,
    ]
    R["single-arm-db-row"] = [
        every("Trunk close to parallel to the floor", lambda x: A(x, "trunk"), 65, 90),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        moved("Hips and head still (cm): pelvis, neck, head", ["pelvis", "neck", "head"], 1.0),
        every("Hips square to the floor, no twisting (° the hip line tilts)", lambda x: X(x, "hips_roll_deg"), 0, 5),
        key("Arm straight at the bottom: elbow", "bottom", lambda x: A(x, "elbow_l"), 0, 12),
        key("Hand hangs under the shoulder at the bottom (cm, + is towards the feet)", "bottom",
            lambda x: (J(x, "wrist_l")[1] - J(x, "shoulder_l")[1]) * 100, -5, 5),
        peak("Elbow bends to about a right angle at the top", lambda x: A(x, "elbow_l"), 80, 120),
        key("Elbow just past the trunk at the top (° between the upper arm and the line from shoulder to hip)", "top",
            lambda x: arm_to_trunk(x, "l"), 10, 30),
        key("Dumbbell to the waist (handle centre: 0 at the hip joints, 1 at the shoulder joints)", "top",
            lambda x: X(x, "db_along"), 0.15, 0.60),
        every("Elbow close to the side (cm outside the shoulder joint)",
              lambda x: (abs(J(x, "elbow_l")[0]) - abs(J(x, "shoulder_l")[0])) * 100, -6, 10),
        every("Palm faces in (° from facing straight inwards)", lambda x: X(x, "palm_in_deg"), 0, 20),
        every("Wrist neutral, seen from the side (° of bend between hand and forearm)", lambda x: ang(side_view(yaxis(x["world_rot"]["hand_l"])), side_view(yaxis(x["world_rot"]["lowerarm_l"]))), 0, 15),
        every("Dumbbell clears the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbell clears the legs (cm)", lambda x: X(x, "db_leg_cm"), 1.5, 999),
        every("Hand closed on the handle (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Knee on the bench (cm gap)", lambda x: X(x, "knee_bench_cm"), -0.8, 1.0),
        every("Other hand flat on the bench (cm gap)", lambda x: X(x, "hand_bench_cm"), -0.8, 1.0),
        every("Bench arm nearly straight: right elbow", lambda x: A(x, "elbow_r"), 0, 20),
        every("Standing foot flat on the floor (cm gap)", lambda x: X(x, "foot_floor_cm"), -0.8, 1.0),
        planted("Standing foot planted: ankle drift (cm)", "ankle", 0.2),
        every("Head in line with the trunk (° between them)", neck, 0, 30),
        slower_down,
    ]
    R["hip-abduction"] = [
        every("Sitting upright, no rocking: trunk", lambda x: A(x, "trunk"), -3, 3),
        moved("Upper body still (cm): pelvis, neck, head", ["pelvis", "neck", "head"], 0.5),
        key("Knees together to start (cm between the knee joints)", "start", lambda x: X(x, "knee_apart_cm"), 0, 25),
        key("Knees pushed apart at the widest (° each thigh turned out from straight ahead)", "hold",
            lambda x: min(X(x, "thigh_out_l_deg"), X(x, "thigh_out_r_deg")), 30, 50),
        every("Both legs move together (° between them)", lambda x: abs(X(x, "thigh_out_l_deg") - X(x, "thigh_out_r_deg")), 0, 3),
        every("Knees bent near a right angle: knee", sides(knee), 70, 110),
        every("Sitting on the seat (cm gap)", lambda x: X(x, "seat_cm"), -0.8, 1.0),
        every("Back on the back pad (cm gap)", lambda x: X(x, "back_pad_cm"), -0.8, 2.5),
        every("Knees against the pads (cm gap)", lambda x: X(x, "knee_pad_cm"), -0.8, 1.5),
        every("Feet on the foot rests (cm gap)", lambda x: X(x, "foot_rest_cm"), -0.8, 1.0),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    R["hack-squat"] = [
        every("Sled runs on its rails: hips stay on the rail line (cm off it)", lambda x: abs(X(x, "hip_line_cm")), 0, 1.0),
        every("Back stays on the pad (cm gap, mid and upper back)", lambda x: X(x, "back_pad_cm"), -0.8, 2.5),
        key("Thighs parallel to the plate at the bottom (° past level, + is above)", "bottom", lambda x: X(x, "thigh_level_deg"), -3, 8),
        key("Knees near a right angle at the bottom: knee", "bottom", sides(knee), 80, 115),
        key("Knees not locked at the top: knee", "top", sides(knee), 5, 20),
        key("Knees no more than a little past the toes at the bottom (cm)", "bottom", lambda x: X(x, "knee_past_toe_cm"), -99, 5),
        # Only while the knees are bent 30 or more (coach review, 21 December 2026, page 33: tracking "only in the
        # flexed phase, as squat").
        every("Knees track over the feet, not caving in, while bent 30° or more (cm outside the ankles)",
              lambda x: X(x, "knee_track_cm") if min(knee(x, "l"), knee(x, "r")) >= 30 else 0.0, -2, 99),
        every("Heels stay on the plate (cm gap)", lambda x: X(x, "heel_plate_cm"), -0.8, 1.0),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        *feet,
        slower_down,
    ]
    R["face-pull"] = [
        every("Standing tall, no leaning back: trunk", lambda x: A(x, "trunk"), -3, 3),
        key("Arms nearly straight at the start: elbow", "reach", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 25),
        key("Hands finish at the height of the nose (cm above it)", "squeeze", lambda x: X(x, "hand_nose_z_cm"), -8, 8),
        key("Shoulders turned out: hands above the elbows at the end (cm)", "squeeze", lambda x: X(x, "hand_over_elbow_cm"), 5, 999),
        # -15 to 5 (was -15 to 0): "elbows out near shoulder level" (coach review, 21 December 2026, page 9).
        key("Elbows out and a little below the shoulders at the end (cm above the shoulder joints)", "squeeze",
            lambda x: X(x, "elbow_shoulder_cm"), -15, 5),
        key("Ends pulled apart: hands beside the face (cm apart)", "squeeze",
            lambda x: abs(J(x, "hand_l")[0] - J(x, "hand_r")[0]) * 100, 22, 60),
        every("Hands and forearms clear of the head (cm)", lambda x: X(x, "arm_head_cm"), 0.5, 999),
        every("Hands closed on the rope (cm gap, palm and fingers)", lambda x: X(x, "hand_rope_cm"), -0.8, 1.0),
        every("Rope and cable clear of the head and body (cm)", lambda x: X(x, "rope_body_cm"), 0.5, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    R["overhead-cable-ext"] = [
        every("Standing tall, no forward pitch: trunk", lambda x: A(x, "trunk"), -3, 6),
        every("Upper arms up by the head (° forward of vertical)", sides(lambda x, s: math.degrees(math.atan2(
            J(x, f"shoulder_{s}")[1] - J(x, f"elbow_{s}")[1], J(x, f"elbow_{s}")[2] - J(x, f"shoulder_{s}")[2]))), 0, 30),
        every("Elbows tucked, not flared (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -12, 0),
        moved("Elbows stay put (cm)", ["elbow_l", "elbow_r"], 4.0),
        key("Arms straight overhead at the top, not locked: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 4, 15),
        peak("Hands go behind the head: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 110, 145),
        key("Hands behind the head at the bottom (cm behind the head joint)", "bottom", lambda x: X(x, "hands_behind_head_cm"), 0, 999),
        every("Arms clear of the head (cm)", lambda x: X(x, "arm_head_cm"), 0.5, 999),
        every("Hands closed on the rope (cm gap, palm and fingers)", lambda x: X(x, "hand_rope_cm"), -0.8, 1.0),
        every("Rope and cable clear of the head and body (cm)", lambda x: X(x, "rope_body_cm"), 0.5, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    # Written 19 December 2026 from ACE, Human Kinetics and BarBend: standing facing a high pulley, upper arms at the
    # sides, elbows by the ribs; the elbows straighten from the forearms near level to the arms straight down, short
    # of forcing the lockout; trunk upright to a slight lean, wrists straight, palms facing on the rope.
    R["rope-tricep-pushdown"] = [
        every("Upright to a slight lean: trunk", lambda x: A(x, "trunk"), 0, 12),
        every("Upper arms at the sides (° forward of vertical)", sides(lambda x, s: math.degrees(math.atan2(
            J(x, f"shoulder_{s}")[1] - J(x, f"elbow_{s}")[1], J(x, f"shoulder_{s}")[2] - J(x, f"elbow_{s}")[2]))), 0, 20),
        every("Elbows by the ribs, not flared (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -12, 4),
        moved("Elbows stay put (cm)", ["elbow_l", "elbow_r"], 4.0),
        key("Forearms near level at the top: elbow bend", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 80, 110),
        key("Arms straight down at the bottom, not forced: elbow bend", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        every("Hands closed on the rope (cm gap, palm and fingers)", lambda x: X(x, "hand_rope_cm"), -0.8, 1.0),
        every("Rope and cable clear of the head and body (cm)", lambda x: X(x, "rope_body_cm"), 0.5, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    R["dead-bug"] = [
        key("Table-top: knees at right angles", "table-top", sides(knee), 80, 100),
        key("Table-top: knees over the hips (cm)", "table-top", sides(over_hip), -6, 6),
        key("Table-top: hands over the shoulders (cm)", "table-top", sides(over_shoulder), -6, 6),
        *bug,
        every("Arms straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        every("Hands and forearms never touch the floor (cm)", lambda x: min(X(x, "arm_floor_l_cm"), X(x, "arm_floor_r_cm")), 2, 999),
        every("Feet never touch the floor (cm)", lambda x: min(X(x, "leg_floor_l_cm"), X(x, "leg_floor_r_cm")), 2, 999),
        every("Lower back and hips stay on the floor (cm gap)", lambda x: X(x, "hips_floor_cm"), -0.8, 1.5),
        every("Upper back stays on the floor (cm gap)", lambda x: X(x, "back_floor_cm"), -0.8, 1.5),
        every("Head stays on the floor (cm gap, hair included)", lambda x: X(x, "head_floor_cm"), -1.0, 1.0),
        moved("Trunk and head do not move (cm): pelvis, hips, neck, head", ["pelvis", "hip_l", "hip_r", "neck", "head"], 0.5),
        slower_down,
    ]
    # Written 18 December 2026 from Sweat, Catalyst Athletics and Runna: from the top of a glute bridge, the heels
    # walk out one at a time while the hips stay as high as possible, until the legs are nearly straight, then walk
    # back; shoulders and head stay on the floor, arms by the sides, slow and controlled.
    # Written 18 December 2026 from StrengthLog, BarBend and Sweat: the back foot steps behind and across the front leg,
    # single file or slightly further; both knees bend until the back knee is just off the floor, the trunk upright,
    # the front knee in line with the toes; push back up and step the feet together. BarBend's goblet hold.
    # Written 18 December 2026 from Coach, Experience Life and BarBend: dumbbells at the shoulders, palms facing; squat
    # until the hips are level with or below the knees, heels down, chest up; drive up and press overhead in one
    # movement to straight arms over the shoulders; lower to the shoulders and flow into the next squat.
    def press_in_drive(fr, meta):
        rule = "One movement: the press starts before the legs are straight (knee when the dumbbells start up)"
        first = next((x for x in fr if X(x, "press") > 0.05), None)
        k = min(A(first, "knee_l"), A(first, "knee_r")) if first else 0.0
        return rule, 8 <= k <= 60, ck.fmt(k), "8 to 60"
    # Written 18 December 2026 from StrengthLog and BarBend: back foot on a bench about knee height, top of the foot
    # down; front foot one long step ahead, about hip width; lower until the back knee is just off the floor, body
    # upright or a little forward, front knee in line with the toes; push up through the front leg.
    # Written 18 December 2026 from StrengthLog and BarBend: chest and stomach on a 45 degree bench, toes on the floor,
    # head neutral, palms facing, arms hanging straight; elbows up and back, upper arms tucked, to the lower ribs;
    # pause, lower slowly; the chest stays on the pad.
    # Written 18 December 2026 from PureGym and WebMD: pulleys at shoulder height, staggered stance, a very slight
    # forward hinge, a soft unchanging elbow bend; the arms sweep in an arc until the handles meet in front of the
    # chest, then open slowly only as far as the hands in line with the chest.
    # Written 18 December 2026 from StrengthLog and BarBend: lying on a flat bench, feet planted, hips down, one
    # dumbbell held at one end in both hands over the chest, a slight bend in the elbows kept throughout; lowered behind
    # the head to a stretch, then pulled back over the chest. "Close to in line with the trunk" is my reading of
    # "as far as you comfortably can": neither source gives an angle.
    def arm_back(x, s):
        """Upper arm from straight up, seen from the side (°, + towards the head)."""
        u = sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}"))
        return math.degrees(math.atan2(u[1], u[2]))

    # Written 18 December 2026 from Sweat, Coach and BarBend: a dumbbell in each hand by the sides, a big step straight
    # back with hip to shoulder width between the feet, both knees to about a right angle (Coach: the front knee a
    # little past it), the back knee just off the floor, the front knee over the ankle, the trunk upright with at most
    # a slight lean, then push through the front foot and step back up.
    R["reverse-lunge"] = [
        peak("Front knee bent to about a right angle at the bottom", lambda x: A(x, "knee_l"), 80, 115),
        peak("Back knee bent to about a right angle at the bottom", lambda x: A(x, "knee_r"), 75, 120),
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 12),
        key("Back knee in line with or behind the front heel at the bottom (cm behind the front ankle)", "bottom",
            lambda x: (J(x, "knee_r")[1] - J(x, "ankle_l")[1]) * 100, -2, 999),
        key("Back foot in its own lane (cm between the ankles, side to side)", "bottom",
            lambda x: abs(J(x, "ankle_l")[0] - J(x, "ankle_r")[0]) * 100, 12, 40),
        key("Front knee over the ankle at the bottom (cm, + ahead of the ankle)", "bottom",
            lambda x: (J(x, "ankle_l")[1] - J(x, "knee_l")[1]) * 100, -5, 12),
        every("Trunk upright, at most a slight lean", lambda x: A(x, "trunk"), -2, 15),
        key("Front knee over the foot at the bottom (° from the foot line, seen from above)", "bottom",
            lambda x: A(x, "knee_track_l"), 0, 15),
        moved("Front foot stays planted: ankle, ball and heel drift (cm)", ["ankle_l", "ball_l", "heel_l"], 0.3),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbells clear the floor (cm)", lambda x: X(x, "db_floor_cm"), 1.0, 999),
        key("Standing tall between reps: knee", "stand", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        key("Feet together again between reps (cm between the ankles, front to back)", "stand",
            lambda x: abs(J(x, "ankle_l")[1] - J(x, "ankle_r")[1]) * 100, 0, 2),
        slower_down,
    ]
    # The bodyweight reverse lunge: the dumbbell reverse lunge's rules, the arms free instead of holding dumbbells.
    R["bw-reverse-lunge"] = [
        peak("Front knee bent to about a right angle at the bottom", lambda x: A(x, "knee_l"), 80, 115),
        peak("Back knee bent to about a right angle at the bottom", lambda x: A(x, "knee_r"), 75, 120),
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 12),
        key("Back knee in line with or behind the front heel at the bottom (cm behind the front ankle)", "bottom",
            lambda x: (J(x, "knee_r")[1] - J(x, "ankle_l")[1]) * 100, -2, 999),
        key("Back foot in its own lane (cm between the ankles, side to side)", "bottom",
            lambda x: abs(J(x, "ankle_l")[0] - J(x, "ankle_r")[0]) * 100, 12, 40),
        key("Front knee over the ankle at the bottom (cm, + ahead of the ankle)", "bottom",
            lambda x: (J(x, "ankle_l")[1] - J(x, "knee_l")[1]) * 100, -5, 12),
        every("Trunk upright, at most a slight lean", lambda x: A(x, "trunk"), -2, 15),
        key("Front knee over the foot at the bottom (° from the foot line, seen from above)", "bottom",
            lambda x: A(x, "knee_track_l"), 0, 15),
        moved("Front foot stays planted: ankle, ball and heel drift (cm)", ["ankle_l", "ball_l", "heel_l"], 0.3),
        every("Hands and forearms clear of the legs and trunk (cm)", lambda x: X(x, "hands_body_cm"), 0.5, 999),
        key("Standing tall between reps: knee", "stand", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        key("Feet together again between reps (cm between the ankles, front to back)", "stand",
            lambda x: abs(J(x, "ankle_l")[1] - J(x, "ankle_r")[1]) * 100, 0, 2),
        slower_down,
    ]
    R["db-pullover"] = [
        every("Elbows slightly bent", sides(lambda x, s: A(x, f"elbow_{s}")), 8, 30),
        spread("Elbow bend stays the same", sides(lambda x, s: A(x, f"elbow_{s}")), 8),
        key("Dumbbell over the chest at the top (° upper arm from straight up, + towards the head)", "top",
            sides(arm_back), -20, 8),
        key("Lowered behind the head to the stretch (° upper arm from straight up)", "stretch", sides(arm_back), 70, 100),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips stay on the bench (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Hands on the top end of the dumbbell (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbell clears the head and trunk (cm)", lambda x: X(x, "db_body_cm"), 1.0, 999),
        every("Dumbbell clears the bench (cm)", lambda x: X(x, "db_pad_cm"), 1.0, 999),
        slower_down,
    ]
    R["cable-chest-fly"] = [
        every("Elbows softly bent", sides(lambda x, s: A(x, f"elbow_{s}")), 8, 35),
        spread("Elbow bend stays the same", sides(lambda x, s: A(x, f"elbow_{s}")), 8),
        key("Handles meet in front of the chest (cm apart)", "together", lambda x: X(x, "handles_apart_cm"), 0, 12),
        key("Handles in front of the chest, not above the shoulders or below the ribs (cm below the shoulder joints)",
            "together", sides(lambda x, s: (J(x, f"shoulder_{s}")[2] - J(x, f"wrist_{s}")[2]) * 100), -3, 25),
        key("Opened only as far as the hands in line with the chest (cm, + behind the shoulder joints)", "open",
            sides(lambda x, s: (J(x, f"wrist_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), -10, 3),
        every("Trunk upright or hinged very slightly forward", lambda x: A(x, "trunk"), -2, 12),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        key("Staggered stance (cm, front ankle ahead of the back one)", "open",
            lambda x: (J(x, "ankle_r")[1] - J(x, "ankle_l")[1]) * 100, 25, 80),
        moved("Feet stay put: ankle and ball drift (cm)", ["ankle_l", "ankle_r", "ball_l", "ball_r"], 0.3),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        slower_down,
    ]
    R["chest-supported-row"] = [
        every("Chest stays on the pad (cm gap)", lambda x: X(x, "chest_pad_cm"), -0.8, 1.5),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Trunk along the 45° bench (° from upright)", lambda x: A(x, "trunk"), 35, 55),
        key("Arms straight at the bottom: elbow", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Elbows past the back at the top (cm above the back's line)", "top", lambda x: X(x, "elbow_above_back_cm"), 0, 999),
        peak("Elbows bent at the top", sides(lambda x, s: A(x, f"elbow_{s}")), 75, 120),
        key("Forearms hang straight down at the top (° from vertical)", "top", forearm_vertical, 0, 20),
        key("Arms hang down at the bottom (° from vertical, shoulder to wrist)", "bottom",
            sides(lambda x, s: from_vertical(sub(J(x, f"shoulder_{s}"), J(x, f"wrist_{s}")))), 0, 25),
        every("Upper arms tucked: elbows close to the body (cm outside the shoulder joint)",
              sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -4, 10),
        moved("Feet stay put on the toes: ankle and ball drift (cm)", ["ankle_l", "ankle_r", "ball_l", "ball_r"], 0.3),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), 0, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        slower_down,
    ]
    R["split-squat"] = [
        # 1 to 18 (was 1 to 12), a warning only (spec "frame_warnings"): "allow rear knee clearance up to ~18 cm or
        # higher ... not mandatory near floor" (coach review, 21 December 2026, page 20).
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 18),
        peak("Front knee well bent at the bottom", lambda x: A(x, "knee_l"), 100, 135),
        key("Front leg nearly straight at the top: knee", "top", lambda x: A(x, "knee_l"), 0, 15),
        every("Body upright, a slight forward lean at most", lambda x: A(x, "trunk"), -2, 20),
        key("Front knee in line with the toes at the bottom (° from the foot line, seen from above)", "bottom",
            lambda x: A(x, "knee_track_l"), 0, 12),
        moved("Front foot flat and planted: ankle, ball and heel drift (cm)", ["ankle_l", "ball_l", "heel_l"], 0.3),
        moved("Back foot stays on the bench: ankle and ball drift (cm)", ["ankle_r", "ball_r"], 0.3),
        every("Top of the back foot rests on the bench (cm gap)", lambda x: X(x, "rear_foot_bench_cm"), -0.6, 1.0),
        key("Back foot one long step behind the front (cm, ankle to ankle)", "top",
            lambda x: (J(x, "ankle_r")[1] - J(x, "ankle_l")[1]) * 100, 45, 80),
        every("Feet about hip width (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.4, 0.9),
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), 0, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbells clear the floor (cm)", lambda x: X(x, "db_floor_cm"), 1.0, 999),
        slower_down,
    ]
    R["thruster-db"] = [
        key("Hips level with or below the knees at the bottom (° the thighs sit above level)", "bottom", thigh_level, -15, 2),
        peak("Knee flexion at the bottom", sides(lambda x, s: A(x, f"knee_{s}")), 115, 140),
        every("Chest up: trunk lean never past 45°", lambda x: A(x, "trunk"), -5, 45),
        every("Weight over the feet: shoulders in front of the midfoot (cm)", lambda x: X(x, "balance_cm"), -6, 10),
        *feet,
        every("Knees track over the toes while they are bent 30° or more (° from the foot line, seen from above)",
              sides(lambda x, s: A(x, f"knee_track_{s}") if A(x, f"knee_{s}") >= 30 else 0.0), 0, 12),
        every("Feet hip to shoulder width apart (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.7, 1.3),
        key("Dumbbells at the shoulders in the rack (cm, wrist above the shoulder joint)", "rack",
            sides(lambda x, s: (J(x, f"wrist_{s}")[2] - J(x, f"shoulder_{s}")[2]) * 100), -5, 15),
        key("Arms straight overhead at the top: elbow", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 10),
        key("Dumbbells over the shoulders at the top (cm, wrist in front of the shoulder joint)", "top",
            sides(lambda x, s: (J(x, f"shoulder_{s}")[1] - J(x, f"wrist_{s}")[1]) * 100), -6, 6),
        key("Hips and knees fully extended at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        press_in_drive,
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), 0, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbells clear each other (cm)", lambda x: X(x, "db_db_cm"), 0.5, 999),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
    ]
    R["curtsy-lunge"] = [
        peak("Front knee well bent at the bottom", lambda x: A(x, "knee_l"), 100, 130),
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 12),
        key("Back foot behind the front foot at the bottom (cm, ball to front ankle)", "bottom",
            lambda x: (J(x, "ball_r")[1] - J(x, "ankle_l")[1]) * 100, 40, 999),
        key("Back foot crosses behind: single file or slightly past (cm past the front ankle)", "bottom",
            lambda x: (J(x, "ball_r")[0] - J(x, "ankle_l")[0]) * 100, -3, 15),
        every("Trunk upright", lambda x: A(x, "trunk"), -2, 15),
        key("Front knee over the foot at the bottom (° from the foot line, seen from above)", "bottom",
            lambda x: A(x, "knee_track_l"), 0, 15),
        moved("Front foot stays planted: ankle, ball and heel drift (cm)", ["ankle_l", "ball_l", "heel_l"], 0.3),
        every("Hands closed on the dumbbell (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbell clears the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        key("Standing tall between reps: knee", "stand", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        key("Feet together again between reps (cm between the ankles, front to back)", "stand",
            lambda x: abs(J(x, "ankle_l")[1] - J(x, "ankle_r")[1]) * 100, 0, 2),
        slower_down,
    ]
    # Written 18 December 2026 from NISMAT and Stylist: lying on the back, knees bent, the feet on sliders; hips
    # pressed up into a bridge first, then both legs slide away until almost straight and curl back in without the
    # hips dropping.
    # Written 18 December 2026 from StrengthLog and BarBend: cable at chest height, side-on, feet hip width, knees
    # soft, handle at the chest in both hands; press straight out to straight arms without drifting towards the
    # machine, hold briefly, return under control; no turning of the torso or hips.
    R["pallof-press"] = [
        key("Arms straight at the press (elbow)", "hold", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        every("Pressed straight out, not towards the machine (cm, handle off the middle)",
              lambda x: abs(X(x, "handle_x_cm")), 0, 2),
        every("Knees slightly bent", sides(lambda x, s: A(x, f"knee_{s}")), 4, 25),
        every("Feet about hip width (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.4, 0.9),
        moved("Torso and hips do not turn: shoulders and hips stay put (cm)", ["hip_l", "hip_r", "shoulder_l", "shoulder_r"], 1.0),
        every("Hands closed on the handle (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        every("Hands clear the chest (cm)", lambda x: X(x, "hands_body_cm"), 0.5, 999),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog and BarBend: incline bench 45 to 65 degrees, back against it, arms
    # hanging straight down behind the body, elbows pinned back; curl as high as possible without the elbows
    # drifting forward; lower with control.
    R["incline-db-curl"] = [
        key("Arms hanging straight at the bottom (elbow)", "bottom", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Curled high at the top (elbow)", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 110, 145),
        # Back of straight down is allowed (BarBend: the arms stay behind the torso); forward drift is the fault.
        every("Upper arms stay down and back, never drifting forward (° forward of straight down)",
              lambda x: X(x, "upper_arm_fwd_deg"), -8, 5),
        moved("Back stays against the bench: hips and shoulders (cm)", ["hip_l", "hip_r", "shoulder_l", "shoulder_r"], 1.0),
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        every("Dumbbells clear the floor (cm)", lambda x: X(x, "db_floor_cm"), 1.0, 999),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog and PureGym: flat bench, feet flat, shoulder blades back, palms facing,
    # a slight fixed elbow bend; open in an arc until the arms are almost level, no lower than the chest; back together
    # over the chest short of touching; lower slowly.
    R["db-chest-fly"] = [
        every("Slight elbow bend that does not change (°)", sides(lambda x, s: A(x, f"elbow_{s}")), 5, 35),
        key("Down until the upper arms are about level, not below (cm, elbow below the shoulder joint)", "bottom",
            lambda x: X(x, "elbow_below_shoulder_cm"), -4, 2),
        key("Back together over the chest, not touching (cm apart)", "top", lambda x: X(x, "db_apart_cm"), 0.5, 8),
        moved("Body still on the bench: hips and shoulders (cm)", ["hip_l", "hip_r"], 0.5),
        every("Hands closed on the dumbbells (cm gap)", lambda x: X(x, "hand_db_cm"), 0, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog, NASM and REP Fitness: knees in line with the pivot, back against the
    # pad, the lower pad just above the ankles, the thigh pad on the thighs; from almost straight to about a right
    # angle, hips still, slow return.
    R["leg-curl"] = [
        key("Legs almost straight at the start, not fully (knee)", "straight", sides(lambda x, s: A(x, f"knee_{s}")), 5, 25),
        key("Curled to about a right angle (knee)", "curled", sides(lambda x, s: A(x, f"knee_{s}")), 85, 110),
        every("Knees in line with the machine's pivot (cm)", lambda x: X(x, "knee_pivot_cm"), 0, 3),
        every("Back against the pad (cm gap)", lambda x: X(x, "back_pad_cm"), -1.0, 1.0),
        every("Thigh pad pressed on the thighs (cm gap)", lambda x: X(x, "thigh_pad_cm"), -1.0, 1.0),
        moved("Hips stay put (cm)", ["hip_l", "hip_r"], 0.5),
        every("Pad on the backs of the legs above the ankles (cm gap)", lambda x: X(x, "roller_leg_cm"), -0.6, 1.0),
        every("Feet clear of the floor (cm)", lambda x: X(x, "feet_floor_cm"), 1.0, 999),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog and BarBend: knees in line with the pivot, back against the pad, the pad
    # on the lower shins, knees at a right angle to start; straighten without locking, lower slowly, no arch.
    R["leg-extension"] = [
        key("Knees at a right angle at the bottom", "bottom", sides(lambda x, s: A(x, f"knee_{s}")), 80, 100),
        key("Knees straight at the top, not locked hard (knee)", "top", sides(lambda x, s: A(x, f"knee_{s}")), 0, 12),
        every("Knees in line with the machine's pivot (cm)", lambda x: X(x, "knee_pivot_cm"), 0, 3),
        every("Back against the pad (cm gap)", lambda x: X(x, "back_pad_cm"), -1.0, 1.0),
        moved("Hips stay down on the seat (cm)", ["hip_l", "hip_r"], 0.5),
        every("Pad on the fronts of the shins (cm gap)", lambda x: X(x, "roller_leg_cm"), -0.6, 1.0),
        every("Feet clear of the floor (cm)", lambda x: X(x, "feet_floor_cm"), 1.0, 999),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog, PureGym, BarBend and Legion: seated, back (and head) against the pad,
    # handles at chest height, palms facing, a slight fixed elbow bend; handles meet in front of the chest; open only
    # until the upper arms are just behind the body; slow return.
    R["pec-deck-fly"] = [
        every("Slight elbow bend that does not change (°)", sides(lambda x, s: A(x, f"elbow_{s}")), 5, 35),
        key("Handles meet in front of the chest (cm apart)", "squeeze", lambda x: X(x, "handles_apart_cm"), 0, 12),
        key("Open: upper arms just behind the body, no further (cm, elbow behind the shoulder joint)", "open",
            lambda x: X(x, "elbow_behind_cm"), 0, 8),
        every("Handles at chest height (cm below the shoulder joints)", lambda x: X(x, "hand_below_shoulder_cm"), 0, 20),
        every("Back against the pad (cm gap)", lambda x: X(x, "back_pad_cm"), -1.0, 1.0),
        every("Head against the pad (cm gap)", lambda x: X(x, "head_pad_cm"), -1.0, 1.0),
        moved("Seated still: hips and shoulders stay put (cm)", ["hip_l", "hip_r"], 0.5),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    # Written 18 December 2026 from Peloton and Sweat: top of the back foot on a chair seat at knee height or lower,
    # the front foot out far enough to keep its heel down, back knee to just off the floor, front thigh about level,
    # chest up with a small lean, front knee over the toes, slow lowering.
    R["chair-split-squat"] = [
        key("Back knee just off the floor at the bottom (cm)", "bottom", lambda x: X(x, "rear_knee_cm"), 1, 12),
        peak("Front knee well bent at the bottom", lambda x: A(x, "knee_l"), 100, 135),
        key("Front leg nearly straight at the top: knee", "top", lambda x: A(x, "knee_l"), 0, 15),
        every("Chest up, a small forward lean at most", lambda x: A(x, "trunk"), -2, 20),
        key("Front knee in line with the toes at the bottom (° from the foot line, seen from above)", "bottom",
            lambda x: A(x, "knee_track_l"), 0, 12),
        moved("Front foot flat and planted: ankle, ball and heel drift (cm)", ["ankle_l", "ball_l", "heel_l"], 0.3),
        moved("Back foot stays on the chair: ankle and ball drift (cm)", ["ankle_r", "ball_r"], 0.3),
        every("Top of the back foot rests on the seat (cm gap)", lambda x: X(x, "rear_foot_bench_cm"), -0.6, 1.0),
        key("Seat at knee height or lower (seat top / standing knee height)", "top",
            lambda x: X(x, "bench_top") / X(x, "knee_stand"), 0.6, 1.05),
        every("Feet about hip width (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.4, 0.9),
        every("Hands hang clear of the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog and BarBend: face down, knees in line with the machine's pivot, the
    # roller on the backs of the shins above the Achilles with the legs straight against it, hands on the handles;
    # curl until the shins are at least at a right angle to the thighs, hips pressed into the pad, lower slowly.
    R["lying-leg-curl"] = [
        key("Legs straight at the bottom (knee)", "bottom", sides(lambda x, s: A(x, f"knee_{s}")), 0, 12),
        key("Curled past a right angle at the top (knee)", "top", sides(lambda x, s: A(x, f"knee_{s}")), 90, 130),
        every("Knees in line with the machine's pivot (cm)", lambda x: X(x, "knee_pivot_cm"), 0, 3),
        every("Hips pressed into the pad (cm)", lambda x: X(x, "hips_pad_cm"), -1.5, 1.0),
        every("Chest on the pad (cm)", lambda x: X(x, "chest_pad_cm"), -1.5, 1.0),
        moved("Hips stay put (cm)", ["hip_l", "hip_r"], 1.0),
        every("Roller on the backs of the shins (cm gap)", lambda x: X(x, "roller_leg_cm"), -0.6, 1.0),
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    R["sliding-leg-curl"] = [
        key("In: shoulders, hips and knees in one line (hip angle)", "in", sides(lambda x, s: A(x, f"hip_{s}")), -5, 8),
        every("Hips no higher than that line, no arching: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -8, 999),
        every("Hips stay up off the floor (cm)", lambda x: X(x, "hips_floor_cm"), 4, 999),
        key("Out: legs almost straight (knee)", "out", sides(lambda x, s: A(x, f"knee_{s}")), 5, 20),
        key("In: knees well bent (knee)", "in", sides(lambda x, s: A(x, f"knee_{s}")), 60, 120),
        every("Both heels slide together (cm apart, front to back)",
              lambda x: abs(J(x, "ankle_l")[1] - J(x, "ankle_r")[1]) * 100, 0, 2),
        every("Heels on the sliders (cm, lowest point of the foot over the slider to its top)",
              lambda x: X(x, "heel_slider_cm"), -0.6, 1.0),
        every("Heels on the sliders, not off their edges (cm in from the edge)", lambda x: X(x, "heel_in_slider_cm"), 1.0, 99),
        every("Upper back stays on the floor (cm gap)", lambda x: X(x, "back_floor_cm"), -0.8, 1.5),
        every("Head stays on the floor (cm gap, hair included)", lambda x: X(x, "head_floor_cm"), -1.0, 1.0),
        every("Feet never pass into the floor (cm)", lambda x: X(x, "feet_floor_cm"), -0.6, 999),
        moved("Hands stay put on the floor: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        slower_down,
    ]
    R["hamstring-walkout"] = [
        key("In: shoulders, hips and knees in one line (hip angle)", "in", sides(lambda x, s: A(x, f"hip_{s}")), -5, 8),
        every("Hips no higher than that line, no arching: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -8, 999),
        every("Hips stay up off the floor (cm)", lambda x: X(x, "hips_floor_cm"), 4, 999),
        key("Out: legs nearly straight (knee)", "out", sides(lambda x, s: A(x, f"knee_{s}")), 8, 25),
        key("In: knees well bent (knee)", "in", sides(lambda x, s: A(x, f"knee_{s}")), 60, 120),
        every("Upper back stays on the floor (cm gap)", lambda x: X(x, "back_floor_cm"), -0.8, 1.5),
        every("Head stays on the floor (cm gap, hair included)", lambda x: X(x, "head_floor_cm"), -1.0, 1.0),
        every("One heel at a time: at least one heel on the floor (cm)", lambda x: X(x, "heel_low_cm"), -0.6, 1.0),
        every("Feet never pass into the floor (cm)", lambda x: X(x, "feet_floor_cm"), -0.6, 999),
        moved("Hands stay put on the floor: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        slower_down,
    ]
    R["glute-bridge"] = [
        key("Shoulders, hips and knees in one line at the top: hip angle", "top", sides(lambda x, s: A(x, f"hip_{s}")), -5, 8),
        every("Hips no higher than that line, no arching: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -8, 999),
        key("Hips lifted at the top (cm off the floor)", "top", lambda x: X(x, "hips_floor_cm"), 10, 999),
        key("Hips back on the floor at the bottom (cm gap)", "bottom", lambda x: X(x, "hips_floor_cm"), -0.8, 1.5),
        every("Upper back stays on the floor (cm gap)", lambda x: X(x, "back_floor_cm"), -0.8, 1.5),
        every("Head stays on the floor (cm gap, hair included)", lambda x: X(x, "head_floor_cm"), -1.0, 1.0),
        key("Shins upright at the top (° from vertical)", "top",
            sides(lambda x, s: from_vertical(sub(J(x, f"knee_{s}"), J(x, f"ankle_{s}")))), 0, 15),  # was 0 to 10: "allowing about ±15°" (coach review, 21 December 2026, page 10)
        # No knee angle rule. The first draft copied the hip thrust's "knees near a right angle at the top", which cannot
        # hold with the shoulders on the floor: the line from shoulders to knees slopes about 30 degrees, so upright shins
        # put the knees about 30 degrees past a right angle. No source gives a knee angle for this exercise.
        every("Feet hip width apart (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.4, 0.8),
        *feet,
        every("Knees stay over the feet (cm outside the ankle)", sides(lambda x, s: A(x, f"knee_out_{s}")), -4, 6),
        moved("Hands stay put on the floor: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        every("Palms flat on the floor (cm, lowest point of the hands)", lambda x: X(x, "low_hand_cm"), -0.6, 0.5),
        slower_down,
    ]
    leg_dir = lambda x, a, b: sub(J(x, b), J(x, a))
    R["single-leg-bridge"] = [
        key("Shoulders, hips and knees in one line at the top: hip angle", "top", sides(lambda x, s: A(x, f"hip_{s}")), -5, 8),
        every("Hips no higher than that line, no arching: hip angle", sides(lambda x, s: A(x, f"hip_{s}")), -8, 999),
        key("Hips lifted at the top (cm off the floor)", "top", lambda x: X(x, "hips_floor_cm"), 10, 999),
        key("Hips back on the floor at the bottom (cm gap)", "bottom", lambda x: X(x, "hips_floor_cm"), -0.8, 1.5),
        every("Hips stay level: left and right hip joints (cm apart in height)",
              lambda x: abs(J(x, "hip_l")[2] - J(x, "hip_r")[2]) * 100, 0, 1.0),
        every("Upper back stays on the floor (cm gap)", lambda x: X(x, "back_floor_cm"), -0.8, 1.5),
        every("Head stays on the floor (cm gap, hair included)", lambda x: X(x, "head_floor_cm"), -1.0, 1.0),
        key("Working shin upright at the top (° from vertical)", "top",
            lambda x: from_vertical(sub(J(x, "knee_r"), J(x, "ankle_r"))), 0, 15),  # was 0 to 10 (coach review, 21 December 2026, page 19)
        every("Working foot towards the middle (ankle from the midline / shoulder joint width)",
              lambda x: abs(J(x, "ankle_r")[0]) / META["shoulder_x"], 0.0, 0.4),
        moved("Working foot planted: ankle and ball drift (cm)", ["ankle_r", "ball_r"], 0.2),
        every("Free leg straight: knee", lambda x: A(x, "knee_l"), 0, 10),
        every("Free thigh alongside the working thigh (° apart, seen from the side)",
              lambda x: ang([0.0] + leg_dir(x, "hip_l", "knee_l")[1:], [0.0] + leg_dir(x, "hip_r", "knee_r")[1:]), 0, 8),
        every("Free foot off the floor (cm, ankle joint)", lambda x: J(x, "ankle_l")[2] * 100, 10, 999),
        moved("Hands stay put on the floor: wrist and knuckle drift (cm)", ["wrist_l", "wrist_r", "hand_l", "hand_r"], 0.3),
        every("Palms flat on the floor (cm, lowest point of the hands)", lambda x: X(x, "low_hand_cm"), -0.6, 0.5),
        slower_down,
    ]
    # Weighted pull-up, 22 December 2026 (the missing redraw): the chin-up's rules with an overhand, wider grip (NASM,
    # Garavaglia) and the load (BarBend): a plate on a belt that hangs still.
    R["weighted-pull-up"] = [
        key("Full hang at the bottom: elbow", "hang", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Chin clears the bar at the top (cm above the top of the bar)", "top",
            lambda x: (x["chin"][2] - x["bar"][2] - META["bar_r"]) * 100, 0.5, 12),
        spread("Elbow range of motion (3D, Youdas 2010: 93 ± 15 to a lower top)", sides(lambda x, s: A(x, f"elbow_{s}")), 160, 90),
        every("Overhand grip: palms face away (° from facing straight ahead)", lambda x: X(x, "palm_back_deg"), 0, 25),
        every("Grip a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.1, 1.6),
        spread("No kipping: hip angle change", sides(lambda x, s: A(x, f"hip_{s}")), 10),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        every("Head and body stay clear of the bar (cm)", lambda x: x["bar_body_cm"], 0.5, 999),
        every("Feet off the floor (cm)", lambda x: x["floor_cm"], 5, 999),
        planted("Hands stay put on the bar: knuckle drift (cm)", "knuckle", 1.5),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        every("The plate hangs below the hips on the middle line (cm to the side)",
              lambda x: abs(x["contact"]["load_plate_xyz"][0]) * 100, 0, 1),
        every("The plate hangs below the hip joints (cm)",
              lambda x: (mid(x, "hip")[2] - x["contact"]["load_plate_xyz"][2]) * 100, 15, 45),
        slower_down,
    ]
    # Band exercises, 22 December 2026 (Yusuf: optional resistance band, nothing anchored to a door).
    R["band-row"] = [
        key("Arms long at the stretch (elbow)", "stretch", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 20),
        key("Elbows bent at the squeeze", "squeeze", sides(lambda x, s: A(x, f"elbow_{s}")), 70, 130),
        key("Elbows drawn back behind the shoulders at the squeeze (cm)", "squeeze", lambda x: X(x, "elbow_back_cm"), 5, 40),
        key("Elbows close to the body at the squeeze (cm outside the shoulder joints)", "squeeze",
            lambda x: X(x, "elbow_out_cm"), -10, 8),
        key("Fists to the lower ribs at the squeeze (cm off the body)", "squeeze", lambda x: X(x, "hands_body_cm"), 0.5, 5),
        every("Sitting tall, never leaning back: trunk", lambda x: A(x, "trunk"), -4, 12),
        spread("No rocking: trunk angle change", lambda x: A(x, "trunk"), 8),
        every("Knees a little bent", sides(lambda x, s: A(x, f"knee_{s}")), 8, 35),
        every("Seated on the floor (cm)", lambda x: X(x, "seat_floor_cm"), -0.6, 1.0),
        every("Heels on the floor (cm)", lambda x: X(x, "heels_floor_cm"), -0.6, 1.0),
        every("Band against the soles (cm gap)", lambda x: X(x, "band_soles_cm"), -0.8, 1.0),
        every("Band clear of the legs and trunk (cm)", lambda x: X(x, "band_body_cm"), -0.3, 999),
        every("Hands closed on the band (cm gap)", lambda x: X(x, "hand_band_cm"), -0.8, 1.0),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        slower_down,
    ]
    R["band-pull-apart"] = [
        every("Elbows almost straight, the bend unchanged", sides(lambda x, s: A(x, f"elbow_{s}")), 3, 25),
        spread("Elbow bend stays the same", sides(lambda x, s: A(x, f"elbow_{s}")), 8),
        key("Fists about shoulder width apart to start (cm)", "front", lambda x: X(x, "fists_apart_cm"), 25, 50),
        key("Band to the chest at the end (cm off it)", "squeeze", lambda x: X(x, "band_chest_cm"), 0, 4),
        key("Arms out to the sides at the end (cm between the fists)", "squeeze", lambda x: X(x, "fists_apart_cm"), 100, 220),
        every("Fists at shoulder height, no shrug (cm below the shoulder joints)", lambda x: X(x, "fists_below_shoulder_cm"), 0, 18),
        every("Standing tall: trunk", lambda x: A(x, "trunk"), -4, 4),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Hands closed on the band (cm gap)", lambda x: X(x, "hand_band_cm"), -0.8, 1.0),
        *feet,
        slower_down,
    ]
    # Weighted pull-up, 22 December 2026 (the missing redraw): the chin-up's rules with an overhand, wider grip (NASM,
    # Garavaglia) and the load (BarBend): a plate on a belt that hangs still.
    R["weighted-pull-up"] = [
        key("Full hang at the bottom: elbow", "hang", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Chin clears the bar at the top (cm above the top of the bar)", "top",
            lambda x: (x["chin"][2] - x["bar"][2] - META["bar_r"]) * 100, 0.5, 12),
        spread("Elbow range of motion (3D, Youdas 2010: 93 ± 15 to a lower top)", sides(lambda x, s: A(x, f"elbow_{s}")), 160, 90),
        every("Overhand grip: palms face away (° from facing straight ahead)", lambda x: X(x, "palm_back_deg"), 0, 25),
        every("Grip a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.1, 1.6),
        spread("No kipping: hip angle change", sides(lambda x, s: A(x, f"hip_{s}")), 10),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        every("Head and body stay clear of the bar (cm)", lambda x: x["bar_body_cm"], 0.5, 999),
        every("Feet off the floor (cm)", lambda x: x["floor_cm"], 5, 999),
        planted("Hands stay put on the bar: knuckle drift (cm)", "knuckle", 1.5),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        every("The plate hangs below the hips on the middle line (cm to the side)",
              lambda x: abs(x["contact"]["load_plate_xyz"][0]) * 100, 0, 1),
        every("The plate hangs below the hip joints (cm)",
              lambda x: (mid(x, "hip")[2] - x["contact"]["load_plate_xyz"][2]) * 100, 15, 45),
        slower_down,
    ]
    # Band exercises, 22 December 2026 (Yusuf: optional resistance band, nothing anchored to a door).
    R["band-row"] = [
        key("Arms long at the stretch (elbow)", "stretch", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 20),
        key("Elbows bent at the squeeze", "squeeze", sides(lambda x, s: A(x, f"elbow_{s}")), 70, 130),
        key("Elbows drawn back behind the shoulders at the squeeze (cm)", "squeeze", lambda x: X(x, "elbow_back_cm"), 5, 40),
        key("Elbows close to the body at the squeeze (cm outside the shoulder joints)", "squeeze",
            lambda x: X(x, "elbow_out_cm"), -10, 8),
        key("Fists to the lower ribs at the squeeze (cm off the body)", "squeeze", lambda x: X(x, "hands_body_cm"), 0.5, 5),
        every("Sitting tall, never leaning back: trunk", lambda x: A(x, "trunk"), -4, 12),
        spread("No rocking: trunk angle change", lambda x: A(x, "trunk"), 8),
        every("Knees a little bent", sides(lambda x, s: A(x, f"knee_{s}")), 8, 35),
        every("Seated on the floor (cm)", lambda x: X(x, "seat_floor_cm"), -0.6, 1.0),
        every("Heels on the floor (cm)", lambda x: X(x, "heels_floor_cm"), -0.6, 1.0),
        every("Band against the soles (cm gap)", lambda x: X(x, "band_soles_cm"), -0.8, 1.0),
        every("Band clear of the legs and trunk (cm)", lambda x: X(x, "band_body_cm"), -0.3, 999),
        every("Hands closed on the band (cm gap)", lambda x: X(x, "hand_band_cm"), -0.8, 1.0),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        slower_down,
    ]
    R["band-pull-apart"] = [
        every("Elbows almost straight, the bend unchanged", sides(lambda x, s: A(x, f"elbow_{s}")), 3, 25),
        spread("Elbow bend stays the same", sides(lambda x, s: A(x, f"elbow_{s}")), 8),
        key("Fists about shoulder width apart to start (cm)", "front", lambda x: X(x, "fists_apart_cm"), 25, 50),
        key("Band to the chest at the end (cm off it)", "squeeze", lambda x: X(x, "band_chest_cm"), 0, 4),
        key("Arms out to the sides at the end (cm between the fists)", "squeeze", lambda x: X(x, "fists_apart_cm"), 100, 220),
        every("Fists at shoulder height, no shrug (cm below the shoulder joints)", lambda x: X(x, "fists_below_shoulder_cm"), 0, 18),
        every("Standing tall: trunk", lambda x: A(x, "trunk"), -4, 4),
        spread("Trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Hands closed on the band (cm gap)", lambda x: X(x, "hand_band_cm"), -0.8, 1.0),
        *feet,
        slower_down,
    ]
    R["chin-up"] = [
        key("Full hang at the bottom: elbow", "hang", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Chin clears the bar at the top (cm above the top of the bar)", "top",
            lambda x: (x["chin"][2] - x["bar"][2] - META["bar_r"]) * 100, 0.5, 12),
        spread("Elbow range of motion (3D, Youdas 2010: 101 ± 15 to a lower top)", sides(lambda x, s: A(x, f"elbow_{s}")), 160, 90),
        every("Underhand grip: palms face the lifter (° from facing straight back)", lambda x: X(x, "palm_back_deg"), 0, 25),
        every("Hands shoulder width apart (grip width / shoulder width)", grip_ratio, 0.85, 1.25),
        key("Elbows in front of the body at the top, not flared (cm outside the shoulder joints)", "top",
            sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -8, 8),
        spread("No kipping: hip angle change", sides(lambda x, s: A(x, f"hip_{s}")), 10),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        every("Head and body stay clear of the bar (cm)", lambda x: x["bar_body_cm"], 0.5, 999),
        every("Feet off the floor (cm)", lambda x: x["floor_cm"], 5, 999),
        planted("Hands stay put on the bar: knuckle drift (cm)", "knuckle", 1.5),
        every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
        slower_down,
    ]
    R["neutral-grip-pull-up"] = [
        key("Full hang at the bottom: elbow", "hang", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Chin clears the handles at the top (cm above the top of the handles)", "top",
            lambda x: (x["chin"][2] - X(x, "handle_z") - META["bar_r"]) * 100, 0.5, 12),
        every("Neutral grip: palms face each other (° from facing straight in)", lambda x: X(x, "palm_in_deg"), 0, 25),
        every("Handles about shoulder width apart (handle width / shoulder width)", lambda x: X(x, "handle_ratio"), 0.85, 1.25),
        key("Elbows close to the body at the top, not flared (cm outside the shoulder joints)", "top",
            sides(lambda x, s: (abs(J(x, f"elbow_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0])) * 100), -8, 8),
        spread("No kipping: hip angle change", sides(lambda x, s: A(x, f"hip_{s}")), 10),
        spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
        every("Head and body stay clear of the beam (cm)", lambda x: X(x, "beam_body_cm"), 0.5, 999),
        every("Head passes between the handles and their arms without touching (cm)", lambda x: X(x, "handle_head_cm"), 0.5, 999),
        every("Feet off the floor (cm)", lambda x: X(x, "feet_floor_cm"), 5, 999),
        planted("Hands stay put on the handles: knuckle drift (cm)", "knuckle", 1.5),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    thigh_up = lambda x, s: math.degrees(math.atan2(J(x, f"hip_{s}")[1] - J(x, f"knee_{s}")[1],
                                                    J(x, f"hip_{s}")[2] - J(x, f"knee_{s}")[2]))

    def hanging(top_rules):
        return [
            every("Arms stay long: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
            spread("Arms do not pull: elbow change", sides(lambda x, s: A(x, f"elbow_{s}")), 4),
            key("Legs hang at the bottom: thigh (° forward of straight down)", "hang", sides(thigh_up), -5, 12),
            *top_rules,
            spread("No swinging: trunk angle change", lambda x: A(x, "trunk"), 15),
            every("Shoulders stay under the bar (cm behind it)", lambda x: X(x, "shoulder_y_cm"), -2, 12),
            every("Balanced under the bar: centre of mass, front to back (cm, a seven-part estimate)",
                  lambda x: X(x, "com_y_cm"), -1, 1),
            every("Overhand grip: palms face forward (° from straight ahead)", lambda x: X(x, "palm_fwd_deg"), 0, 25),
            every("Hands a little wider than the shoulders (grip width / shoulder width)", grip_ratio, 1.1, 1.5),
            every("Head and body stay clear of the bar (cm)", lambda x: x["bar_body_cm"], 0.5, 999),
            every("Feet off the floor (cm)", lambda x: x["floor_cm"], 5, 999),
            planted("Hands stay put on the bar: knuckle drift (cm)", "knuckle", 1.5),
            every("Hands closed on the bar (cm gap, palm and fingers)", lambda x: x["hand_bar_cm"], -0.8, 1.0),
            slower_down,
        ]

    R["hanging-knee-raise"] = hanging([
        key("Knees to hip height or a little above at the top (cm above the hips)", "top",
            sides(lambda x, s: (J(x, f"knee_{s}")[2] - J(x, f"hip_{s}")[2]) * 100), 0, 15),
        key("Knees bent at the top", "top", sides(lambda x, s: A(x, f"knee_{s}")), 80, 120),
        key("Knees nearly straight at the hang", "hang", sides(lambda x, s: A(x, f"knee_{s}")), 0, 15),
    ])
    R["hanging-leg-raise"] = hanging([
        key("Legs level at the top: thigh (° forward of straight down)", "top", sides(thigh_up), 80, 100),
        key("Feet at hip height at the top (cm above the hips)", "top",
            sides(lambda x, s: (J(x, f"ankle_{s}")[2] - J(x, f"hip_{s}")[2]) * 100), -8, 15),
        every("Knees stay straight", sides(lambda x, s: A(x, f"knee_{s}")), 0, 15),
    ])
    arm_out = sides(lambda x, s: math.degrees(math.atan2(abs(J(x, f"wrist_{s}")[0]) - abs(J(x, f"shoulder_{s}")[0]),
                                                          J(x, f"shoulder_{s}")[2] - J(x, f"wrist_{s}")[2])))
    front_view = lambda v: [v[0], 0.0, v[2]]
    wrist_bend_front = sides(lambda x, s: ang(front_view(yaxis(x["world_rot"][f"hand_{s}"])),
                                              front_view(yaxis(x["world_rot"][f"lowerarm_{s}"]))))
    R["lateral-raise"] = [
        every("No swinging: trunk", lambda x: A(x, "trunk"), -3, 3),
        key("Arms level with the shoulders at the top (° the arm is raised out from hanging, 90 is level)", "top", arm_out, 80, 100),
        key("Dumbbells start beside the thighs (cm gap)", "bottom", lambda x: X(x, "db_body_cm"), 0.3, 3),
        every("Elbows straight or a little bent", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 20),
        every("Arms rise out to the sides: wrists in front of the shoulder joints (cm)",
              sides(lambda x, s: (J(x, f"shoulder_{s}")[1] - J(x, f"wrist_{s}")[1]) * 100), -3, 12),
        key("Palms face the body at the bottom: handles level (° of tilt)", "bottom", lambda x: X(x, "handle_tilt_deg"), 0, 6),
        every("Handles point front to back (° off, seen from above)", lambda x: X(x, "handle_yaw_deg"), 0, 15),
        key("Front ends of the dumbbells a little up at the top (° of tilt)", "top", lambda x: X(x, "front_up_deg"), 8, 30),
        every("Wrists neutral, from the front (° of bend between hand and forearm)", wrist_bend_front, 0, 10),
        moved("Shoulders stay down and back: shoulder joints move little (cm)", ["shoulder_l", "shoulder_r"], 3.0),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.3, 999),
        *feet,
        every("Knees soft, not locked or bent: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 8),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 20),
        slower_down,
    ]
    # Written 18 December 2026 from Sweat and BarBend: hinged at the hips, back flat and still, knees a little bent,
    # palms facing each other with the arms hanging, raised out to the sides with a slight elbow bend until the arms
    # are level with the floor, lowered slowly; no shrugging, no swinging.
    R["rear-delt-fly"] = [
        every("Hinged, trunk near parallel to the floor (° from upright)", lambda x: A(x, "trunk"), 60, 90),
        spread("No swinging: trunk does not move", lambda x: A(x, "trunk"), 3),
        every("Knees a little bent", sides(lambda x, s: A(x, f"knee_{s}")), 10, 35),
        key("Arms hang under the shoulders at the bottom (° out from hanging)", "bottom", arm_out, -5, 15),
        key("Arms level with the floor at the top (° out from hanging, 90 is level)", "top", arm_out, 80, 100),
        every("Elbows a little bent", sides(lambda x, s: A(x, f"elbow_{s}")), 3, 20),
        every("Arms rise out to the sides: wrists in line with the shoulders (cm in front)",
              sides(lambda x, s: (J(x, f"shoulder_{s}")[1] - J(x, f"wrist_{s}")[1]) * 100), -6, 10),
        key("Palms face each other at the bottom: handles level (° of tilt)", "bottom", lambda x: X(x, "handle_tilt_deg"), 0, 6),
        every("Handles point front to back (° off, seen from above)", lambda x: X(x, "handle_yaw_deg"), 0, 15),
        every("Wrists neutral, from the front (° of bend between hand and forearm)", wrist_bend_front, 0, 10),
        moved("No shrugging: shoulder joints move little (cm)", ["shoulder_l", "shoulder_r"], 3.0),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 1.0, 999),
        *feet,
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        slower_down,
    ]
    # Written 18 December 2026 from BarBend, GORNATION and Onnit: up on the balls of the feet, the knees forward and
    # down far past the toes, the hips kept straight so the body leans back in one line, a light hold on an upright,
    # lowered slowly, a moment at the bottom.
    R["sissy-squat"] = [
        key("Knees bend deeply at the bottom: knee", "bottom", sides(lambda x, s: A(x, f"knee_{s}")), 90, 130),
        key("Nearly straight at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), 0, 15),
        every("Hips straight, no bend at the waist (° between thigh line and trunk line)", lambda x: X(x, "hip_line_deg"), 0, 15),
        key("Knees well past the toes at the bottom (cm in front of the balls of the feet)", "bottom",
            lambda x: X(x, "knee_past_toes_cm"), 15, 999),
        every("Up on the balls of the feet: heels off the floor (cm)", lambda x: X(x, "heel_up_cm"), 2, 999),
        moved("Balls of the feet stay put (cm)", ["ball_l", "ball_r"], 0.5),
        every("Balanced over the balls of the feet (cm, body's mean point)", lambda x: X(x, "balance_cm"), -4, 4),
        every("One hand on the upright (cm gap)", lambda x: X(x, "hand_upright_cm"), -0.8, 1.0),
        every("Head in line with the trunk (° between them)", neck, 0, 25),
        slower_down,
    ]
    # Hammer curl: the dumbbell curl's rules, and the palms face each other all the way.
    R["hammer-curl"] = R["dumbbell-curl"] + [
        every("Palms face each other (° from facing straight inwards)", lambda x: X(x, "palm_in_deg"), 0, 20),
    ]
    # Dumbbell bench press (ACE's chest press): the bench press's rules where they apply to two dumbbells.
    def flare(x, s):
        """Upper arm from the trunk's line, in space (0: along the side, 90: square to it)."""
        u = sub(J(x, f"elbow_{s}"), J(x, f"shoulder_{s}"))
        return 180.0 - ang(u, trunk_dir(x))

    R["incline-dumbbell-press"] = [
        every("Lying back at the bench’s angle, 45°: trunk (° back from upright)", lambda x: -A(x, "trunk"), 37, 53),
        key("Down until the elbows are level with the shoulders or a little behind them (cm behind, square to the bench)",
            "bottom", lambda x: [X(x, "elbow_behind_l_cm"), X(x, "elbow_behind_r_cm")], 0, 8),
        key("Lockout over the shoulder joints, arms upright (cm, + towards the head)", "top",
            lambda x: (x["bar"][1] - sh_y(x)) * 100, -4, 4),
        key("Elbows at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        every("Dumbbells never over the face (cm towards the head from the shoulder joints)", lambda x: (x["bar"][1] - sh_y(x)) * 100, -99, 3),
        key("Forearms upright at the bottom (° from vertical)", "bottom", forearm_vertical, 0, 20),
        key("Elbows about 45° from the trunk at the bottom (° between upper arm and trunk, in space)", "bottom",
            sides(flare), 35, 55),
        key("Hands a little wider than the shoulders at the top, dumbbells apart (hand width / shoulder width)", "top",
            grip_ratio, 1.1, 1.4),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips against the bench’s back (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        every("Seated on the bench (cm gap)", lambda x: X(x, "seat_cm"), -0.6, 1.5),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        slower_down,
    ]
    R["dumbbell-bench-press"] = [
        key("Handles come down level with the chest (cm above the chest, as a bar would touch it)", "bottom",
            lambda x: X(x, "handle_chest_cm"), 0, 3),
        key("Handles level with the middle of the chest: from the shoulder joints, towards the feet (cm)", "bottom",
            lambda x: (sh_y(x) - x["bar"][1]) * 100, 6, 18),
        key("Lockout over the shoulder joints (cm, + towards the head)", "top", lambda x: (x["bar"][1] - sh_y(x)) * 100, -4, 4),
        key("Elbows at lockout", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 12),
        every("Dumbbells never over the face (cm towards the head from the shoulder joints)", lambda x: (x["bar"][1] - sh_y(x)) * 100, -99, 3),
        key("Forearms upright at the bottom (° from vertical)", "bottom", forearm_vertical, 0, 20),
        key("Elbows tucked at the bottom (° between upper arm and trunk)", "bottom", sides(tuck), 45, 75),
        key("Hands a little wider than the shoulders at the top (hand width / shoulder width)", "top", grip_ratio, 1.1, 1.4),
        key("Hands wider at the bottom, towards the armpits (hand width / shoulder width)", "bottom", grip_ratio, 1.4, 1.8),
        every("Upper back on the bench (cm)", lambda x: X(x, "bench_back_cm"), -1.5, 1.0),
        every("Hips on the bench (cm)", lambda x: X(x, "bench_hips_cm"), -1.5, 1.0),
        every("Head on the bench (cm, hair included)", lambda x: X(x, "bench_head_cm"), -1.0, 1.0),
        *feet,
        every("Knees bent, feet under them", sides(lambda x, s: A(x, f"knee_{s}")), 75, 105),
        every("Hands closed on the handles (cm gap, palm and fingers)", lambda x: X(x, "hand_db_cm"), -0.8, 1.0),
        every("Dumbbells clear the body (cm)", lambda x: X(x, "db_body_cm"), 0.5, 999),
        slower_down,
    ]

    def rise_together(rule, hi):
        """From the floor to the knees, the trunk keeps its angle: hips and shoulders rise at the same rate."""
        def r(fr, meta):
            ph = [q for q in meta["phases"] if q[0] == "lift"][0]
            v = [A(x, "trunk") for x in fr if ph[1] <= x["t"] <= ph[2]
                 and x["bar"][2] < min(J(x, "knee_l")[2], J(x, "knee_r")[2])]
            d = max(v) - min(v) if v else 0.0
            return rule, d <= hi, ck.fmt(d), f"at most {hi}"
        return r

    def spread(rule, f, hi):
        """How far a measure moves over the whole clip."""
        def r(fr, meta):
            v = [f(x) for x in fr]
            d = max(v) - min(v)
            return rule, d <= hi, ck.fmt(d), f"at most {hi}"
        return r

    # Written 18 December 2026 from StrengthLog, NASM and ATHLEAN-X: back to the bench, hands on its edge, legs out
    # on the heels; lower with control to about 90 degrees at the elbows, upper arms about parallel, elbows straight
    # back, shoulder blades down (no shrug), torso upright; press up without locking the elbows.
    R["bench-dip"] = [
        # Flexion 55 to 100, inside 80 to 125 (was flexion 80 to 100): "elbows bending back to ~90 or less depth as comfortable" (coach review,
        # 21 December 2026, page 27). The upper-arms-parallel rule below is dropped by the spec (shoulder extension
        # limited to about 45 to 60).
        key("Elbows about 90 degrees at the bottom (flexion; 55 to 100 is 80 to 125 inside)", "bottom",
            sides(lambda x, s: A(x, f"elbow_{s}")), 55, 100),
        key("Upper arms about parallel at the bottom, elbows not above the shoulders (° below level)", "bottom",
            lambda x: X(x, "upper_arm_below_deg"), -5, 25),
        key("Arms straight at the top, elbows not locked", "top", sides(lambda x, s: A(x, f"elbow_{s}")), 3, 15),
        every("Elbows point back, not flared (cm outside the shoulder joints)", lambda x: X(x, "elbow_out_cm"), -10, 6),
        spread("No shrugging: shoulders keep their height below the neck (cm it changes)",
               lambda x: X(x, "shoulders_below_neck_cm"), 2.0),
        every("Torso upright, little forward lean: trunk", lambda x: A(x, "trunk"), -3, 15),
        every("Back close to the bench (cm in front of its edge)", lambda x: X(x, "back_bench_cm"), 1, 8),
        every("Hands flat on the bench (cm, palms off the pad)", lambda x: X(x, "hands_pad_cm"), -0.5, 1.0),
        every("Heels on the floor (cm)", lambda x: X(x, "heels_floor_cm"), -0.5, 1.0),
        every("Hips clear of the floor (cm)", lambda x: X(x, "seat_floor_cm"), 3, 999),
        # Bent-knee version (Yusuf, 21 December 2026; coach review page 27: "feet flat, knees about 80 to 120"): knee
        # flexion 60 to 100, that is 80 to 120 inside. Was "Legs out in front, knees nearly straight" (5 to 45).
        every("Knees bent, feet flat: knee flexion (80 to 120 inside)", sides(lambda x, s: A(x, f"knee_{s}")), 60, 100),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        slower_down,
    ]

    # Written 18 December 2026 from PureGym, REP Fitness and BarBend: seated, feet on the foot plate, knees slightly
    # bent; arms extended at the start, shoulders drawn forward a little but not forced; row the handle to the belly
    # button, elbows back close to the body, shoulder blades squeezed; torso mainly upright, no leaning back.
    R["cable-seated-row"] = [
        key("Arms extended at the stretch (elbow)", "stretch", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 15),
        key("Handle to the belly at the squeeze (cm, fists off the belly)", "squeeze", lambda x: X(x, "hands_body_cm"), 0.5, 4),
        key("Handle at belly height at the squeeze (cm above the hip joints)", "squeeze",
            lambda x: X(x, "handle_above_hips_cm"), 12, 28),
        key("Elbows drawn back behind the shoulders at the squeeze (cm)", "squeeze", lambda x: X(x, "elbow_back_cm"), 5, 40),
        key("Elbows close to the body at the squeeze (cm outside the shoulder joints)", "squeeze",
            lambda x: X(x, "elbow_out_cm"), -10, 6),
        key("Torso upright at the squeeze, no leaning back: trunk", "squeeze", lambda x: A(x, "trunk"), -4, 5),
        key("Shoulders forward a little at the stretch, not forced: trunk", "stretch", lambda x: A(x, "trunk"), 2, 15),
        every("Never leaning back: trunk", lambda x: A(x, "trunk"), -4, 15),
        every("Knees slightly bent", sides(lambda x, s: A(x, f"knee_{s}")), 12, 40),
        every("Feet on the foot plate (cm, soles off the plate)", lambda x: X(x, "soles_plate_cm"), -0.8, 1.0),
        every("Seated on the bench (cm, hips off the pad)", lambda x: X(x, "seat_gap_cm"), -1.0, 1.0),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        every("Hands closed on the handle (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    # Written 18 December 2026 from StrengthLog (low handles) and BarBend: feet hip width, toes forward, handles in line
    # with the middle of the feet; shoulders over the handles on the floor, back straight; push the floor away with
    # hips and shoulders rising together; stand straight, no lean back; lower with control.
    R["trap-bar-deadlift"] = [
        key("Plates on the floor at the bottom (cm)", "floor", lambda x: X(x, "plates_floor_cm"), -0.2, 0.5),
        key("Shoulders over or just in front of the handles on the floor (cm in front)", "floor",
            lambda x: X(x, "sh_over_handles_cm"), 0, 7),
        key("Hips no lower than the knees on the floor (cm above)", "floor",
            sides(lambda x, s: (J(x, f"hip_{s}")[2] - J(x, f"knee_{s}")[2]) * 100), -1, 40),
        key("Hips below the shoulders on the floor (cm)", "floor",
            sides(lambda x, s: (J(x, f"shoulder_{s}")[2] - J(x, f"hip_{s}")[2]) * 100), 10, 70),
        # The conventional deadlift's trunk on the floor is 63 to 66 degrees on these bodies.
        key("More upright than the conventional deadlift on the floor: trunk", "floor", lambda x: A(x, "trunk"), 25, 59),
        rise_together("Hips and shoulders rise together until the handles pass the knees (° the trunk angle changes)", 15),
        every("Arms straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 8),
        key("Standing straight at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), -5, 8),
        key("Standing straight at the top, no lean back: trunk", "top", lambda x: A(x, "trunk"), -3, 5),
        every("Feet about hip width (ankle width / shoulder joint width)",
              lambda x: (abs(J(x, "ankle_l")[0]) + abs(J(x, "ankle_r")[0])) / 2 / META["shoulder_x"], 0.4, 0.9),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        every("Hands closed on the handles (cm gap)", lambda x: X(x, "hand_handle_cm"), -0.8, 1.0),
        slower_down,
    ]
    R["deadlift"] = [
        every("Bar stays over the midfoot (cm, + is forward)", lambda x: x["bar_fwd_cm"], -4, 8),
        key("Bar over the midfoot on the floor (cm)", "floor", lambda x: x["bar_fwd_cm"], -2, 2),
        key("Plates on the floor at the bottom (cm)", "floor", lambda x: X(x, "plates_floor_cm"), -0.2, 0.5),
        key("Shins almost touching the bar on the floor (cm gap)", "floor", lambda x: x["bar_legs_cm"], 0.2, 4),
        every("Bar stays close to the legs (cm gap, cloth included)", lambda x: x["bar_legs_cm"], 0.0, 9),
        key("Shoulders over or just in front of the bar on the floor (cm in front)", "floor", lambda x: X(x, "sh_fwd_cm"), 0, 8),
        key("Hips above the knees on the floor (cm)", "floor",
            sides(lambda x, s: (J(x, f"hip_{s}")[2] - J(x, f"knee_{s}")[2]) * 100), 5, 45),
        key("Hips below the shoulders on the floor (cm)", "floor",
            sides(lambda x, s: (J(x, f"shoulder_{s}")[2] - J(x, f"hip_{s}")[2]) * 100), 10, 60),
        rise_together("Hips and shoulders rise together until the bar passes the knees (° the trunk angle changes)", 15),
        every("Arms straight: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 6),
        key("Standing tall at the top: knee", "top", sides(lambda x, s: A(x, f"knee_{s}")), -5, 5),
        key("Standing tall at the top, no lean back: trunk", "top", lambda x: A(x, "trunk"), -3, 5),
        every("Head in line with the spine (° between head and trunk)", neck, 0, 25),
        *feet,
        every("Knees over the toes while they are bent 20° or more (° from the foot line, seen from above)",
              sides(lambda x, s: A(x, f"knee_track_{s}") if A(x, f"knee_{s}") >= 20 else 0.0), 0, 15),
        every("Hands outside the legs (cm between hand and the side of the leg)", lambda x: x["grip_outside_legs_cm"], 0.5, 15),
        closed,
        every("Bar clears the body elsewhere (cm)", lambda x: x["bar_body_cm"], -0.5, 999),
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

    # Coach review, 21 December 2026 (4Core_Exercise_Form_Review.pdf), on the 3D pilot's rules:
    # back squat (page 5): knee tracking only once the knees are bent 30 or more (a warning, by the spec);
    # Romanian deadlift (page 6): knee change up to 20 as a warning threshold (was 12; a warning, by the spec).
    pilot = ck.RULES
    track = every("Knees track over the toes while they are bent 30° or more (° between knee line and foot line, seen from above)",
                  sides(lambda x, s: A(x, f"knee_track_{s}") if A(x, f"knee_{s}") >= 30 else 0.0), 0, 12)
    R["back-squat"] = _swap(pilot["back-squat"], "Knees track over the toes", track)
    R["romanian-deadlift"] = _swap(pilot["romanian-deadlift"], "Knee angle changes little",
                                   ck.spread("Knee angle changes little (no squatting the weight)", sides(lambda x, s: A(x, f"knee_{s}")), 20))
    # Written 21 December 2026 from ACE, Fitbod, Physitrack, BodBot and The Prehab Guys: face down on a mat, legs long;
    # the arms lift just clear of the floor (Y-T-W raise, reverse snow angel) while the chest and hips stay down, or
    # the chest lifts a few centimetres with the fingertips at the temples (prone back extension). Slow and controlled.
    prone_floor = [
        every("Hips stay on the mat (cm gap)", lambda x: X(x, "hips_floor_cm"), -1.0, 1.5),
        every("Legs long: knee", sides(lambda x, s: A(x, f"knee_{s}")), 0, 20),
        moved("Legs do not move (cm): knees, ankles", ["knee_l", "knee_r", "ankle_l", "ankle_r"], 1.0),
        slower_down,
    ]
    arms_hover = [
        every("Chest stays on the mat (cm gap)", lambda x: X(x, "chest_floor_cm"), -1.0, 1.5),
        every("Hands and forearms never touch the floor (cm)", lambda x: min(X(x, "arm_floor_l_cm"), X(x, "arm_floor_r_cm")), 2, 999),
        moved("Trunk does not move (cm): pelvis, hips, neck", ["pelvis", "hip_l", "hip_r", "neck"], 0.5),
    ]
    R["prone-ytw-raise"] = [*prone_floor, *arms_hover]
    R["reverse-snow-angel"] = [*prone_floor, *arms_hover,
                               every("Arms long: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 0, 30)]
    R["prone-back-extension"] = [
        *prone_floor,
        key("Chest lifted a few centimetres at the hold (cm)", "hold", lambda x: X(x, "chest_floor_cm"), 2, 15),
        every("Elbows stay bent, fingertips at the temples: elbow", sides(lambda x, s: A(x, f"elbow_{s}")), 100, 165),
    ]
    if os.environ.get("CLIP_SET") == "figure":     # added for the muscle-map figures from the developer notes of 26 December 2026
        R["prone-ytw-raise"] += [
            key("W: upper arms about 45 degrees from the sides (° between upper arm and trunk)", "hold", sides(tuck), 35, 55),
            key("W: hands level with the shoulders to the top of the head (cm from the shoulders towards the head)", "hold",
                sides(lambda x, s: (J(x, f"shoulder_{s}")[1] - J(x, f"wrist_{s}")[1]) * 100), -5, 25),
            key("W: elbows drawn down towards the ribs (cm below the shoulders)", "hold",
                sides(lambda x, s: (J(x, f"elbow_{s}")[1] - J(x, f"shoulder_{s}")[1]) * 100), 12, 30),
        ]
        R["hip-thrust"] += [
            key("Bench edge at the lower shoulder blades (cm below the shoulder joints)", "top",
                sides(lambda x, s: J(x, f"shoulder_{s}")[1] * 100), 12, 24),
            every("Head past the bench, carried by the neck and not resting on it (cm clear)",
                  lambda x: min([v for k, v in x["contact"]["near"].items() if k.startswith("head>") and "bench" in k] or [99]), 0.3, 999),
        ]
        R["pike-push-up"] += [
            key("Head clear of the floor at the bottom (cm)", "bottom", lambda x: X(x, "low_head_cm"), 4, 8),
            key("Forearms nearer upright than flat, from the side (° from vertical)", "bottom",
                sides(lambda x, s: abs(math.degrees(math.atan2(J(x, f"elbow_{s}")[1] - J(x, f"wrist_{s}")[1], J(x, f"elbow_{s}")[2] - J(x, f"wrist_{s}")[2])))), 0, 38),
        ]
        # Rule changes for the figures, 27 December 2026 (COACH_REVIEW.md, "Rule changes"). Head and neck clearance, supported
        # feet and grips and no overextended spine are never among them.
        R["hip-thrust"] = _swap(R["hip-thrust"], "Head in line with the spine",
                                every("Chin tucked, not jammed to the chest (° between head and trunk)", neck, 15, 50))
        R["pike-push-up"] = _swap(R["pike-push-up"], "Head just above the floor at the bottom",
                                  key("Head just above the floor at the bottom (cm)", "bottom", lambda x: X(x, "head_floor_cm"), 6, 10))
        R["pike-push-up"] = _swap(R["pike-push-up"], "Head clear of the floor at the bottom",
                                  key("Head clear of the floor at the bottom (cm)", "bottom", lambda x: X(x, "low_head_cm"), 6, 10))
        for old, new in [
            ("Chest or head just off", key("Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two)", "bottom",
                                           lambda x: min(X(x, "chest_gap_cm"), X(x, "head_gap_cm")), 4, 14)),
            ("Body slopes down", key("Body slopes down to the hands at the bottom (° from level; a 30 cm step, NASM and Ebben 2011)", "bottom", slope, -30, -3)),
            ("Head in line", every("Head level with the trunk or lifted a little, not craned (° between head and trunk)", neck, 0, 30))]:
            R["decline-push-up"] = _swap(R["decline-push-up"], old, new)
        R["decline-push-up"] = [*R["decline-push-up"],
                                key("Face no lower than the chest at the bottom (cm the head is above it)", "bottom",
                                    lambda x: X(x, "head_gap_cm") - X(x, "chest_gap_cm"), 0, 12)]
    return R
