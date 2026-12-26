// The pictures the exercise sheet's figure can show, by asset key (`<clip>-<body>-<position>-<scheme>`, figureAssetKey in
// core). Empty: no figure is approved yet, so every sheet shows its placeholder.
//
// When the owner's figures land (PR #74), this is one of the two places that change: it becomes that PR's image map
// (`FIGURE_IMAGES` in src/lib/exercise-figure-images.ts), and core's APPROVED_FIGURES becomes its EXERCISE_FIGURES. The
// sheet then draws the stills with no other change.
export const SHEET_FIGURE_IMAGES: Readonly<Record<string, number>> = {};

/** Whether the app has the picture for a key: an approved still with no picture shows the placeholder, never a broken image. */
export const hasSheetFigureImage = (key: string): boolean => Object.hasOwn(SHEET_FIGURE_IMAGES, key);
