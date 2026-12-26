# Licences

**The placeholder characters** (`tools/make_bodies.py`) were used to build and test the pipeline. They will be
replaced by commissioned models (README.md); record those models’ licence and the commission terms here when they
arrive. The Meshy characters on trial have their own section below. Their hands are the placeholder’s hands (CC0),
fitted on.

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

## Muscle-map figures (redesign, December 2026)

The pilot’s two bodies (`tools/figure_body.py`). No Meshy output is in them. STYLE_STUDY.md lists every source.

| Asset | Used for | Author | Licence | Where it says so |
| --- | --- | --- | --- | --- |
| MakeHuman base mesh, shape targets, `game_engine` rig and weights | Both bodies | MakeHuman team | CC0 | As above |
| `shoes06` | Shoes | MakeHuman team | CC0 | `.mhclo` header |
| react-native-body-highlighter 3.2.0 | The outlines of the muscle regions | Hicham Elabbassi | MIT | `apps/mobile/THIRD_PARTY_NOTICES.md` |

The MIT notice already ships with the app for the muscle map. Keep it for as long as either uses these shapes.

## Generated characters (Meshy)

The two characters on trial (`characters/meshy/`, git-ignored) were generated with [Meshy](https://www.meshy.ai) from
the reference sheets. The account had 1,100 monthly credits when the work began, which points to a paid plan (Pro is
listed at 1,000 a month, the free plan at 100). The plan’s name was not readable through the API: confirm it on the
account page, because the licence depends on it. Terms read on 17 December 2026 (the page says “Last Updated:
December 4, 2026”).

| Point | What the terms say | Where |
| --- | --- | --- |
| Ownership on a paid plan | The customer owns the output, as far as the law allows, and may keep it private. The pricing page lists the asset licence for Pro as private and customer owned, and calls it commercial-ready. No attribution is asked for. | [Terms of use](https://www.meshy.ai/terms-of-use), section 3.2; [pricing](https://www.meshy.ai/pricing) |
| Free plan, for comparison | Meshy owns the output and licenses it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): commercial use with credit to Meshy. Not what applies here, but it would if the plan lapsed before a model was made. | Section 3.2; pricing |
| Inputs | The customer warrants that they have the rights to what they upload. The inputs were the two reference sheets supplied for this work. | Sections 2.2 and 3.4 |
| Protection | The output may not qualify for intellectual property protection and may resemble other users’ output. | Section 7.2 |
| Training | Meshy may train on inputs and outputs of non-Enterprise customers unless agreed otherwise. Opt out by email to support@meshy.ai. Output may not be used to train a model that competes with Meshy. | Sections 2.9 and 2.6 |
| Storage | Output made through the API is deleted after three days on non-Enterprise plans. The downloaded files in `characters/meshy/` are the only copies to rely on. | Section 2.5 |
| Marks | AI identifiers or metadata in the output must not be removed. The pipeline does not strip any on purpose, but converting to `.blend` and rendering to WebP does not carry file metadata over. Worth a lawyer’s glance. | Section 2.4 |

Not confirmed from the page text: whether ownership survives the end of a subscription. Ask Meshy or a lawyer before
shipping. This table is a reading of the terms, not legal advice.

Other generators looked at and not used:

| Generator | Why not | Licence |
| --- | --- | --- |
| Rodin (Hyper3D) | Not signed in on this machine, and signing in or starting a trial was outside the brief. Nothing generated or downloaded. | Not read: nothing was used. |
| Hunyuan3D 2.0 (local) | Its licence, as read earlier in this work, does not cover the UK. Not installed. Check the current text before relying on this. | Tencent Hunyuan 3D community licence |
| TRELLIS (local) | Needs an NVIDIA (CUDA) card. This Mac has none. Not installed. | MIT, as published by Microsoft; not verified here |
| TripoSR (local) | Output too coarse for a face at this size. Not installed. | MIT, as published by Stability AI and Tripo; not verified here |

## Reference sheets

`reference/male-sheet.webp` and `reference/female-sheet.webp` are the character design sheets supplied for this
work. They are the target for the look and are kept here for comparison only; nothing in the clips is copied from
them.

The 4K sheets with T-pose, arms-up and hand panels (`reference/<body>_character_reference_4K.png`, 13 MB together)
are the inputs to `tools/meshy_reference.py`. They are git-ignored for their size, as are the panels cropped from them.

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
