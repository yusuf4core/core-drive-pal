import { describe, expect, test } from "bun:test";
import { arrivalLine, arrivedFromOthers, NOTHING_SEEN } from "../src/messages.ts";

const m = (id, userId) => ({ id, userId });

describe("messages to say out loud as they arrive", () => {
  test("nothing on the first load", () => {
    expect(arrivedFromOthers([m("3", "sam"), m("2", "me")], undefined, "me")).toEqual([]);
    expect(arrivedFromOthers([m("3", "sam")], null, "me")).toEqual([]);
  });

  test("only the new ones from others, oldest first", () => {
    const list = [m("5", "sam"), m("4", "me"), m("3", "jake"), m("2", "sam"), m("1", "me")];
    expect(arrivedFromOthers(list, "2", "me").map((x) => x.id)).toEqual(["3", "5"]);
  });

  test("each message once: nothing new since the newest seen", () => {
    expect(arrivedFromOthers([m("2", "sam"), m("1", "sam")], "2", "me")).toEqual([]);
  });

  test("the member's own messages are never said", () => {
    expect(arrivedFromOthers([m("3", "me"), m("2", "sam")], "2", "me")).toEqual([]);
  });

  test("a message with no sender (a notice) is said", () => {
    expect(arrivedFromOthers([m("3", null), m("2", "sam")], "2", "me").map((x) => x.id)).toEqual(["3"]);
  });

  test("if the one seen has gone, nothing is re-read", () => {
    expect(arrivedFromOthers([m("9", "sam"), m("8", "sam")], "2", "me")).toEqual([]);
  });

  test("a chat that loaded empty: its first message is said, never your own", () => {
    expect(arrivedFromOthers([m("1", "sam")], NOTHING_SEEN, "me").map((x) => x.id)).toEqual(["1"]);
    expect(arrivedFromOthers([m("2", "sam"), m("1", "me")], NOTHING_SEEN, "me").map((x) => x.id)).toEqual(["2"]);
    expect(arrivedFromOthers([], NOTHING_SEEN, "me")).toEqual([]);
  });
});

describe("the line a screen reader says", () => {
  const msg = (n, userId = "sam", firstName = "Sam") => ({ userId, firstName, body: `m${n}` });

  test("each with its sender, oldest first", () => {
    expect(arrivalLine([msg(1), msg(2, "jake", "Jake")])).toBe("New message. Sam: m1 New message. Jake: m2");
  });

  test("a notice with no sender is just its words, never “Member:”", () => {
    expect(arrivalLine([msg(1, null, "Member")])).toBe("New message. m1");
  });

  test("after a long gap, the newest few and how many more", () => {
    const line = arrivalLine([1, 2, 3, 4, 5].map((n) => msg(n)));
    expect(line).toBe("New message. Sam: m3 New message. Sam: m4 New message. Sam: m5 And 2 more messages.");
    expect(arrivalLine([1, 2, 3, 4].map((n) => msg(n)))).toContain("And 1 more message.");
    expect(arrivalLine([1, 2, 3].map((n) => msg(n)))).not.toContain("more");
  });
});
