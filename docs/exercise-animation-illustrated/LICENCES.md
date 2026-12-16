# Licences

**These are the placeholder characters** (`tools/make_bodies.py`), used only to build and test the pipeline. They
will be replaced by commissioned models (README.md); record those models’ licence and the commission terms here
when they arrive.

Every placeholder asset is CC0 (public domain dedication): free for commercial use, no attribution needed, no
share-alike. Each licence below was read from the asset’s own file or pack index (16 December 2026). Nothing from a
paid library or another illustrator’s artwork is used, and the reference sheets were not traced: they were used by
eye to pick colours, garment lengths and builds.

## Placeholder characters

| Asset | Used for | Author | Licence | Where it says so |
| --- | --- | --- | --- | --- |
| MakeHuman base mesh and body shape targets | Both bodies | MakeHuman team (Data Collection AB) | CC0 | File header: “explicitly released as CC0 in september 2020” |
| `game_engine` rig and its weights | The skeleton both bodies are posed with | MakeHuman team | CC0 | File header |
| Eyes `high-poly`, eyebrows `eyebrow001` and `eyebrow010` | Faces | MakeHuman team | CC0 | `.mhclo` headers |
| Hair `short01` (male), `ponytail01` (female) | Hair, merged into one solid shape; the ponytail shortened | MakeHuman team | CC0 | `.mhclo` headers |
| `male_casualsuit04` | Male crew-neck T-shirt (the jeans are cut off) | MakeHuman team | CC0 | `.mhclo` header |
| `male_casualsuit02` | Female long-sleeve top (the jeans are cut off; the stand collar and zip line are added in `tools/make_bodies.py`) | MakeHuman team | CC0 | `.mhclo` header |
| `toigo_wool_pants` | Both pairs of shorts: cut at mid-thigh and loosened | Margaret Toigo (“MRT”) | CC0 | `.mhclo` header (“license CC0”), `packs/pants01.json` |
| `shoes06` | Trainers and crew socks, both bodies | MakeHuman team | CC0 | `.mhclo` header |

The garments keep their shape only. Every surface is one flat colour with one shade tone (`tools/illustrated.py`),
so no print, logo or fabric pattern from a source texture can show. The eye texture only decides which parts are
iris and which are white. The barbell, plates and pull-up rig are plain shapes made in code.

Asset packs (checked by SHA-256 in `../exercise-animation-3d-pilot/tools/setup.sh`):

- MakeHuman system assets: <https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip>
- pants01: <https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip>
- Pack index: <http://static.makehumancommunity.org/assets/assetpacks.html>

## Reference sheets

`reference/male-sheet.webp` and `reference/female-sheet.webp` are the character design sheets supplied for this
work. They are the target for the look and are kept here for comparison only; nothing in the clips is copied from
them.

## Tools (not in the clips)

| Tool | Licence | Effect on our output |
| --- | --- | --- |
| [Blender 5.3.1](https://www.blender.org/about/license/) (EEVEE, Freestyle) | GPL-2.0-or-later | None. Blender’s licence covers the program, not what you make with it. |
| [MPFB 2.0.18](https://extensions.blender.org/add-ons/mpfb/) (MakeHuman for Blender) | GPL-3.0-or-later | None expected: it builds the bodies from the CC0 data above, and none of its code is in the output. Worth a lawyer’s glance before shipping. |
| libwebp (`img2webp`) | BSD-3-Clause | None. Used to encode. |
| ffmpeg | LGPL/GPL | None. Used to scale and encode the review grids. |

## If this goes into the app

- Add a line to `apps/mobile/THIRD_PARTY_NOTICES.md` anyway: CC0 needs no credit, but naming MakeHuman and the
  authors above is good practice and costs nothing.
