"""The muscle-map figures in batches by equipment, so related exercises stay consistent (December 2026)."""
BATCHES = {
    "pilot": ["back-squat", "bench-press", "romanian-deadlift", "push-up", "lateral-raise", "lat-pulldown"],
    "1-barbell-and-bench": ["deadlift", "trap-bar-deadlift", "barbell-row", "hip-thrust", "overhead-press", "close-grip-bench",
                            "lying-triceps-extension", "barbell-shrug", "barbell-curl", "reverse-curl", "dumbbell-bench-press",
                            "incline-dumbbell-press", "seated-dumbbell-press", "db-chest-fly", "db-pullover",
                            "chest-supported-row", "incline-db-curl"],
    "2-dumbbell-standing": ["dumbbell-rdl", "single-leg-rdl", "goblet-squat", "reverse-lunge", "split-squat", "thruster-db",
                            "single-leg-db-calf-raise", "dumbbell-row", "single-arm-db-row", "rear-delt-fly", "front-raise",
                            "dumbbell-curl", "hammer-curl", "db-overhead-tricep"],
    "3-cables-and-machines": ["cable-seated-row", "face-pull", "cable-chest-fly", "cable-crunch", "overhead-cable-ext",
                              "rope-tricep-pushdown", "pallof-press", "pec-deck-fly", "leg-extension", "leg-curl",
                              "lying-leg-curl", "hip-abduction", "hack-squat", "calf-raise"],
    "4-floor-bodyweight": ["incline-push-up", "decline-push-up", "diamond-push-up", "pike-push-up", "plank", "dead-bug",
                           "glute-bridge", "single-leg-bridge", "hamstring-walkout", "sliding-leg-curl",
                           "prone-back-extension", "reverse-snow-angel", "prone-ytw-raise"],
    "5-squats-bars-and-bands": ["bodyweight-squat", "bw-reverse-lunge", "chair-split-squat", "bw-single-leg-rdl", "bench-dip",
                                "neutral-grip-pull-up", "chin-up", "weighted-pull-up", "hanging-knee-raise",
                                "hanging-leg-raise", "band-row", "band-pull-apart"],
}


def folder(batch):
    return "figure-pilot" if batch == "pilot" else "figures/" + batch
