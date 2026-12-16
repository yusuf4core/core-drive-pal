# Licences

Every asset in the clips is CC0 (public domain dedication): free for commercial use, no attribution needed, no
share-alike. Each licence below was read from the asset's own file or pack index after download (15 December
2026), not just from a web page. Nothing from a paid library is used.

## What ends up in the clips

| Asset | Used for | Author | Licence | Where it says so |
| --- | --- | --- | --- | --- |
| MakeHuman base mesh (`3dobjs/base.obj`) and body shape targets | Both bodies | MakeHuman team (Data Collection AB) | CC0 | File header: “explicitly released as CC0 in september 2020” |
| `game_engine` rig and its weights (`rigs/standard/weights.game_engine.json`) | The skeleton both bodies are posed with | MakeHuman team | CC0 | File header |
| Skin `young_african_male` | Male body | MakeHuman team | CC0 | `.mhmat` header |
| Skin `young_caucasian_female` | Female body | MakeHuman team | CC0 | `.mhmat` header |
| Eyes `high-poly`, eyebrows `eyebrow001` and `eyebrow010`, eyelashes `eyelashes01` and `eyelashes02` | Faces | MakeHuman team | CC0 | `.mhclo` headers |
| Hair `short02` (male), `bob02` (female) | Hair | MakeHuman team | CC0 | `.mhclo` headers |
| `elvs_crude_t-shirt_male` | Male T-shirt | Elvaerwyn (from Joel Palmius’s Crude T-shirt) | CC0 | `.mhclo` header (“license CC0”), `packs/shirts01.json`, [community page](http://www.makehumancommunity.org/node/1416) |
| `cortu_jeans_shorts` | Male shorts | Cortu | CC0 | `.mhclo` header (“Cortu Johnstone - CC0”), `packs/pants01.json`, [community page](http://www.makehumancommunity.org/node/2800) |
| `female_sportsuit01` | Female top and leggings | MakeHuman team | CC0 | `.mhclo` header |
| `shoes06` | Trainers, both bodies | MakeHuman team | CC0 | `.mhclo` header |

The clothes keep their shape only: every clothes texture is replaced with one flat colour (`set_materials` in
`tools/pilot3d.py`), so no print, logo or denim pattern from a source texture can show. The hair textures are
multiplied down to dark brown. The barbell, plates and pull-up rig are plain cylinders made in code.

Asset packs (all checked by SHA-256 in `tools/setup.sh`):

- MakeHuman system assets: <https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip>
- shirts01: <https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip>
- pants01: <https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip>
- Pack index: <http://static.makehumancommunity.org/assets/assetpacks.html>

## Tools (not in the clips)

| Tool | Licence | Effect on our output |
| --- | --- | --- |
| [Blender 5.3.1](https://www.blender.org/about/license/) | GPL-2.0-or-later | None. Blender’s licence covers the program, not what you make with it. |
| [MPFB 2.0.18](https://extensions.blender.org/add-ons/mpfb/) (MakeHuman for Blender) | GPL-3.0-or-later (`blender_manifest.toml`) | None expected. We run it to build the bodies, which are made from the CC0 data above; none of MPFB’s code is in the output. Worth a lawyer’s glance before shipping. |
| ffmpeg | LGPL/GPL | None. Used to encode. |

Our own scripts in `tools/` are part of this repo. They import MPFB only inside Blender, while building the bodies
(`make_bodies.py`); nothing from MPFB ships in the MP4s or GLBs.

## If this goes into the app

- Add a line to `apps/mobile/THIRD_PARTY_NOTICES.md` anyway: CC0 needs no credit, but naming MakeHuman and the
  authors above is good practice and costs nothing.
- Keep `tools/setup.sh`’s checksums with any new asset, and read its licence from the file, as above.
