// When a field's error is spoken: not mid-typing, at once on blur or submit, again on a new attempt, never after the
// field has gone.
import { describe, expect, test } from "bun:test";
import { createAnnouncer, TYPING_PAUSE_MS } from "../src/ui/announcer";

function setup() {
  const said: string[] = [];
  let now = 0;
  let timers: Array<{ at: number; fn: () => void; id: number }> = [];
  let next = 1;
  const a = createAnnouncer((m) => said.push(m), {
    set: (fn, ms) => {
      const id = next++;
      timers.push({ at: now + ms, fn, id });
      return id;
    },
    clear: (id) => {
      timers = timers.filter((t) => t.id !== id);
    },
  });
  const wait = (ms: number) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    for (const t of due) t.fn();
  };
  return { a, said, wait, pending: () => timers.length };
}

const LOW = "Enter a weight from 30 to 300 kg.";

describe("field error announcements", () => {
  test("typing 120 does not say “too low” at 12", () => {
    const { a, said, wait } = setup();
    a.update(LOW, true, "1");
    wait(400);
    a.update(LOW, true, "12");
    wait(400);
    a.update(null, true, "120");
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([]);
  });

  test("a pause in typing says it once, and each keystroke starts the wait again", () => {
    const { a, said, wait } = setup();
    a.update(LOW, true, "1");
    wait(TYPING_PAUSE_MS - 100);
    a.update(LOW, true, "12");
    wait(TYPING_PAUSE_MS - 100);
    expect(said).toEqual([]);
    wait(100);
    expect(said).toEqual([LOW]);
    a.update(LOW, true, "12");
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([LOW]);
  });

  test("leaving the field says a waiting error at once", () => {
    const { a, said } = setup();
    a.update(LOW, true, "12");
    a.update(LOW, false, "12");
    expect(said).toEqual([LOW]);
  });

  test("submit says a waiting error at once, and only once", () => {
    const { a, said, wait } = setup();
    a.update(LOW, true, "12");
    a.flush();
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([LOW]);
  });

  test("an error set without focus (on Next) is said at once", () => {
    const { a, said } = setup();
    a.update("Add your birthday.", false);
    expect(said).toEqual(["Add your birthday."]);
  });

  test("the same error is not said twice, but a new attempt says it again", () => {
    const { a, said } = setup();
    a.update(LOW, false, "12");
    a.update(LOW, false, "12");
    expect(said).toEqual([LOW]);
    a.repeat(LOW);
    expect(said).toEqual([LOW, LOW]);
  });

  test("an error that clears and comes back is said again", () => {
    const { a, said } = setup();
    a.update(LOW, false, "12");
    a.update(null, false, "120");
    a.update(LOW, false, "12");
    expect(said).toEqual([LOW, LOW]);
  });

  test("nothing is said after the field has gone", () => {
    const { a, said, wait, pending } = setup();
    a.update(LOW, true, "12");
    a.dispose();
    expect(pending()).toBe(0);
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([]);
  });
});
