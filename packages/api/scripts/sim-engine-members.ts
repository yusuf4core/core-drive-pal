// Three throwaway members for simulator screenshots of the plan engine: Build muscle, Get fitter for sport and a
// marathon, each saved through saveOnboarding exactly as the app does. On the test project only:
//
//   bun run test:sim-engine             makes them; sign-in details go to apps/mobile/.env.sim-user-test (git-ignored)
//   bun run test:sim-user -- --delete   removes them, with every other member marked sim_user on the test project
import "./not-live";
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defaultOnboardingAnswers } from "@4core/core/onboarding-flow";
import { createFourCoreClient, saveOnboarding, updateProfile } from "../src/index";
import { env } from "./management";

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const base = { ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "1994" }, healthConsent: true, sex: "male" as const, heightCm: "180", weightKg: "80", activity: "light" as const, experience: "intermediate" as const, equipment: "gym" as const, runningLevel: "10-25" as const };
const members = [
  { name: "Build", answers: { ...base, goal: "build" as const, trainingDays: 4, sessionMinutes: 60 as const } },
  { name: "Sport", answers: { ...base, goal: "perform" as const, trainingDays: 4, sessionMinutes: 60 as const } },
  { name: "Marathon", answers: { ...base, goal: "event" as const, trainingDays: 4, sessionMinutes: 75 as const, runningLevel: "25-40" as const, event: { id: "marathon" as const, date: { d: "18", m: "04", y: "2027" }, level: { raceTime: { km: 21.1, seconds: 6300 } } } } },
];
const lines: string[] = [];
const tag = Math.random().toString(36).slice(2, 7);
for (const m of members) {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const password = [...bytes].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  const email = `sim-${m.name.toLowerCase()}-${tag}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { sim_user: true, first_name: m.name, date_of_birth: "1994-03-14" } });
  if (error) throw error;
  const db = createFourCoreClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  await saveOnboarding(db, m.answers, { localDay: new Date().toISOString().slice(0, 10) });
  await updateProfile(db, { first_name: m.name, username: `${m.name.toLowerCase()}_sim_${tag}` });
  lines.push(`SIM_${m.name.toUpperCase()}_EMAIL=${email}`, `SIM_${m.name.toUpperCase()}_PASSWORD=${password}`);
  console.log(`Made ${m.name} (${data.user.id.slice(0, 8)})`);
}
// The test project runner sets SIM_USER_FILE, so these never replace sign-in details made for another back end.
const file = process.env["SIM_USER_FILE"] ?? "apps/mobile/.env.sim-user";
writeFileSync(resolve(import.meta.dir, "../../..", file), `${lines.join("\n")}\n`, { mode: 0o600 });
console.log(`Sign-in details are in ${file}`);
