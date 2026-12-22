import { describe, expect, test } from "bun:test";
import { arrivedFromOthers } from "../src/messages.ts";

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
});
