// The Feed's empty state is chosen by feedEmpty in core (packages/core/tests/squad-states.test.mjs). This pins its
// wiring: the friends count stays null while the friends list loads, and that shows the skeleton, so Add friends never
// flashes before the line for friends who have not posted (code review, round 2).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "../src/components/squad/FeedTab.tsx"), "utf8");

describe("the Feed with no posts", () => {
  test("the friends count is null only while the friends list is being fetched; offline or failed it counts 0, as main", () => {
    expect(src).toContain('const friends = people.isPending && people.fetchStatus === "fetching" ? null : (people.data ?? []).filter((p) => p.relation === "friend").length;');
  });
  test("still loading shows the skeleton, before either empty state", () => {
    const loading = src.indexOf('if (empty.kind === "loading") return <FeedSkeleton />;');
    expect(loading).toBeGreaterThan(-1);
    expect(loading).toBeLessThan(src.indexOf('if (empty.kind === "friendsQuiet")'));
    expect(loading).toBeLessThan(src.indexOf('t("screens:squad.feedTab.addFriends")'));
  });
});
