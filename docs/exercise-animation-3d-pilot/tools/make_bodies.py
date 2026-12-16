# Builds the two bodies with MPFB (MakeHuman for Blender) from CC0 assets and saves each to build/<body>.blend.
#
#   blender -b --factory-startup -P tools/make_bodies.py
#
# Needs MPFB 2.0.18 installed and the CC0 asset packs unpacked into MPFB's user data (tools/setup.sh does both).
# Every texture on the clothes is replaced with one plain colour in tools/pilot3d.py (set_materials), so nothing printed can show.
import importlib
import os
import sys

import addon_utils
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "..", "build")

PKG = next(m.__name__ for m in addon_utils.modules() if m.__name__.endswith(".mpfb"))
addon_utils.enable(PKG, default_set=True)
svc = lambda name: importlib.import_module(f"{PKG}.services.{name}")
HumanService = svc("humanservice").HumanService
LocationService = svc("locationservice").LocationService
DATA = LocationService.get_user_data()

# Athletic builds. MPFB macros run 0 to 1; 0.5 is the average adult.
BODIES = {
    "male": {
        "macros": {"gender": 1.0, "age": 0.5, "muscle": 0.78, "weight": 0.42, "proportions": 0.8, "height": 0.55,
                   "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.2, "caucasian": 0.3, "african": 0.5}},
        "skin": "skins/young_african_male/young_african_male.mhmat",
        "assets": [
            ("Eyes", "eyes/high-poly/high-poly.mhclo"),
            ("Eyebrows", "eyebrows/eyebrow001/eyebrow001.mhclo"),
            ("Eyelashes", "eyelashes/eyelashes01/eyelashes01.mhclo"),
            ("Hair", "hair/short02/short02.mhclo"),
            ("Clothes", "clothes/elvs_crude_t-shirt_male/elvs_crude_t-shirt_male.mhclo"),
            ("Clothes", "clothes/cortu_jeans_shorts/cortu_jeans_shorts.mhclo"),
            ("Clothes", "clothes/shoes06/shoes06.mhclo"),
        ],
    },
    "female": {
        "macros": {"gender": 0.0, "age": 0.5, "muscle": 0.72, "weight": 0.40, "proportions": 0.8, "height": 0.5,
                   "cupsize": 0.45, "firmness": 0.6, "race": {"asian": 0.3, "caucasian": 0.5, "african": 0.2}},
        "skin": "skins/young_caucasian_female/young_caucasian_female.mhmat",
        "assets": [
            ("Eyes", "eyes/high-poly/high-poly.mhclo"),
            ("Eyebrows", "eyebrows/eyebrow010/eyebrow010.mhclo"),
            ("Eyelashes", "eyelashes/eyelashes02/eyelashes02.mhclo"),
            ("Hair", "hair/bob02/bob02.mhclo"),
            ("Clothes", "clothes/female_sportsuit01/female_sportsuit01.mhclo"),
            ("Clothes", "clothes/shoes06/shoes06.mhclo"),
        ],
    },
}


def build(name: str, spec: dict) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    basemesh = HumanService.create_human(macro_detail_dict=spec["macros"])
    basemesh.name = f"{name}.body"
    rig = HumanService.add_builtin_rig(basemesh, "game_engine")
    rig.name = f"{name}.rig"
    HumanService.set_character_skin(os.path.join(DATA, spec["skin"]), basemesh, skin_type="MAKESKIN")
    for kind, rel in spec["assets"]:
        path = os.path.join(DATA, rel)
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        HumanService.add_mhclo_asset(path, basemesh, asset_type=kind, subdiv_levels=0, material_type="MAKESKIN")
    os.makedirs(BUILD, exist_ok=True)
    out = os.path.join(BUILD, f"{name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out)
    objs = [o.name for o in bpy.data.objects]
    print("BUILT", name, out, objs)


only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(BODIES)
for n in only:
    build(n, BODIES[n])
