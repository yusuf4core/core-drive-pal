"""The coach review of 21 December 2026 (4Core_Exercise_Form_Review.pdf, 72 pages, all 69 exercises), as data.

    ./py tools/coach_dec21.py apply     writes each spec's pose-rules and its "Coach review, 21 December 2026" section
    ./py tools/coach_dec21.py table     prints the old range / new range / page table for COACH_REVIEW.md

The PDF is an internal production review, not a clinical or professional sign-off (its own footer). Nothing here
claims a sign-off, and the PDF's verdicts (REDRAW, SPEC CHANGE, VARIANT / SAFETY, KEEP / REFINE) are copied, never
changed.

Each entry:
- page, verdict: the PDF's page number and its verdict, as printed.
- set: "phase.joint": [lo, hi], a pass/fail range the review accepts or gives ("Accept", "use", "target").
- warn: "phase.joint": the review calls the range advisory, descriptive, nonbinding, geometry only, machine or bench
  dependent, illustrative or provisional: shown as a warning, never a failure. The range is the new one where "set"
  gives one, else the spec's own.
- frame_warn: frame checks (by the start of their name) made warnings, for the same reasons.
- frame_drop: frame checks taken out, where the review says so.
- frame_code: frame-check ranges changed in tools/library_checks.py, for the table (old, new).
- cues: the review's correction as plain cues for the spec.
- views: a front, three-quarter, overhead or other camera the review asks for (after launch, Yusuf 21 December 2026).
- view_done: the one view changed for launch, the hanging leg raise's.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "218e407"   # the specs as they were before this review
DATE = "21 December 2026"
PDF = "4Core_Exercise_Form_Review.pdf"

C = {}

C["bench-press"] = dict(page=4, verdict="REDRAW",
    set={"end.elbow": [70, 105]},
    warn=["start.trunk", "end.trunk", "start.shoulder"],
    frame_warn=["Touch point from the shoulder joints"],
    frame_code={"Grip a little wider than the shoulders": ("grip 1.2 to 1.6 joint widths", "1.65 to 2.2 joint widths (1.5 to 2 shoulder breadths, a breadth taken as 1.1 joint widths)")},
    cues=["Grip from the real shoulder breadth (acromion to acromion), about 1.5 to 2 times it, not the rig's joint spacing.",
          "Hands and bar move together so the wrists stack over the elbows at the bottom, from the front and the side.",
          "Elbows about 70 to 105 inside at the bottom, upper arms about 45 to 70 degrees from the torso seen from above.",
          "Bar to the lower sternum or chest; head and buttocks on the pad, natural arch; no fixed touch distance.",
          "Trunk -95 to -80 and lockout shoulder 75 to 100 are geometry, not clinical limits."],
    views="front and side views to check the wrist stack")

C["back-squat"] = dict(page=5, verdict="SPEC CHANGE",
    warn=["end.trunk", "end.hip", "end.ankle", "end.load_fwd_cm"],
    frame_warn=["Knees track over the toes"],
    frame_code={"Knees track over the toes": ("0 to 12 deg, every frame", "0 to 12 deg, only while the knees are bent 30 deg or more; warning only (side view cannot judge tracking)")},
    cues=["Judge knee tracking only once the knees are clearly bent (30 degrees or more), from a front or three-quarter view, knees in line with the toes.",
          "Trunk 25 to 50, hip 40 to 80 and shin 25 to 45 are illustrative windows: do not force the trunk parallel to the shin.",
          "Bar about over the midfoot, whole foot planted; 8 cm either way is a rig tolerance, not a balance or safety limit."],
    views="front or three-quarter view for knee tracking")

C["romanian-deadlift"] = dict(page=6, verdict="SPEC CHANGE",
    frame_warn=["Knee angle changes little"],
    frame_code={"Knee angle changes little": ("at most 12 deg", "at most 20 deg, warning only")},
    cues=["Soft knees set early and held fairly steady; up to 20 degrees of knee change is a warning threshold.",
          "End trunk 55 to 85, hip 70 to 115, shin 0 to 12 (or slightly back) and top knee 165 to 180.",
          "Bar almost brushing the thighs and shins, arms straight, pelvis moving back; stop at hamstring tension, before the lower back rounds.",
          "Move the man's start bar slightly back only if nothing passes through the mesh."])

C["cable-crunch"] = dict(page=7, verdict="SPEC CHANGE",
    set={"start.elbow": [45, 100], "end.elbow": [45, 100]},
    warn=["end.hip"],
    cues=["Elbows about 45 to 100, with the elbows and hands keeping the same relationship.",
          "Kneeling knee 75 to 110, start hip 145 to 180, start trunk 0 to 30, end trunk 45 to 85.",
          "End hip is descriptive, not a hinge target: thighs near vertical, hips over the knees.",
          "Curl the ribs towards the pelvis, hands near the temples, no pulling on the neck.",
          "Check thoracic and lumbar curves separately and that the pulley anchor stays fixed."])

C["neutral-grip-pull-up"] = dict(page=8, verdict="SPEC CHANGE",
    set={"end.elbow": [25, 85], "end.shoulder": [10, 60]},
    warn=["end.elbow", "end.shoulder", "start.knee", "end.knee"],
    cues=["Top elbow 25 to 85 and shoulder 10 to 60 are advisory.",
          "Knee 120 or more is an optional straight-leg art choice, not universal.",
          "Bottom: elbows near straight, shoulder blades free to rise; pull the elbows down; no neck craning, swinging or big back arch.",
          "Reframe the apparatus so the parallel grips and free-hanging feet are visible."],
    views="reframe the apparatus so the parallel grips and hanging feet show")

C["face-pull"] = dict(page=9, verdict="REDRAW",
    set={"end.elbow": [70, 110], "end.shoulder": [70, 105]},
    frame_warn=["Ends pulled apart: hands beside the face"],
    frame_code={"Elbows out and a little below the shoulders at the end": ("-15 to 0 cm", "-15 to 5 cm (elbows near shoulder level)")},
    cues=["Rope anchor about face height; a longer split rope or separate ends.",
          "Hands beside the temples or ears, elbows out near shoulder level, forearms angled up and back, not across the skull.",
          "Elbow about 70 to 110, upper arm about 70 to 105, with the shoulder rotation shown.",
          "The hand spread in cm is relaxed (a warning); soft knees 160 to 180 and trunk -10 to +5 are fine. The cable clears the face."])

C["glute-bridge"] = dict(page=10, verdict="REDRAW",
    set={"start.knee": [65, 100], "end.knee": [65, 100]},
    warn=["start.hip", "end.trunk"],
    frame_code={"Shins upright at the top": ("0 to 10 deg", "0 to 15 deg")},
    cues=["Near-vertical shins at the top, within about 15 degrees; knee about 65 to 100 depending on thigh slope, not a compulsory 90.",
          "Feet closer; the same fixed feet in both states; shoulders and head on the floor, ribs neutral, pelvis level.",
          "Start hip 120 to 150 and end trunk -105 to -125 are descriptive only.",
          "No lower-back overextension. A long-lever version is legitimate but must be labelled."])

C["decline-push-up"] = dict(page=11, verdict="SPEC CHANGE",
    set={"end.elbow": [60, 105], "start.shoulder": [75, 110], "start.trunk": [95, 110], "end.trunk": [105, 120]},
    warn=["start.trunk", "end.trunk"],
    cues=["Prefer a lower stable platform, about 40 cm, for the general version, or label it a high decline.",
          "Trunk follows from the platform, body length and hand position (about 101 to 104 at the top and 114 to 115 at the bottom on the 61 cm step): a warning, not a pass mark.",
          "Bottom elbow 60 to 105 and top shoulder 75 to 110, with the wrists under the elbows, the chest leading and the head neutral.",
          "Shoulder, hip and ankle in one line, no hip sag or pike; feet supported on the platform."])

C["dumbbell-bench-press"] = dict(page=12, verdict="REDRAW",
    set={"end.elbow": [65, 105], "end.shoulder": [40, 75]},
    frame_warn=["Hands wider at the bottom"],
    frame_code={"Hands wider at the bottom, towards the armpits": ("1.4 to 1.8 joint widths", "a warning: \"hand spacing follows anatomy, not 1.8 times the joint centres\"")},
    cues=["Move the handles out and slightly up for vertical forearms; do not just lower the range.",
          "Elbow about 65 to 105, upper arm 40 to 75 to the torso; hand spacing follows anatomy, not 1.8 times the joint centres.",
          "Dumbbells at chest level, controlled stretch, wrists neutral, shoulders supported, feet flat; check front and side.",
          "Trunk -95 to -80 is fine."],
    views="front and side views for the forearm stack")

C["push-up"] = dict(page=13, verdict="SPEC CHANGE",
    set={"end.elbow": [60, 105]},
    warn=["start.trunk", "end.trunk", "start.shoulder", "end.shoulder"],
    frame_code={"Chest or head just off the surface under the hands at the bottom": ("2 to 8 cm", "2 to 10 cm")},
    cues=["Bottom elbow about 60 to 105; chest clearance up to about 10 cm is an art tolerance, not an anatomical endpoint.",
          "Hands near the shoulder line at the top, forearms fairly vertical, elbows about 30 to 60 degrees out seen from above, head in line.",
          "Lower as far as is controlled without sagging.",
          "Trunk 65 to 82 at the top and 78 to 90 at the bottom, and the shoulder ranges, hold only for this body and hand setup."])

C["incline-push-up"] = dict(page=14, verdict="SPEC CHANGE",
    set={"end.elbow": [60, 105], "start.shoulder": [55, 100], "end.shoulder": [25, 60]},
    warn=["end.elbow", "start.shoulder", "end.shoulder", "start.trunk", "end.trunk"],
    frame_code={"Chest or head just off the surface under the hands at the bottom": ("2 to 8 cm", "2 to 10 cm")},
    cues=["Bottom elbow about 60 to 105, top shoulder 55 to 100 and bottom shoulder 25 to 60 are nonbinding art ranges.",
          "Trunk follows from the support height.",
          "Palms firmly on a stable platform, shoulders about over the hands at the top, the chest (not the chin) to the edge.",
          "Clearance about 2 to 10 cm if the wrists stack; never move the hands somewhere awkward to force a number."])

C["door-frame-row"] = dict(page=15, verdict="VARIANT / SAFETY",
    set={"start.elbow": [160, 180], "end.elbow": [50, 100], "start.shoulder": [55, 100], "end.shoulder": [0, 50],
         "start.trunk": [-45, -10], "end.trunk": [-45, -10]},
    one_sided={"arm": "l"},
    cues=["Not for launch (Yusuf, 21 December 2026): a trim-only door frame may not take the pull.",
          "If ever kept: one arm only, a secure rated anchor and a solid grip, otherwise a suspension or band row. Name it a single-arm standing supported row.",
          "Working elbow about 160 to 180 at the start and 50 to 100 at the end; upper arm 55 to 100 at the start, within 0 to 50 of the torso at the end.",
          "Trunk lean about 10 to 45 by foot placement; feet planted, body aligned, no torso rotation; mirror the side in the app.",
          "Never pull on decorative trim. The free arm is not checked for symmetry."])

C["bw-single-leg-rdl"] = dict(page=16, verdict="SPEC CHANGE",
    set={"end.hip": [70, 125], "end.ankle": [-10, 15], "end.knee": [145, 175], "end.hip_other": [160, 180]},
    warn=["end.hip_other"],
    cues=["Stance hip about 70 to 125, stance shin -10 to +15 (shin from vertical, not the ankle angle), stance knee about 145 to 175.",
          "Free hip about 160 to 180 is a line cue, not a forced leg height.",
          "Start with the weight clearly on one foot, the other lightly hovering; pelvis square; reach the free heel back while hinging; no lower-back rounding."],
    views="front view for a level pelvis and knee tracking")

C["table-row"] = dict(page=17, verdict="VARIANT / SAFETY",
    set={"start.shoulder": [55, 100], "end.elbow": [40, 105], "end.shoulder": [0, 55]},
    warn=["start.shoulder", "end.elbow", "end.shoulder", "start.trunk", "end.trunk"],
    cues=["Not for launch (Yusuf, 21 December 2026): an ordinary table could tip or fail.",
          "If ever kept: a rated bar or suspension trainer, never an ordinary table unless designed and tested for the load.",
          "Height and foot placement allow a full arm reach and the chest towards the grip without the head in the way.",
          "Advisory: start shoulder 55 to 100, end elbow 40 to 105, end shoulder 0 to 55; trunk depends on the support height.",
          "Body rigid, heels down, grip secure, head neutral."])

C["single-leg-rdl"] = dict(page=18, verdict="SPEC CHANGE",
    set={"end.hip": [70, 120], "end.knee": [145, 175], "end.shoulder": [60, 105], "end.hip_other": [160, 180]},
    warn=["start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["Standing hip 70 to 120, free hip 160 to 180, stance knee 145 to 175.",
          "Hanging loaded arms follow gravity, not a fixed shoulder angle (roughly 60 to 105).",
          "Load close under the shoulders, foot flat, hips square; the load alone need not be over the foot (the combined centre of mass matters).",
          "Use support or a shallower hinge if balance is compromised; show one or two dumbbells clearly."])

C["single-leg-bridge"] = dict(page=19, verdict="REDRAW",
    set={"start.knee": [65, 100], "end.knee": [65, 100]},
    warn=["start.hip", "end.trunk"],
    frame_code={"Working shin upright at the top": ("0 to 10 deg", "0 to 15 deg")},
    cues=["Feet closer so the stance shin is near upright at the top (within about 15 degrees).",
          "Stance knee about 65 to 100 at the start and the top; hips level; hip extension without arching.",
          "Start hip 115 to 145 and top trunk -135 to -110 are provisional.",
          "Free knee near straight, its thigh in line with the stance thigh at the top; stance rules do not apply to the free leg."])

C["split-squat"] = dict(page=20, verdict="SPEC CHANGE",
    set={"end.knee": [60, 105], "end.hip": [70, 115], "end.trunk": [0, 30]},
    frame_warn=["Back knee just off the floor"],
    frame_code={"Back knee just off the floor at the bottom": ("1 to 12 cm", "1 to 18 cm, warning only")},
    cues=["Rear knee clearance up to about 18 cm or more, by rear support and depth: it need not reach the floor.",
          "Front knee 60 to 105, hip 70 to 115, lean 0 to 30; the rear knee angle is variable, not a target, and need not reach 90.",
          "Set the front foot and the bench independently for balance; knee tracks the toes, heel flat, hips square, rear instep supported."])

C["seated-dumbbell-press"] = dict(page=21, verdict="SPEC CHANGE",
    set={"start.shoulder": [65, 100]},
    warn=["start.knee", "end.knee", "start.hip", "end.hip", "start.trunk", "end.trunk"],
    frame_drop=["Hands shoulder width or a little wider"],
    frame_code={"Dumbbells start at shoulder level": ("0 to 15 cm", "0 to 30 cm"),
                "Hands shoulder width or a little wider": ("1.0 to 1.6 x shoulder width", "removed (no absolute grip width at the bottom)")},
    cues=["No absolute grip width at the bottom; handles up to about 30 cm above the shoulders are fine.",
          "Forearms near vertical, wrists over the elbows, elbows slightly in the scapular plane.",
          "End shoulder 155 to 180 and start upper arm 65 to 100; seat hip and knee and a recline of -15 to +2 depend on the machine.",
          "Press without arching or forced shrugging; the dumbbells finish above the shoulders, not touching."])

C["lat-pulldown"] = dict(page=22, verdict="REDRAW",
    set={"start.shoulder": [150, 180], "end.elbow": [40, 100], "end.shoulder": [10, 60]},
    cues=["Front pulldown to the upper chest or collarbones as comfortable, never behind the neck.",
          "Top shoulder 150 to 180; bottom elbow about 40 to 100, shoulder about 10 to 60.",
          "A slight lean back of about 5 to 25 degrees and a seat hip up to 125 are fine.",
          "Grip and seat set for a chest-level path, elbows down, no torso rocking or folded wrists; the bar need not touch if shoulder range limits it."])

C["cable-chest-fly"] = dict(page=23, verdict="SPEC CHANGE",
    set={"start.elbow": [140, 175], "end.elbow": [140, 175]},
    standing_off=True,
    frame_warn=["Staggered stance"],
    cues=["The front-to-back footprint (balls of the feet) is only a descriptive cue: a comfortable stagger or a parallel stance.",
          "Elbows 140 to 175 and mostly constant, shoulders relaxed, trunk 0 to 20.",
          "Horizontal adduction tested on its own: handles arc together in front of the chest; no pressing through the elbows, no stretch far behind the shoulder line.",
          "Two clear opposing cables."])

C["deadlift"] = dict(page=24, verdict="SPEC CHANGE",
    set={"start.knee": [90, 140], "start.hip": [40, 90], "start.trunk": [45, 80], "start.ankle": [5, 30]},
    cues=["Start knee about 90 to 140, hip 40 to 90, trunk 45 to 80 and shin 5 to 30 as broad pose windows; no exact angles across bodies.",
          "Bar over the midfoot at the start, shins near the bar, hips between knee and shoulder height; neutral braced spine, straight arms.",
          "Bar at the thighs at lockout; bring the man's bar closer without passing through; no leaning back."])

C["chair-split-squat"] = dict(page=25, verdict="VARIANT / SAFETY",
    set={"end.knee": [60, 105], "end.hip": [70, 115], "end.trunk": [0, 30]},
    frame_drop=["Back knee just off the floor"],
    frame_code={"Back knee just off the floor at the bottom": ("1 to 12 cm", "removed (Yusuf, 21 December 2026)")},
    cues=["A stable bench, not a chair (Yusuf, 21 December 2026); rear foot fully supported.",
          "Front knee about 60 to 105, hip about 70 to 115, lean 0 to 30; front joints only are checked.",
          "Rear knee clearance up to about 18 cm or more if stable; no forced floor depth.",
          "Front heel planted, knee tracks the toes."])

C["trap-bar-deadlift"] = dict(page=26, verdict="REDRAW",
    set={"camera.elevation": 24},
    cues=["High-handle variant for a broad beginner app; show the hexagonal frame and the handle direction clearly.",
          "The spec's ranges (knee 75 to 115, hip 55 to 95, trunk 30 to 55, shin 10 to 25) are for the high handles. With low handles the review accepts hip 35 to 95, knee 70 to 130, trunk 30 to 65, shin 5 to 35.",
          "Centre of the frame around the feet, arms straight, hips and shoulders rise together; upright lockout.",
          "Never change angles by putting the hands through the plates."])

C["bench-dip"] = dict(page=27, verdict="VARIANT / SAFETY",
    set={"start.knee": [80, 120], "end.knee": [80, 120], "end.shoulder": [30, 60], "end.elbow": [80, 125]},
    frame_drop=["Upper arms about parallel at the bottom"],
    frame_code={"Legs out in front, knees nearly straight": ("knee bend 5 to 45 deg", "replaced: knees bent, feet flat (knee 80 to 120 inside, every frame)"),
                "Elbows about 90 degrees at the bottom": ("flexion 80 to 100 (inside 80 to 100)", "flexion 55 to 100 (inside 80 to 125) (\"~90 or less depth as comfortable\")"),
                "Upper arms about parallel at the bottom": ("-5 to 25 deg below level", "dropped: it asks for about 90 of shoulder extension, against the 45 to 60 limit")},
    cues=["Bent-knee regression (Yusuf, 21 December 2026): feet flat, knees about 80 to 120, hips close to the bench.",
          "Elbows bend back to about 90, or less depth as comfortable.",
          "Limit shoulder extension: stop before the upper arms travel far behind the body (about 45 to 60 degrees at most to start with, not a safety threshold).",
          "Palms flat on a stable bench. A close-grip incline push-up is a more accessible triceps option. Never teach a painful end range."])

C["close-grip-bench"] = dict(page=28, verdict="SPEC CHANGE",
    set={"end.elbow": [50, 105]},
    warn=["start.knee", "end.knee", "start.trunk", "end.trunk"],
    frame_warn=["Touch point from the shoulder joints"],
    cues=["Grip about shoulder width (about 0.95 to 1.2 times the acromial breadth, an art guide).",
          "Wrists stacked over the elbows, bar to the lower chest as comfortable, elbows fairly tucked.",
          "Elbow 50 to 105 if the wrist stack and shoulder comfort hold; avoid extreme narrowness.",
          "No forced 27 cm touch point towards the feet; knee 60 to 110 and trunk -95 to -82 are descriptive. Plates must not hide the grip."])

C["pull-up"] = dict(page=29, verdict="REDRAW",
    set={"end.elbow": [25, 90], "end.shoulder": [10, 65], "end.trunk": [-25, 5]},
    warn=["end.elbow", "end.shoulder"],
    sym_warn=["start"],
    cues=["A standard bodyweight pull-up, or a belt with a visible, secure weight.",
          "Controlled overhand hang, then the chin just above the bar, head neutral, elbows down rather than curling the wrists.",
          "Elbow about 25 to 90 and shoulder about 10 to 65 are advisory; test the grip and clearance before accepting 18.",
          "Mild lean -25 to +5; straight or bent legs. Fix the rig's symmetry and recheck from the front; no 5 degree rule near straight elbows."],
    views="front view to recheck symmetry")

C["barbell-shrug"] = dict(page=30, verdict="SPEC CHANGE",
    set={"start.shoulder": [0, 25], "end.shoulder": [0, 25]},
    warn=["start.shoulder", "end.shoulder", "start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["Upper arm 0 to 25 and the load range are advisory; soft knees 165 or more, arms straight, bar close without passing through.",
          "Show the shoulder girdle rising, not the elbows bending or the shoulders rolling; head still.",
          "Crop only if the full-body setup is shown elsewhere.",
          "Measure the vertical rise of the acromion against the torso, not a change in arm angle."])

C["front-raise"] = dict(page=31, verdict="SPEC CHANGE",
    set={"start.shoulder": [0, 30], "end.shoulder": [80, 110]},
    cues=["Start 0 to 30, end 80 to 100 (110 is fine if comfortable, not required), elbow 155 to 180 with a fixed soft bend.",
          "Wrists neutral, ribs stacked, no trunk swing or exaggerated shrug; raise to shoulder height in the sagittal or scapular plane."])

C["hanging-leg-raise"] = dict(page=32, verdict="SPEC CHANGE",
    # The one camera change allowed for launch (Yusuf, 21 December 2026): from the side the frame's upright hid the body.
    set={"camera.view": "front three-quarter", "camera.azimuth": 50, "camera.elevation": 8,
         "camera.why": "From the pure side the frame's upright stood in front of the body; turned 30 degrees it shows the hands, shoulders, pelvis and legs."},
    warn=["end.hip", "end.trunk"],
    sym_tol={"ankle": 10},
    cues=["Allow 10 degrees between the ankles, or relaxed feet; toes-to-bar is not required.",
          "End hip 60 to 100 and lean -35 to +5 are descriptive; regress if swinging.",
          "Show a controlled posterior pelvic tilt (not only hip flexion), arms overhead, feet off the floor.",
          "Change the camera to show the hands, shoulders and legs."],
    views="a camera that shows the hands, shoulders and legs",
    view_done="three-quarter camera from the front (azimuth 50, elevation 8): the upright no longer hides the body")

C["hack-squat"] = dict(page=33, verdict="REDRAW",
    warn=["start.trunk", "end.trunk", "end.hip"],
    frame_code={"Knees track over the feet, not caving in": ("-2 to 99 cm, every frame", "-2 to 99 cm, only while the knees are bent 30 deg or more")},
    cues=["Knee tracking judged only in the bent phase, as in a squat, from the front.",
          "Top hip about 160 to 180, near-straight knees 165 to 180 without forced lockout.",
          "Sled and foot platform set so the pelvis and back are supported and the heels planted.",
          "Sled trunk -50 to -25 and bottom hip 55 to 100 depend on the machine.",
          "A stable footplate and real sled rails and stops; depth limited by pelvic contact."],
    views="front view for knee tracking")

C["lateral-raise"] = dict(page=34, verdict="KEEP / REFINE",
    set={"start.elbow": [150, 180], "end.elbow": [150, 180]},
    cues=["Elbow 150 to 180, a slight maintained bend; top about 80 to 100.",
          "Lift slightly forward of the frontal plane, wrists neutral, elbows lead, no pronounced shrug, lower under control.",
          "Neutral or slightly thumbs-up grip; no pouring-the-jug cue."],
    views="a view that shows the forward scapular-plane angle and wrist orientation (the front view hides them)")

C["dumbbell-curl"] = dict(page=35, verdict="REDRAW",
    set={"end.elbow": [25, 70], "end.shoulder": [0, 30], "end.elbow_other": [150, 180], "end.shoulder_other": [0, 30]},
    warn=["end.elbow", "end.shoulder"],
    one_sided={"arm": "r"},
    cues=["Alternating: one arm curls while the other hangs, with the opposite phase shown too.",
          "Active elbow about 25 to 70 and shoulder 0 to 30 are descriptive; no forced flexion.",
          "Supinate during the lift if starting neutral; wrists straight, trunk steady, upper arms near the sides."])

C["dumbbell-rdl"] = dict(page=36, verdict="KEEP / REFINE",
    set={"end.hip": [60, 115], "end.trunk": [50, 85], "start.knee": [160, 180]},
    warn=["start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["Trunk about 50 to 85, hip 60 to 115, top knee 160 to 180; knee change modest.",
          "Load close to the thighs and shins, depth by hamstring tension, neutral neck and spine.",
          "The dumbbells alone need not be over the foot: balance is the combined mass."])

C["hip-thrust"] = dict(page=37, verdict="REDRAW",
    set={"start.knee": [60, 95], "start.hip": [85, 120], "start.trunk": [-70, -45]},
    cues=["Start trunk -70 to -45, knee about 60 to 95 and hip about 85 to 120, depending on bench and proportions.",
          "Lower shoulder blades on a secured bench, a padded bar centred on the hip crease, feet flat, shins about vertical at the top.",
          "Chin slightly tucked, ribs down; stop at hip extension, not a lumbar arch.",
          "Hands steady the bar; plates not cropped."])

C["calf-raise"] = dict(page=38, verdict="KEEP / REFINE",
    cues=["Illustrated dorsiflexion about 15 to 30 and plantarflexion about 25 to 35, only if comfortable, measured as the foot against the tibia, not the shin alone.",
          "Ball of the foot stays on a stable step; the heel drops below the step edge, then lifts; no ankle rolling or knee pumping.",
          "Show the full-body support or an inset; no hard angle minima."])

C["incline-dumbbell-press"] = dict(page=39, verdict="KEEP / REFINE",
    set={"start.shoulder": [110, 145], "end.elbow": [60, 105]},
    cues=["Top shoulder 110 to 145, bottom arm 40 to 80 (true flare kept apart from the sagittal angle), bottom elbow about 60 to 105 if the forearms are vertical.",
          "Bench about 30 to 45 degrees to the floor; head, back and buttocks supported; hands over the elbows and upper chest; feet planted; no bouncing or over-stretching."])

C["overhead-cable-ext"] = dict(page=40, verdict="KEEP / REFINE",
    set={"start.elbow": [50, 100]},
    cues=["Start elbow about 50 to 100, shoulder 150 to 180, hip 155 to 180, trunk 0 to 20; a slight stagger if the cable pull needs it.",
          "Rope from a low pulley behind, elbows near the head, arms extend without the ribs flaring; rope never through the head.",
          "Keep the pulley fixed and visible."])

C["hip-abduction"] = dict(page=41, verdict="REDRAW",
    set={"start.knee": [75, 115], "end.knee": [75, 115], "start.hip": [75, 115], "end.hip": [75, 115]},
    cues=["Seat hip and knee about 75 to 115, trunk -20 to +5; abduction about 25 to 45 each side as an adjustable pose target, not a required maximum.",
          "Padded levers on the outer knees or thighs, feet supported, pelvis against the pad.",
          "Open the thighs evenly, not by moving only the feet out.",
          "Measure femur abduction separately, in the transverse plane."],
    views="a front or overhead view to show the thighs opening")

C["dead-bug"] = dict(page=42, verdict="KEEP / REFINE",
    set={"end.hip_other": [80, 100], "end.knee_other": [80, 100]},
    cues=["Extended hip 150 to 180 only while the pelvis and ribs stay stable and the leg hovers clear of the floor; the other hip and knee about 90.",
          "Opposite arm overhead, opposite leg out; label the sides or use a camera that makes the pairing clear.",
          "Breathe out and keep comfortable low-back contact without arching; no hard lowering depth."],
    views="a camera (or labels) that makes the opposite arm and leg pairing clear")

C["single-arm-db-row"] = dict(page=43, verdict="KEEP / REFINE",
    set={"start.hip": [75, 115], "end.hip": [75, 115], "end.elbow": [60, 105]},
    cues=["Knee 75 to 110 applies to the kneeling leg only; support hip about 75 to 115, trunk 70 to 95, working elbow 60 to 105, upper arm 0 to 40 of extension.",
          "Hand under the shoulder, supporting knee under the hip, the other foot planted, pelvis square, no torso rotation.",
          "The dumbbell travels towards the hip and ribs, not a shrug."])

C["pike-push-up"] = dict(page=44, verdict="REDRAW",
    set={"end.elbow": [70, 105], "start.shoulder": [110, 180], "end.shoulder": [110, 180]},
    warn=["start.hip", "end.hip", "start.shoulder", "end.shoulder"],
    cues=["Feet closer (or hands or feet raised) so the hips stack more over the shoulders, a high inverted V.",
          "The head travels forward and down between or just ahead of the hands, never loaded on the crown.",
          "Forearms near vertical at the bottom, elbows about 30 to 60 degrees out, about 70 to 105 inside.",
          "Hip 55 to 110 and shoulder 110 to 180 are geometry only; stop short of the floor as needed."])

C["goblet-squat"] = dict(page=45, verdict="KEEP / REFINE",
    set={"end.ankle": [15, 45]},
    warn=["start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["Trunk about 10 to 40 and shin about 15 to 45.",
          "Dumbbell held vertically at the chest with both hands, elbows down, whole foot planted.",
          "The load alone is naturally in front: the fixed cm is replaced by a balanced body and load and a close-to-the-chest cue."],
    views="front view for the knee-to-toe line at depth")

C["forward-lunge"] = dict(page=46, verdict="REDRAW",
    set_frames={"middle": 12},
    set={"end.ankle": [0, 30], "end.knee_other": [70, 110]},
    warn=["end.knee", "end.hip", "end.ankle", "end.trunk", "end.knee_other"],
    cues=["Reverse lunge (the display title): the rear leg steps back, shown by a middle still.",
          "Front knee about 60 to 105, hip 70 to 115, shin 0 to 30, lean about 0 to 25 and rear knee about 70 to 110 are descriptive.",
          "Front foot flat; the rear knee near the floor if comfortable, no forced depth."])

C["single-leg-db-calf-raise"] = dict(page=47, verdict="KEEP / REFINE",
    cues=["Check the step contact and heel movement with the tibia-to-foot angle (about 15 to 25 of dorsiflexion and 25 to 35 of plantarflexion as targets if tolerated), not the shin.",
          "Support hand on a solid rail, the dumbbell in the free hand, the free leg off the step; no bouncing or ankle inversion.",
          "Show the whole figure and the hand grip at least once."])

C["db-overhead-tricep"] = dict(page=48, verdict="KEEP / REFINE",
    set={"end.elbow": [55, 100]},
    warn=["start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["Elbow about 55 to 100 when bent, stable overhead upper arms (150 to 180), neutral wrists and ribs, no forced depth.",
          "Both hands cup one dumbbell securely, clear of the back of the skull.",
          "Load over the midfoot in cm is not a strict rule: judge overall balance."])

C["diamond-push-up"] = dict(page=49, verdict="KEEP / REFINE",
    set={"end.elbow": [50, 100]},
    cues=["Elbow about 50 to 100 and upper arm 15 to 50 if the wrists are comfortable; hands narrower, under the chest (a thumb and index diamond is optional).",
          "Forearms stable, elbows track back or diagonally, the chest comes towards the hands; no finger contact required, no extreme elbow tuck."])

C["dumbbell-row"] = dict(page=50, verdict="KEEP / REFINE",
    set={"start.knee": [140, 175], "end.knee": [140, 175], "start.hip": [75, 135], "end.hip": [75, 135], "end.shoulder": [0, 40]},
    warn=["start.load_fwd_cm"],
    cues=["Trunk about 45 to 85, knee about 140 to 175 and hip about 75 to 135 go together.",
          "Arms hang straight down, then pull towards the lower ribs; torso still.",
          "Top shoulder about 0 to 40 of extension; the load over the midfoot is not judged on its own.",
          "No shrugging, no big lower-back movement."])

C["rear-delt-fly"] = dict(page=51, verdict="KEEP / REFINE",
    set={"start.trunk": [45, 90], "end.trunk": [45, 90], "start.hip": [75, 125], "end.hip": [75, 125],
         "start.knee": [145, 175], "end.knee": [145, 175]},
    cues=["Trunk about 45 to 90, hip 75 to 125, knee 145 to 175; the starting shoulder follows the lean.",
          "Top: upper arms roughly in the scapular plane, about 75 to 100, slight elbow bend.",
          "No swinging, no raising above a comfortable shoulder line, neck neutral."],
    views="front or overhead view to verify symmetry")

C["hamstring-walkout"] = dict(page=52, verdict="REDRAW",
    sym_warn=["middle"],   # the middle still is one heel stepping: asymmetric by design (page 52)
    set_frames={"middle": 54},
    warn=["start.trunk", "end.trunk"],
    cues=["Start in a bridge, feet planted, hips lifted; then small alternating heel steps away, hips kept up and controlled.",
          "Show one asymmetrical step in the middle (arrows are not part of the flat style).",
          "End knees about 145 to 175, hip about 150 to 180 only while the pelvis stays off the floor; trunk is geometry only.",
          "Shorten the distance if the hips sag, then walk back."])

C["thruster-db"] = dict(page=53, verdict="KEEP / REFINE",
    set={"middle.hip": [40, 90], "middle.knee": [45, 95], "middle.ankle": [15, 45], "start.elbow": [20, 70]},
    cues=["Squat hip about 40 to 90, knee about 45 to 95, trunk about 15 to 45 and shin about 15 to 45.",
          "Rack elbow about 20 to 70 and shoulder about 10 to 70, by where the dumbbells sit; dumbbells supported near the shoulders.",
          "Squat, then drive the hips and knees and carry the momentum into the press: never press from the bottom, never hyperextend."])

C["chest-supported-row"] = dict(page=54, verdict="KEEP / REFINE",
    set={"end.elbow": [60, 115]},
    cues=["End elbow 60 to 115, shoulder about 0 to 45 of extension, start shoulder 35 to 70 by the bench.",
          "Chest stays on the incline pad, feet anchored; full reach without rounding; pull towards the ribs rather than the hips; neck neutral."])

C["db-pullover"] = dict(page=55, verdict="REDRAW",
    set={"end.shoulder": [135, 180]},
    cues=["Elbow 150 to 178 and fixed, top shoulder 80 to 100, end about 135 to 180 only as mobility allows; feet flat, hip 145 to 180.",
          "The dumbbell held securely with both hands, ending slightly above the bench line if needed; ribs down, no lumbar arch, no shoulder pain; 180 is never forced.",
          "The dumbbell never clips the head."])

C["reverse-lunge"] = dict(page=56, verdict="KEEP / REFINE",
    set={"end.trunk": [0, 25], "end.ankle": [0, 30], "end.knee_other": [70, 110]},
    warn=["end.knee_other"],
    cues=["Trunk 0 to 25, shin 0 to 30 and rear knee about 70 to 110 are descriptive.",
          "A step-back marker or transition; dumbbells close to the sides; upright controlled torso, front foot flat.",
          "Natural forward knee travel over the toes and variable depth are fine."])

C["sliding-leg-curl"] = dict(page=57, verdict="REDRAW",
    set={"end.knee": [60, 105]},
    warn=["start.trunk", "end.trunk"],
    cues=["Legs nearly straight, the pelvis held slightly off the floor, heels on visible sliders, toes up as practical.",
          "Curl the heels towards the hips, keep the hips extended without a big arch; end knee about 60 to 105; trunk depends on the foot distance.",
          "A controlled return, never dropping the pelvis between frames."])

C["lying-leg-curl"] = dict(page=58, verdict="KEEP / REFINE",
    cues=["Trunk 80 to 110 and hip 145 to 180 if the pad supports the pelvis.",
          "Knee in line with the machine pivot, roller just above the heel or ankle; start from a comfortable extension; curl smoothly towards the glutes without lifting the hips.",
          "Head neutral, handles gripped; no forced end knee angle."])

C["pec-deck-fly"] = dict(page=59, verdict="REDRAW",
    cues=["A handle-type pec deck, the hands on the handles throughout, joints below or level with shoulder height.",
          "Elbow 140 to 175 and fixed, shoulders about 70 to 100; measure horizontal abduction and adduction from the front or above.",
          "Open only to a comfortable stretch; pelvis and back supported; no shrugging or forced reach back."],
    views="front or overhead view for horizontal abduction and adduction")

C["leg-extension"] = dict(page=60, verdict="KEEP / REFINE",
    set={"end.knee": [160, 180]},
    warn=["start.hip", "end.hip", "start.trunk", "end.trunk"],
    cues=["Knee about 75 to 100 at the start and about 160 to 180 at the end, comfortably; hip 90 to 120 and trunk -20 to 0 depend on the machine.",
          "Machine pivot in line with the knee, the lower pad just above the ankle, thighs anchored; no kicking or forced hyperextension; adjustable seat and range."])

C["leg-curl"] = dict(page=61, verdict="KEEP / REFINE",
    set={"end.knee": [50, 100]},
    warn=["start.hip", "end.hip", "start.trunk", "end.trunk"],
    cues=["Start about 155 to 180, end about 50 to 100 as comfortable; trunk -20 to 0 and hip about 80 to 110 are machine geometry.",
          "Thigh restraint above the knee, knee in line with the pivot, roller behind the lower calf, back against the seat, no hip lift."])

C["db-chest-fly"] = dict(page=62, verdict="KEEP / REFINE",
    set={"start.elbow": [145, 175], "end.elbow": [145, 175]},
    cues=["Elbow 145 to 175 and fixed; start with the arms vertical over the chest.",
          "End: arms out in controlled horizontal abduction, the weights about chest height or slightly above; shoulder comfort limits depth.",
          "Check the angle against the torso and the horizontal from above or the front and from the side; no pressing by bending the elbows."],
    views="front or overhead and side views for the angle to the torso and the horizontal")

C["hanging-knee-raise"] = dict(page=63, verdict="KEEP / REFINE",
    set={"end.hip": [40, 100]},
    warn=["end.hip", "end.trunk"],
    cues=["Trunk -30 to +5 and hip about 40 to 100 are descriptive; knees about 45 to 100.",
          "A visible gentle posterior pelvic tilt near the top (knees towards the ribs); no swing, elbows straight, feet clear of the floor.",
          "Do not force how much the lower back flexes."],
    views="a view that shows the pelvis and the grip")

C["incline-db-curl"] = dict(page=64, verdict="KEEP / REFINE",
    set={"end.elbow": [25, 75]},
    warn=["start.hip", "end.hip", "start.knee", "end.knee"],
    cues=["Shoulder extension about 25 to 55 at the start; the upper arm stays behind the torso, a small change (about 10 to 15) is fine.",
          "Top elbow about 25 to 75; seated hip 110 to 140 and knee 75 to 110 are geometry.",
          "Supinated grip, controlled stretch, no shoulder swing or elbow discomfort."])

C["pallof-press"] = dict(page=65, verdict="KEEP / REFINE",
    set={"start.elbow": [35, 90]},
    cues=["Start elbow about 35 to 90, end about 160 to 180; shoulders about 5 to 45, then about 75 to 100; knees 155 or more.",
          "Cable at sternum height, side-on, hands press straight forward from the chest, hips and ribs square.",
          "Check facing and rotation from above; demonstrate both sides."],
    views="overhead view for facing and rotation")

C["cable-seated-row"] = dict(page=66, verdict="KEEP / REFINE",
    set={"start.hip": [70, 115], "end.hip": [70, 115], "end.elbow": [50, 105]},
    cues=["Start trunk -5 to +20, end -10 to +5; hips about 70 to 115; elbow 50 to 105; upper arm 0 to 45 of extension.",
          "Feet secure, knees soft; reach with the shoulder blades forward without lower-back rounding; pull to the lower ribs; no rocking.",
          "Footplates clearly distinct from the base."])

C["lying-triceps-extension"] = dict(page=67, verdict="REDRAW",
    set={"end.elbow": [35, 90]},
    warn=["start.knee", "end.knee"],
    cues=["Lighter, smaller plates or a clearly visible EZ bar.",
          "Lower the bar behind the forehead or crown with safe clearance; upper arms fairly fixed or slightly tilted back; wrists neutral.",
          "Bottom elbow about 35 to 90, shoulder about 80 to 115; knee about 70 to 110 is geometry.",
          "Head on the bench, the bar never touching it; a controlled setup."])

C["plank"] = dict(page=68, verdict="KEEP / REFINE",
    warn=["start.trunk", "end.trunk", "start.shoulder", "end.shoulder"],
    cues=["Trunk 72 to 88 and shoulder 70 to 100 are geometry; elbows under the shoulders at about 90.",
          "Head neutral, ribs down, glutes braced, no sag or hip spike, normal breathing.",
          "Show one hold image or a labelled timed hold, not a repetition."])

C["chin-up"] = dict(page=69, verdict="KEEP / REFINE",
    set={"end.elbow": [25, 85], "end.shoulder": [5, 60]},
    cues=["Bottom elbow 165 to 180, top about 25 to 85, shoulder 5 to 60; torso lean up to 20 if controlled.",
          "A clear supinated shoulder-width grip, chin over the bar without neck extension, shoulders move naturally, no swing, feet off the floor."])

C["hammer-curl"] = dict(page=70, verdict="KEEP / REFINE",
    set={"end.elbow": [25, 70], "end.shoulder": [0, 25]},
    warn=["start.load_fwd_cm"],
    cues=["Elbow about 25 to 70 and upper arm 0 to 25; the start load position is descriptive, not a cm cutoff.",
          "Palms facing in at both ends, wrists straight, upper arms steady; no body sway."])

C["reverse-curl"] = dict(page=71, verdict="KEEP / REFINE",
    set={"end.elbow": [30, 75]},
    warn=["start.load_fwd_cm", "end.load_fwd_cm"],
    cues=["End elbow about 30 to 75; no universal load distance.",
          "Pronated grip, thumbs wrapped, wrists neutral, elbows near the sides; the bar from in front of the thighs towards the shoulders without torso swing.",
          "Smaller plates or a camera that shows the overhand grip."])

C["rope-tricep-pushdown"] = dict(page=72, verdict="KEEP / REFINE",
    set={"start.elbow": [65, 110], "end.elbow": [160, 180], "end.shoulder": [0, 25],
         "start.trunk": [0, 15], "end.trunk": [0, 15], "start.hip": [155, 180], "end.hip": [155, 180]},
    cues=["Start elbow about 65 to 110, end 160 to 180 without forced lockout; shoulder 0 to 25, trunk 0 to 15, hips 155 to 180.",
          "Elbows stay by the ribs; the hands part slightly at the bottom if the rope allows; wrists neutral; no upper-arm swing.",
          "A fixed high pulley."],
    views="three-quarter view to show the rope separating")


def rules_block(text):
    m = re.search(r"```pose-rules\n(.*?)\n```", text, re.S)
    return m, json.loads(m.group(1))


def base_rules(clip):
    text = subprocess.run(["git", "show", f"{BASE}:docs/exercise-animation-illustrated/specs/{clip}.md"],
                          cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return rules_block(text)[1]


def fmt(r):
    return "not set" if r is None else f"{r[0]} to {r[1]}"


def new_rules(clip, old):
    e = C[clip]
    r = json.loads(json.dumps(old))
    for k, v in e.get("set", {}).items():
        ph, j = k.split(".")
        r.setdefault(ph, {})[j] = v
    adv = {}
    for k in e.get("warn", []):
        ph, j = k.split(".")
        adv.setdefault(ph, []).append(j)
    for ph, js in adv.items():
        r[ph]["advisory"] = sorted(set(js))
    if e.get("standing_off"):
        for ph in ("start", "middle", "end"):
            if isinstance(r.get(ph), dict):
                r[ph].pop("standing", None)
    if e.get("one_sided"):
        r["symmetric"] = False
        r["sides"] = e["one_sided"]
    if e.get("set_frames"):
        # A middle still the review asks for, from a frame the clip already has (no new view).
        r.setdefault("frames", {}).update(e["set_frames"])
    if e.get("frame_warn"):
        r["frame_warnings"] = e["frame_warn"]
    if e.get("frame_drop"):
        r["frame_dropped"] = e["frame_drop"]
    if e.get("sym_tol"):
        r["symmetry_tol"] = e["sym_tol"]
    if e.get("sym_warn"):
        r["symmetry_advisory"] = e["sym_warn"]
    r["coach_review"] = {"date": DATE, "file": PDF, "page": e["page"], "verdict": e["verdict"],
                         "note": "internal production review, not a clinical or professional sign-off"}
    return r


def dump(r):
    """The pose-rules block in the specs' layout: one key per line, phases on one line."""
    lines = ["{"]
    items = list(r.items())
    for i, (k, v) in enumerate(items):
        comma = "," if i < len(items) - 1 else ""
        lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}{comma}")
    lines.append("}")
    return "\n".join(lines)


def section(clip):
    e = C[clip]
    out = [f"## Coach review, {DATE} (page {e['page']}, {e['verdict']})", "",
           f"From `{PDF}`, an internal production review: not a clinical or professional sign-off. Where this section "
           "differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.",
           ""]
    out += [f"- {c}" for c in e["cues"]]
    if e.get("view_done"):
        out += ["", f"View changed for launch (Yusuf, 21 December 2026): {e['view_done']}."]
    elif e.get("views"):
        out += ["", f"View asked for, after launch (Yusuf, 21 December 2026): {e['views']}."]
    return "\n".join(out) + "\n"


# KEEP / REFINE refinements not applied in this pass: each needs a drawing change, a new measure or a new label, not
# a range or cue (21 December 2026).
SKIPPED = {
    "lateral-raise": "lift slightly forward of the frontal plane: a new arm path; the front camera cannot show it either",
    "calf-raise": "measure the ankle as the foot against the tibia: a new measure in pose_metrics",
    "single-leg-db-calf-raise": "the foot-to-tibia measure (new), and showing the whole figure and hand grip (a framing change)",
    "dead-bug": "labels or a camera that shows the opposite arm and leg pairing (a new view or labels)",
    "reverse-lunge": "a step-back marker or transition still",
    "cable-seated-row": "footplates drawn distinct from the base: new machine geometry",
    "plank": "one hold image or a labelled timed hold: a layout change in the app",
    "reverse-curl": "smaller plates or a camera that shows the overhand grip",
    "hanging-knee-raise": "a visible posterior pelvic tilt near the top: a new pose",
    "incline-dumbbell-press": "true flare measured apart from the sagittal angle: a new measure",
    "db-chest-fly": "the angle to the torso measured from above or the front: a new measure and view",
    "pallof-press": "both sides demonstrated: a mirrored clip",
    "rope-tricep-pushdown": "the rope ends parting at the bottom: a new rope model",
}


def report():
    """The 21 December 2026 section of COACH_REVIEW.md."""
    from collections import Counter
    n = Counter(e["verdict"] for e in C.values())
    out = [f"## Coach review, {DATE}", "",
           f"From `{PDF}` (72 pages, all 69 exercises). Its footer says it is an internal production review, not a "
           "clinical or professional sign-off, and nothing here claims otherwise. Its verdicts are copied as given: "
           + ", ".join(f"{v} {k}" for k, v in sorted(n.items())) + ".", "",
           "Each spec has a section with the page's corrections, and its `pose-rules` block carries the new ranges. "
           "Ranges the review calls advisory, descriptive or geometry only are warnings now: measured and reported, "
           "never a failure. Pictures of the changed exercises, before and after, are in `coach-review/`.", "",
           "### Ranges and checks, old and new", "", table(), "",
           "### Views asked for", "",
           "Yusuf, 21 December 2026: the hanging leg raise's camera changes for launch, so the frame's upright no "
           "longer hides the body. No other new views for launch: the rest are after launch.", ""]
    for clip, e in sorted(C.items(), key=lambda kv: kv[1]["page"]):
        if e.get("view_done"):
            out.append(f"- Changed for launch: `{clip}` (page {e['page']}): {e['view_done']}.")
    later = [(clip, e) for clip, e in sorted(C.items(), key=lambda kv: kv[1]["page"]) if e.get("views") and not e.get("view_done")]
    out += ["", f"After launch ({len(later)}):", "", "| Exercise | Page | View asked for |", "| --- | --- | --- |"]
    for clip, e in later:
        out.append(f"| `{clip}` | {e['page']} | {e['views']} |")
    out += ["", "### Refinements skipped (KEEP / REFINE)", "",
            "The ranges and cues of all 29 KEEP / REFINE exercises are applied. These parts were not, because each "
            "needs more than a range or a cue:", "", "| Exercise | Page | Skipped, and why |", "| --- | --- | --- |"]
    for clip, why in SKIPPED.items():
        out.append(f"| `{clip}` | {C[clip]['page']} | {why} |")
    return "\n".join(out) + "\n"


def apply():
    for clip in C:
        p = os.path.join(ROOT, "specs", f"{clip}.md")
        text = open(p).read()
        old = base_rules(clip)
        m, _ = rules_block(text)
        text = text[:m.start(1)] + dump(new_rules(clip, old)) + text[m.end(1):]
        text = re.sub(rf"\n## Coach review, {DATE}.*?(?=\n## |\Z)", "\n", text, flags=re.S)
        anchor = "\n## Independent review"
        sec = section(clip)
        if anchor in text:
            text = text.replace(anchor, "\n" + sec + anchor, 1)
        else:
            text = text.rstrip("\n") + "\n\n" + sec
        text = re.sub(r"\n{3,}", "\n\n", text)
        open(p, "w").write(text)
    print(f"applied {len(C)} specs")


def table_rows():
    rows = []
    for clip, e in sorted(C.items(), key=lambda kv: kv[1]["page"]):
        old = base_rules(clip)
        new = new_rules(clip, old)
        changed = []
        for ph in ("start", "middle", "end"):
            o, n = old.get(ph) or {}, new.get(ph) or {}
            if not isinstance(n, dict):
                continue
            for j in sorted(set(o) | set(n)):
                if j in ("spine", "standing", "advisory"):
                    continue
                ov, nv = o.get(j), n.get(j)
                adv = j in n.get("advisory", [])
                if ov != nv or adv:
                    changed.append((f"{ph} {j}", fmt(ov), fmt(nv) + (" (warning only)" if adv else "")))
            if o.get("standing") and not n.get("standing"):
                changed.append((f"{ph} standing rule", "knee and hip at least 170", "spec's own ranges"))
        for name, (ov, nv) in e.get("frame_code", {}).items():
            changed.append((f"check: {name}", ov, nv))
        for name in e.get("frame_warn", []):
            if name not in e.get("frame_code", {}) and not any(name.startswith(k) or k.startswith(name) for k in e.get("frame_code", {})):
                changed.append((f"check: {name}", "pass/fail", "warning only"))
        if old.get("symmetric") != new.get("symmetric"):
            changed.append(("left and right alike", str(old.get("symmetric")), f"{new.get('symmetric')} (one arm: {new.get('sides')})"))
        for j, t in e.get("symmetry_tol", {}).items():
            changed.append((f"left and right alike, {j}", "at most 5", f"at most {t}"))
        for ph in e.get("sym_warn", []):
            changed.append((f"{ph} left and right alike", "pass/fail", "warning only"))
        if not changed:
            changed.append(("(no range change)", "", ""))
        for c in changed:
            rows.append((clip, e["page"], e["verdict"]) + c)
    return rows


def table():
    lines = ["| Exercise (spec) | Page | Verdict | Range | Old | New |", "| --- | --- | --- | --- | --- | --- |"]
    last = None
    for clip, page, verdict, what, o, n in table_rows():
        first = clip != last
        lines.append(f"| {('`' + clip + '`') if first else ''} | {page if first else ''} | {verdict if first else ''} | {what} | {o} | {n} |")
        last = clip
    return "\n".join(lines)


if __name__ == "__main__":
    {"apply": apply, "table": lambda: print(table())}[sys.argv[1]]()
