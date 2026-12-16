"""Match our 215 exercises against MoveKit's published exercise names (sources/movekit-library.txt, 673 of its 697
names: page 4 of the catalogue could not be read). Automatic name matching, then verdicts set by hand below.
  same   the same exercise, maybe worded differently
  close  a near variant (other kit, grip, stance or machine) that could stand in
  none   no match in the names we have
Writes out/library-match.tsv and prints the totals. Usage: python3 tools/library_match.py
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ours = [l.rstrip("\n").split("\t") for l in open(os.path.join(ROOT, "sources", "our-exercises.tsv")) if "\t" in l]
mk = [l.strip() for l in open(os.path.join(ROOT, "sources", "movekit-library.txt")) if l.strip()]
SYN = {"db": "dumbbell", "bb": "barbell", "kb": "kettlebell", "ups": "up", "rdl": "romanian deadlift", "dumbbells": "dumbbell"}
STOP = {"the", "a", "with", "on", "of", "and", "to", "exercise", "variation"}


def norm(s):
    s = s.lower().replace("-", " ").replace("’", "'")
    s = re.sub(r"\(.*?\)", "", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    out = set()
    for w in s.split():
        for x in SYN.get(w, w).split():
            if x.endswith("s") and len(x) > 3 and not x.endswith("ss"):
                x = x[:-1]
            if x not in STOP:
                out.add(x)
    return out


MKN = [(m, norm(m)) for m in mk]


def best(name):
    a = norm(name)
    top = (0.0, None)
    for m, b in MKN:
        j = len(a & b) / len(a | b) if a | b else 0
        if a <= b:
            j = max(j, 0.8 if len(b) - len(a) <= 1 else 0.6)
        if j > top[0]:
            top = (j, m)
    return top


# Hand verdicts, judged from the automatic list.
FIX = {"barbell-row": "Barbell Bent Over Row", "back-squat": "Barbell Squat", "conv-deadlift": "Barbell Deadlift",
       "chair-split-squat": "Bulgarian Split Squat", "row-distance": "Steady-State Rowing Machine",
       "row-calories": "Steady-State Rowing Machine", "db-bicep-curl": "Dumbbell Curl"}
CLOSE = set("""low-to-high-fly sport-swim run-minutes run-distance row-distance row-calories reverse-lunge power-clean machine-row
kb-floor-press hammer-curl ez-bar-curl db-rdl cable-lateral-raise cable-chest-fly bw-reverse-lunge bike-calories weighted-push-up
table-row floor-press-db bw-split-squat bw-single-leg-rdl box-squat box-jump-over band-pulldown sport-walk sport-ride
machine-shoulder-press leg-press db-bent-over-row curtsy-lunge preacher-curl nordic-negative landmine-press cable-tricep-pushdown
cable-glute-kickback band-shoulder-dislocate ankle-knee-to-wall thoracic-open-book swim-minutes sport-run cat-cow chest-dip
cable-woodchop front-plank couch-stretch run-z2 walk-minutes worlds-greatest-stretch ab-wheel-rollout zone2-bike
assault-bike-intervals ride-minutes run-thresh ski-erg""".split())
NONE = set("""plyo-push-up diamond-push-up burpee-broad-jump meadows-row kb-overhead-press sliding-leg-curl push-press overhead-carry
leg-extension incline-machine-press band-tricep-pushdown band-pull-apart band-chest-press""".split())
SAME = set("""rowing-erg row-minutes db-snatch back-squat towel-door-row rope-tricep-pushdown farmers-carry-distance cable-bicep-curl
conv-deadlift burpee-reps bicycle-crunch chair-split-squat arnold-press band-bicep-curl band-pallof-press band-row bb-bicep-curl
bench-dip db-bicep-curl inverted-row glute-bridge seal-row sissy-squat sled-push-distance sled-pull-distance barbell-row""".split())

rows, count = [], {"same": 0, "close": 0, "none": 0}
for ex_id, name in ours:
    score, match = best(name)
    match = FIX.get(ex_id, match)
    v = "close" if ex_id in CLOSE else "none" if ex_id in NONE else "same" if ex_id in SAME or score >= 0.75 else "none"
    count[v] += 1
    rows.append(f"{ex_id}\t{name}\t{v}\t{match if v != 'none' else ''}")
with open(os.path.join(ROOT, "out", "library-match.tsv"), "w") as fh:
    fh.write("id\tname\tmovekit\tmovekit_name\n" + "\n".join(rows) + "\n")
print(count)
