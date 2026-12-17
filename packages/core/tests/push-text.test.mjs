import { describe, expect, it } from "bun:test";
import { pushText } from "../src/push-text.ts";
import { translate } from "../src/i18n.ts";

const KINDS = ["friend_request", "friend_accepted", "nudge", "comment", "league_result", "group_invite", "group_joined", "group_leader", "message", "challenge", "warning"];

describe("push text", () => {
  it("has words for every kind the queue holds, in one language", () => {
    for (const kind of KINDS) {
      const p = pushText(kind, { tier: "Gold", outcome: "promoted", rank: 2 }, { from: "Sam", group: "Cambridge Lifters" }, "en-GB");
      expect(p.title).not.toContain("push.");
      expect(p.body).not.toContain("push.");
      expect(p.body).not.toMatch(/\{\{/);
    }
  });

  it("puts names, groups and the league into whole sentences", () => {
    expect(pushText("group_invite", {}, { from: "Sam", group: "Cambridge Lifters" }, "en-GB").body).toBe("Sam invited you to Cambridge Lifters.");
    expect(pushText("league_result", { tier: "Gold", outcome: "promoted", rank: 2 }, {}, "en-GB").title).toBe("Up to Gold");
    expect(pushText("nudge", { type: "together_invite" }, { from: "Sam" }, "en-GB").title).toBe("Train together?");
    expect(pushText("message", { kind: "photo" }, { from: "Sam" }, "en-GB").body).toBe("Sent you a photo.");
  });

  it("names someone it cannot look up as a friend", () => {
    expect(pushText("friend_request", {}, {}, "en-GB").body).toBe(`${translate("en-GB", "common:people.aFriend")} wants to be friends on 4Core.`);
  });

  it("falls back to English (UK) for a language without the words", () => {
    expect(pushText("comment", {}, { from: "Sam" }, "fr-FR").body).toBe("Sam commented on your post.");
  });
});
