// Text put together for a screen reader, or shown in lines a screen reader reads as one: each piece ends as a
// sentence, and a line break always has a space before it, so VoiceOver pauses there (“sleep. Coming soon”, never
// “sleep.Coming soon”). The words themselves come from the language files.
import { t } from "./i18n.ts";

/** Already ends a sentence: a full stop, “?”, “!” or “…”, or another script’s own (؟ 。 ？ ！ । ۔ and more), with any closing quote or bracket after it. */
const ENDED = /[.!?\u2026\u061F\u3002\uFF01\uFF1F\uFF0E\u0964\u0965\u1362\u06D4\u104B\u0589][\u201D\u2019"\u00BB\u300D\u300F)\]]*$/u;

/** The text as a sentence: “See you at 6.”, but “Coming tonight?” and “Done!” keep their own ending. */
export function asSentence(text: string): string {
  const own = text.trimEnd();
  if (own === "" || ENDED.test(own)) return own;
  return t("common:spoken.sentence", { text: own });
}

/**
 * Lines shown one under another (a description and its status, a body and the numbers to call): a space before each
 * break, which is not drawn, so a screen reader pauses between them. `blank` leaves an empty line between.
 */
export function stackLines(lines: ReadonlyArray<string>, blank = false): string {
  return lines.map((line) => line.trimEnd()).filter((line) => line !== "").join(blank ? " \n\n" : " \n");
}

/** Pieces read as one label (a title, then its detail): each but the last ends as a sentence once, then a space. */
export function spokenLine(...pieces: ReadonlyArray<string | null | undefined>): string {
  const kept = pieces.map((piece) => (piece ?? "").trim()).filter((piece) => piece !== "");
  return kept.map((piece, i) => (i < kept.length - 1 ? asSentence(piece) : piece)).join(" ");
}
