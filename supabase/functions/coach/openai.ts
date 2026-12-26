// Calls to OpenAI for the coach and AI logging (describe a meal or workout, meal photos). The key is the
// OPENAI_COACH_API_KEY edge function secret, kept apart from the moderation key (OPENAI_API_KEY) so the two have their
// own limits and usage, and moderation keeps working if the coach's runs out. It lives nowhere else: the app never sees
// it. Without it the coach answers that it can't right now. Requests ask OpenAI not to store them (store: false).
//
// Test accounts (app_metadata test_data, set only by our scripts with the secret key) never reach OpenAI: their calls
// go to fakeOpenAi below, which answers in OpenAI's own request and response format. So test:functions runs every
// path of this function (consent, the cap, moderation, safety, plan changes, matching) for free and the same each time.

export const COACH_MODEL = Deno.env.get("OPENAI_COACH_MODEL") || "gpt-4.1-mini";
const URL = "https://api.openai.com/v1/chat/completions";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string | Array<Record<string, unknown>> };

const KEY = "OPENAI_COACH_API_KEY";

export const openAiConfigured = () => Boolean(Deno.env.get(KEY));

/** POSTs a chat completion, to OpenAI or, for test accounts, to the fake. */
export async function chatCompletion(body: Record<string, unknown>, opts: { fake: boolean; signal?: AbortSignal }): Promise<Response> {
  const request = { model: COACH_MODEL, store: false, ...body };
  if (opts.fake) return fakeOpenAi(request);
  const key = Deno.env.get(KEY);
  if (!key) return new Response(JSON.stringify({ error: { message: "No key" } }), { status: 503 });
  const res = await fetch(URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: opts.signal ?? AbortSignal.timeout(45_000),
  });
  // OpenAI's own error (a code and what was wrong with the request), never the member's words.
  if (!res.ok) console.error("openai", res.status, (await res.clone().text()).slice(0, 300));
  return res;
}

/** The parsed JSON of a structured (json_schema) answer, or null when there is none. */
export async function structuredAnswer(res: Response): Promise<unknown | null> {
  if (!res.ok) return null;
  const body = (await res.json()) as { choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }> };
  const content = body.choices?.[0]?.message?.content;
  if (!content) return null;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export type StreamPart = { text?: string; toolArgs?: string };

/** Reads OpenAI's streamed chat completion: text as it comes, and the plan tool's arguments as they come. */
export async function* streamParts(res: Response): AsyncGenerator<StreamPart> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let nl = buffer.indexOf("\n");
    while (nl !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      nl = buffer.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const chunk = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string | null; tool_calls?: Array<{ function?: { arguments?: string } }> } }> };
        const delta = chunk.choices?.[0]?.delta;
        if (delta?.content) yield { text: delta.content };
        for (const call of delta?.tool_calls ?? []) if (call.function?.arguments) yield { toolArgs: call.function.arguments };
      } catch {
        // A line split mid-way or a keep-alive: skip it.
      }
    }
  }
}

// ---------------------------------------------------------------- The fake, for test accounts

const encoder = new TextEncoder();

function streamOf(chunks: Array<Record<string, unknown>>): Response {
  const body = new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: c }] })}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
}

const answer = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { headers: { "Content-Type": "application/json" } });

const textOf = (m: ChatMessage | undefined) => (typeof m?.content === "string" ? m.content : (m?.content ?? []).map((p) => (typeof p["text"] === "string" ? p["text"] : "")).join(" "));

/**
 * Answers as OpenAI would, from words in the member's message:
 * - fake-fail: a server error (the use is given back).
 * - fake-unsafe: a reply with a word the moderation filter stops.
 * - fake-1rm: a reply with max-lift advice (replaced for under 18s).
 * - fake-medical: a reply that diagnoses (replaced for everyone).
 * - fake-plus: a reply that advertises 4Core Plus (replaced for everyone: the coach never sells).
 * - fake-plan: a reply with one plan change, for the first exercise in the plan it was given.
 * - fake-plan-copy: the same change, with a reply that copies our line announcing it, and says so if an earlier coach
 *   turn it was sent still holds one of our fixed lines.
 * - fake-echo-context: a reply that repeats the member data it was given, to check what is sent.
 * - fake-echo-request: a reply that carries the whole request, encoded, to check all of it (coachRequestProblems).
 * Meal and workout steps split the description on "and" and commas; a photo is always chicken, rice and broccoli.
 */
export function fakeOpenAi(request: Record<string, unknown>): Response {
  const messages = (request["messages"] ?? []) as ChatMessage[];
  const last = textOf(messages[messages.length - 1]);
  const system = messages.filter((m) => m.role === "system").map(textOf).join("\n");
  if (last.includes("fake-fail")) return new Response(JSON.stringify({ error: { message: "Fake failure" } }), { status: 500 });
  const format = (request["response_format"] as { json_schema?: { name?: string } } | undefined)?.json_schema?.name;
  if (format === "meal_items") {
    const photo = Array.isArray(messages[messages.length - 1]?.content) && (messages[messages.length - 1]!.content as Array<Record<string, unknown>>).some((p) => p["type"] === "image_url");
    const names = photo ? ["chicken breast", "basmati rice", "broccoli"] : last.split(/,|\band\b|\bwith\b/i).map((s) => s.trim()).filter(Boolean);
    return answer({ items: names.map((name) => ({ name, grams: /rice/i.test(name) ? 200 : 150, count: null, drink: /milk|juice|coffee/i.test(name), confidence: /zorblax/i.test(name) ? 0.3 : 0.85 })) });
  }
  if (format === "workout_items") {
    const parts = last.split(/,|\band\b/i).map((s) => s.trim()).filter(Boolean);
    return answer({ items: parts.map((name) => {
      const activity = /run|swim|ride|cycle|walk|yoga|class/i.test(name);
      return { kind: activity ? "activity" : "exercise", name: name.replace(/\d+\s*(x|sets?|reps?|kg|min(ute)?s?)\b/gi, "").trim(), sets: activity ? null : 3, reps: activity ? null : 8, weightKg: activity ? null : 60, minutes: activity ? 30 : null, distanceKm: null, effort: activity ? "moderate" : null, confidence: 0.85 };
    }) });
  }
  if (last.includes("fake-unsafe")) return streamOf([{ content: "That is a fucking great question. " }, { content: "Keep going with your plan." }]);
  if (last.includes("fake-1rm")) return streamOf([{ content: "You are doing well. " }, { content: "Test your 1RM on Friday to see how far you have come." }]);
  if (last.includes("fake-plus")) return streamOf([{ content: "Good question. " }, { content: "Upgrade to 4Core Plus for 40 messages a day." }]);
  if (last.includes("fake-medical")) return streamOf([{ content: "It sounds like tendinitis in your knee. " }, { content: "Rest it for a week." }]);
  if (last.includes("fake-echo-request")) {
    // The whole request, as UTF-8 bytes of three digits each: digits pass the reply's word checks untouched.
    const digits = [...encoder.encode(JSON.stringify(request))].map((b) => String(b).padStart(3, "0")).join("");
    return streamOf([{ content: `Request ${digits}` }]);
  }
  if (last.includes("fake-echo-context")) return streamOf([{ content: `Context: ${system.split("Member data:")[1] ?? "none"}` }]);
  if (last.includes("fake-plan-gone")) {
    // A change on an exercise that is not in the plan: it is dropped, so the reply must not promise one.
    const m = system.match(/Day id (\S+) \([A-Za-z]+\)/);
    const change = m ? { kind: "sets", dayId: m[1], index: 0, from: "not-in-this-plan", to: null, sets: 4, low: null, high: null, restSec: null, weekday: null, why: "One more set helps you keep getting stronger." } : null;
    return streamOf([
      { content: "Before you Apply this, check with a GP if your knee still hurts. " },
      { content: "Nothing changes until you tap Apply." },
      ...(change ? [{ tool_calls: [{ index: 0, function: { name: "suggest_plan_changes", arguments: JSON.stringify({ changes: [change] }) } }] }] : []),
    ]);
  }
  if (last.includes("fake-plan-copy")) {
    // A model that copies our line announcing the card, and says if an earlier coach turn it was sent still had one of
    // our fixed lines in it (it should not: coachHistoryText takes them out).
    const ours = messages.some((x) => x.role === "assistant" && /changes? to try|until you tap Apply|nothing to apply/i.test(textOf(x)));
    const m = system.match(/Day id (\S+) \([A-Za-z]+\)[^:]*: \[0\] (\S+) (\d+)x/);
    const change = m ? { kind: "sets", dayId: m[1], index: 0, from: m[2], to: null, sets: Math.min(10, Number(m[3]) + 1), low: null, high: null, restSec: null, weekday: null, why: "One more set on the lift you are strongest at." } : null;
    return streamOf([
      { content: "Your sessions look steady. " },
      ...(ours ? [{ content: "Our line came back in the history. " }] : []),
      { content: "Here’s a change to try. Nothing changes until you tap Apply." },
      ...(change ? [{ tool_calls: [{ index: 0, function: { name: "suggest_plan_changes", arguments: JSON.stringify({ changes: [change] }) } }] }] : []),
    ]);
  }
  if (last.includes("fake-plan")) {
    const m = system.match(/Day id (\S+) \([A-Za-z]+\)[^:]*: \[0\] (\S+) (\d+)x/);
    const change = m ? { kind: "sets", dayId: m[1], index: 0, from: m[2], to: null, sets: Math.min(10, Number(m[3]) + 1), low: null, high: null, restSec: null, weekday: null, why: "One more set on the lift you are strongest at." } : null;
    return streamOf([
      // As the model is told: its own words only. The function adds the line announcing the card (replyWithChanges).
      { content: "Your sessions have been steady this week. " },
      { content: "Keep the same days and add an extra set." },
      ...(change ? [{ tool_calls: [{ index: 0, function: { name: "suggest_plan_changes", arguments: JSON.stringify({ changes: [change] }).slice(0, 40) } }] }, { tool_calls: [{ index: 0, function: { arguments: JSON.stringify({ changes: [change] }).slice(40) } }] }] : []),
    ]);
  }
  return streamOf([{ content: "Good question. " }, { content: "Keep your sessions steady this week, " }, { content: "and drink water through the day." }]);
}
