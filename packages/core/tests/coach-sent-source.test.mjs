// The consent list (aiSharedList) is checked against coachContextLines in coach.test.mjs. This test checks the other
// side: that the coach edge function gives the model member data only through coachContext and the request itself
// (what is typed or said, the recent chat, a meal photo). It reads the function's source, as analytics-gate.test.ts
// does, so a new message to the model with any other content fails here and is seen in review.
//
// What it cannot check: text sent for moderation (that is the member's own words or the model's reply), and the
// static prompts' wording (they hold no member data; coach-prompt.ts builds them from age alone).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "../../../supabase/functions/coach/index.ts"), "utf8");

// Every `content:` the function gives the model, exactly. A change to any of them needs this list (and the consent
// list) checked again.
const ALLOWED_CONTENT = [
  "`${coachSystemPrompt(who.age)}\\n\\n${context}`", // the static rules for this age group, then coachContext
  "m.body", // the recent chat, both sides (HISTORY_TURNS)
  "words.text", // what the member typed or said
  'kind === "meal" ? DESCRIBE_MEAL_PROMPT : DESCRIBE_WORKOUT_PROMPT', // static
  "PHOTO_MEAL_PROMPT", // static
  '[{ type: "text", text: "List the food and drink in this photo." }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${toBase64(stripped.bytes)}`, detail: "low" } }]', // the stripped meal photo
  '"Say OK."', // the health check, no member data
];

/** The expression after each `content:` up to the end of its object, keeping nested brackets. */
function contents(text) {
  const found = [];
  for (const match of text.matchAll(/\bcontent:\s*/g)) {
    let i = match.index + match[0].length;
    let depth = 0;
    let out = "";
    for (; i < text.length; i++) {
      const ch = text[i];
      if (depth === 0 && (ch === "}" || ch === ",")) break;
      if ("[({".includes(ch)) depth++;
      if ("])}".includes(ch)) depth--;
      out += ch;
    }
    found.push(out.trim());
  }
  return found;
}

describe("the coach function sends member data only through coachContext and the request", () => {
  test("every message to the model has known content", () => {
    const found = contents(source);
    expect(found.length).toBeGreaterThan(0);
    for (const c of found) expect(ALLOWED_CONTENT).toContain(c);
  });

  test("the member context is coachContext, made once, and the model messages are never added to", () => {
    expect(source.match(/const context = /g)).toHaveLength(1);
    expect(source).toMatch(/const context = coachContext\(\{/);
    expect(source).not.toMatch(/messages\.(push|unshift|splice)\(|messages\[\d*\]\s*=/);
  });
});
