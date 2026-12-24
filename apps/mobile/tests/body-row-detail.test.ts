// Profile’s Body metrics row takes its subtitle from core by the member’s age, never a fixed key.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const page = readFileSync(join(import.meta.dir, "..", "src/app/profile.tsx"), "utf8");

test("the Body metrics row subtitle follows the age rule", () => {
  expect(page).toContain("const age = useAge();");
  expect(page).toContain('detail={bodyRowDetail(age)} onPress={() => router.push("/body")}');
  expect(page).not.toContain("screens:body.profileRowDetail");
});
