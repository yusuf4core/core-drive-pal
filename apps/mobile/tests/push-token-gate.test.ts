import { describe, expect, it } from "bun:test";
import { pushTokenGate } from "../src/lib/push-token-gate";

describe("push token gate", () => {
  it("lets a device token through once, then stops the repeats that asking for the token causes", () => {
    const changed = pushTokenGate();
    expect(changed("abc")).toBe(true);
    expect(changed("abc")).toBe(false);
    expect(changed("abc")).toBe(false);
  });

  it("lets a new device token through", () => {
    const changed = pushTokenGate();
    changed("abc");
    expect(changed("def")).toBe(true);
    expect(changed("def")).toBe(false);
  });
});
