// When Plus starts or ends on the phone, the coach's daily limit is asked again (40 with Plus, 10 without), so the
// coach never says “today’s 10 coach messages” just after the paywall said 40. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react-native/pure";
import { Text } from "react-native";
import { coachStatusKey, usePlusChange } from "../../src/lib/plus-change";

const read = (path: string) => readFileSync(join(import.meta.dir, "../..", path), "utf8");

function Probe({ hasPlus, calls }: { hasPlus: boolean | null; calls: string[] }) {
  usePlusChange(hasPlus, () => void calls.push(String(hasPlus)));
  return <Text>probe</Text>;
}

/** Renders the probe through each answer in turn and returns the answers that counted as a change. */
async function changes(answers: (boolean | null)[]): Promise<string[]> {
  const calls: string[] = [];
  const ui = await render(<Probe hasPlus={answers[0] ?? null} calls={calls} />);
  for (const a of answers.slice(1)) await ui.rerender(<Probe hasPlus={a} calls={calls} />);
  return calls;
}

describe("usePlusChange", () => {
  test("bought or restored: no Plus, then Plus, counts once", async () => {
    expect(await changes([false, true])).toEqual(["true"]);
    expect(await changes([false, true, true])).toEqual(["true"]);
  });
  test("expired: Plus, then no Plus, counts once", async () => {
    expect(await changes([true, false])).toEqual(["false"]);
  });
  test("the first known answer is only the starting point", async () => {
    expect(await changes([null, true])).toEqual([]);
    expect(await changes([null, false, false])).toEqual([]);
  });
  test("while an answer is not in (null) nothing changes, and the last known answer is kept", async () => {
    expect(await changes([false, null, false])).toEqual([]);
    expect(await changes([false, null, true])).toEqual(["true"]);
  });
});

describe("the coach status is asked again when Plus changes", () => {
  test("the coach reads its status under the key Plus refreshes", () => {
    expect(coachStatusKey("member")).toEqual(["coach-status", "member"]);
    expect(read("src/data/coach.ts")).toMatch(/status: coachStatusKey,/);
  });
  test("a purchase or restore (refresh) refreshes the coach status as well as Plus", () => {
    const data = read("src/data/plus.ts");
    const refresh = data.slice(data.indexOf("const refresh = async"), data.indexOf("const standing = standingOf()"));
    expect(refresh).toMatch(/plusKeys\.row\(/);
    expect(refresh).toMatch(/plusKeys\.store\(/);
    expect(refresh).toMatch(/await qc\.invalidateQueries\(\{ queryKey: coachStatus \}\);/);
    expect(data).toMatch(/const coachStatus = coachStatusKey\(uid \?\? "-"\);/);
  });
  test("Plus starting or ending while the app is open refreshes it, on known answers only", () => {
    const data = read("src/data/plus.ts");
    expect(data).toMatch(/usePlusChange\(on \? plusKnown\(\{ \.\.\.known, kind: standing\?\.kind \?\? null \}\) : null, \(\) => void qc\.invalidateQueries\(\{ queryKey: coachStatus \}\)\);/);
    // The paywall and Subscription buy and restore through that refresh.
    expect(read("src/app/plus.tsx")).toMatch(/plus_purchase_done"\);\n\s*await refresh\(\);/);
    expect(read("src/app/settings/subscription.tsx")).toMatch(/await restorePurchases\(\);\n\s*await refresh\(\);/);
  });
});
