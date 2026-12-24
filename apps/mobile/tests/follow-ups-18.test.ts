// Follow-ups 18 wiring. The rules are in packages/core/tests/follow-ups-18.test.mjs; the take-back with a frozen clock
// runs on a real query client in fuel-take-back.test.ts.
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sentencesRunTogether } from "./helpers/joined-copy";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("Log search results", () => {
  test("the row shows and says what core gives, with no kind added again", () => {
    const src = read("app/log/index.tsx");
    expect(src).toContain("accessibilityLabel={logResultSpoken(result)}");
    expect(src).toContain("{logResultLine(result)}");
    expect(src).not.toContain("KIND_LABEL");
  });
});

describe("Connected apps shows each app’s status", () => {
  test("the detail is never cut at two lines there, and the label still reads description, then status", () => {
    const row = read("ui/ListGroup.tsx");
    expect(row).toContain("numberOfLines={stacked || detailWhole ? undefined : 2}");
    expect(row).toContain("detailWhole = false");
    const screen = read("app/settings/connected.tsx");
    expect(screen).toContain("detail={stackLines([a.what, line])}\n                  detailWhole");
  });
});

describe("session feedback", () => {
  test("its onMutate changes only a feedback read that has loaded", () => {
    const src = read("data/train.ts");
    expect(src).toContain("client.setQueryData<SessionFeedback[]>(trainKeys.feedback(uid), (old) => feedbackWithAnswer(old, feedback));");
    expect(src).not.toContain("[...(old ?? []).filter((f) => f.workoutId !== feedback.workoutId), feedback]");
  });
});

describe("a failed refresh is said only on its own screen", () => {
  test("every pull to refresh takes the screen as it starts, and says the failure through it", () => {
    // Since Follow-ups 19 every screen goes through usePullRefresh, which does this once (follow-ups-19.test.ts).
    for (const f of ["app/profile.tsx", "app/(tabs)/squad/index.tsx", "app/(tabs)/(today)/index.tsx", "app/(tabs)/fuel/index.tsx", "app/(tabs)/train/index.tsx"]) {
      const src = read(f);
      expect(src).toMatch(/usePullRefresh\(\(\) => .+, \(\) => t\("errors:[a-zA-Z.]+\.couldNotRefreshCheckYour"\)\)/);
      expect(src).not.toMatch(/toast\(t\("errors:[a-zA-Z.]+\.couldNotRefreshCheckYour"\)/);
    }
    const hook = read("lib/pull-refresh.ts");
    expect(hook).toContain("const say = toastAfterWait();");
    expect(read("ui/Toast.tsx")).toContain("if (toastAfterWaitShows(startedOn, route.current)) show(message, tone, options);");
  });
});

describe("+ Log > Start workout before the plan has loaded", () => {
  test("opens the Plan side of Train, whichever side was last shown", () => {
    expect(read("app/log/index.tsx")).toContain('if (workout.kind === "train") router.navigate({ pathname: "/train", params: { show: "plan" } });');
    const train = read("app/(tabs)/train/index.tsx");
    expect(train).toContain('takePlanAsk(show, { showPlan: () => setSegment("plan"), clear: () => router.setParams({ show: undefined }) });');
  });
});

describe("the username check", () => {
  test("Settings > Profile reads its words from the language files, as onboarding does", () => {
    const src = read("app/settings/profile.tsx");
    expect(src).toContain('tx("screens:squadCoachAccess.checking")');
    expect(src).not.toContain('"Checking."');
    expect(src).not.toContain('"Available."');
  });
});

describe("the joined-copy check follows let as well as const", () => {
  test("a let holding a key, joined with no space, is found", () => {
    const dir = mkdtempSync(join(tmpdir(), "joined-copy-"));
    try {
      mkdirSync(join(dir, "app"));
      const a = 't("screens:settings.nutrition.sessionsYouLogIn4core", { energy: x })';
      const b = 't("screens:settings.nutrition.halfOfAnExtraSession")';
      writeFileSync(join(dir, "app", "let.ts"), `let intro = ${a};\nconst s = intro + ${b};\n`);
      writeFileSync(join(dir, "app", "fine.ts"), `let intro = ${a};\nconst s = \`\${intro} \${${b}}\`;\n`);
      expect(sentencesRunTogether(dir).map((j) => j.at.replace(/:\d+$/, ""))).toEqual(["app/let.ts"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
