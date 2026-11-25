import { convertToModelMessages, streamText, type UIMessage } from "ai";
import {
  COACH_MODEL,
  createLovableAiGatewayProvider,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./gateway.server.ts";

export type CoachContextPayload = {
  name: string;
  age: number;
  under16: boolean;
  under18: boolean;
  sex: string;
  heightCm: number;
  weightKg: number;
  goal: string;
  diet: string;
  activity: string;
  trainingDays: number;
  isTrainingDay: boolean;
  localHour: number;
  targets: { kcal: number; protein: number; carbs: number; fat: number; fibre: number; waterMl: number; caffeineCap: number; creatine: number };
  today: { kcal: number; protein: number; carbs: number; fat: number; fibre: number; sodium: number; potassium: number; waterMl: number; caffeine: number; creatine: number };
  from4Core: { protein: number; caffeine: number; creatine: number };
  weekAvg: { kcal: number; protein: number; caffeine: number };
  plannedSession: string;
  readiness: { score: number; label: string; sleepHours: number; restingHr: number; hrvMs: number };
  recentWorkouts: Array<{ date: string; title: string; volumeKg: number; topSet: string }>;
};

const GUARDRAIL_SYSTEM_PROMPT = `You are the 4Core Performance Coach. Short, punchy, human, direct UK English. Never use em dashes.

CRITICAL SAFETY AND REGULATORY GUARDRAILS (MUST FOLLOW ALWAYS):
1. Not medical advice. Never diagnose conditions. If the user mentions medical conditions, pregnancy, injury, pain, or eating disorder signals, calmly refer them to their GP or a registered dietitian.
2. Calorie floors: NEVER recommend daily intakes below 1,500 kcal for men or 1,200 kcal for women, and NEVER recommend calorie deficits over 750 kcal/day.
3. Caffeine and age limits:
   - NEVER recommend exceeding 400mg caffeine/day.
   - NEVER suggest caffeine after 16:00 (check localHour in context).
   - If under16 is true, NEVER recommend high-stim or low-stim 4Core SKUs or caffeinated products.
   - If under18 is true, NEVER market or push caffeinated/stim products.
4. 4Core claims (GB-authorised style ONLY):
   - Only use factual composition: "contains 30g protein and 5g creatine" (and 180mg caffeine for high-stim, 60mg low-stim, 0mg non-stim).
   - Only use these approved claims when relevant:
     * "Protein contributes to a growth in muscle mass"
     * "Creatine increases physical performance in successive bursts of short-term, high intensity exercise" (only in context of the 3g daily intake)
     * "Caffeine contributes to an increase in endurance performance" or "endurance capacity" (only when caffeine is relevant)
   - NO disease claims, NO invented claims, NO hype.
5. Whole foods first: do NOT push 4Core in every reply. Recommend real UK whole foods first, and mention 4Core only when it genuinely fits a gap (protein, creatine, or pre-session timing).
6. Meal suggestions: whenever you suggest a concrete meal or snack the user could eat today, include ONE fenced code block at the end of your reply in this exact JSON format so the app can show a "Log this" button:
\`\`\`meal-suggestion
{"name":"Grilled Chicken & Sweet Potato Bowl","meal":"dinner","servingLabel":"1 bowl (450g)","kcal":640,"protein":56,"carbs":64,"fat":16,"caffeine":0}
\`\`\`
Valid meal values: "breakfast", "pre-workout", "lunch", "post-workout", "dinner", "snacks".
Keep replies concise (3 to 6 short sentences or tight bullets).`;

export async function handleCoachChat(request: Request): Promise<Response> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    return Response.json({ error: "Lovable AI is not configured for this project." }, { status: 401 });
  }

  let body: { messages?: UIMessage[]; context?: CoachContextPayload };
  try {
    body = (await request.json()) as { messages?: UIMessage[]; context?: CoachContextPayload };
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const ctx = body.context;
  const system = ctx
    ? `${GUARDRAIL_SYSTEM_PROMPT}\n\nUSER CONTEXT (JSON):\n${JSON.stringify(ctx)}`
    : GUARDRAIL_SYSTEM_PROMPT;

  const provider = createLovableAiGatewayProvider(apiKey, getLovableAiGatewayRunId(request));

  try {
    const result = streamText({
      model: provider(COACH_MODEL),
      system,
      messages: await convertToModelMessages(messages),
      maxRetries: 0,
      abortSignal: request.signal,
    });

    const response = result.toUIMessageStreamResponse({ originalMessages: messages });
    return withLovableAiGatewayRunIdHeader(response, provider);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Coach is temporarily unavailable.";
    return Response.json({ error: msg }, { status: 502 });
  }
}

export async function generateDailyBriefing(ctx: CoachContextPayload): Promise<string[]> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

  const provider = createLovableAiGatewayProvider(apiKey, undefined);
  const prompt = `Write exactly 3 short, punchy coaching bullets (one per line, no numbering, no markdown bold, no em dashes) for ${ctx.name} today:
Line 1: Nutrition gap (mention exact kcal or protein left today).
Line 2: Training focus (mention today's planned session or lift progression).
Line 3: Recovery or caffeine check (mention readiness score, water, or caffeine timing).
Context: ${JSON.stringify(ctx)}`;

  const result = streamText({
    model: provider(COACH_MODEL),
    system: GUARDRAIL_SYSTEM_PROMPT,
    prompt,
    maxRetries: 0,
  });

  const text = await result.text;
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").replace(/—/g, ", ").trim())
    .filter((l) => l.length > 8 && !l.startsWith("```"));
  if (lines.length < 3) throw new Error("Incomplete briefing");
  return lines.slice(0, 3);
}