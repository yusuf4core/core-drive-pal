// When a message such as a field's error is spoken. Pure, with the timer passed in, so tests/announcer.test.ts can
// drive it: no React Native here.

/** How long a field waits, while it has focus, before it says an error: typing “120” must not hear “too low” at “12”. */
export const TYPING_PAUSE_MS = 1200;

type Timers = { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void };

export type Announcer = {
  /**
   * The message now, whether its field has focus, and what is typed in it. Called whenever any of them changes. While
   * the field has focus the message waits for a pause in typing, and each change to the input starts the wait again.
   */
  update: (message: string | null | undefined | false, focused: boolean, input?: string) => void;
  /** Say a waiting message now: the field lost focus or the form was sent. */
  flush: () => void;
  /** Say the message again, even if it was said: the member tried to send the form again. */
  repeat: (message: string | null | undefined | false) => void;
  /** Stop any waiting message, so nothing is said after the field has gone. */
  dispose: () => void;
};

export function createAnnouncer(say: (message: string) => void, timers: Timers, pauseMs = TYPING_PAUSE_MS): Announcer {
  let said: string | null = null;
  let pending: string | null = null;
  let handle: unknown = null;
  let typed: string | undefined;
  const cancel = () => {
    if (handle !== null) timers.clear(handle);
    handle = null;
    pending = null;
  };
  const speak = (message: string) => {
    cancel();
    said = message;
    say(message);
  };
  return {
    update(message, focused, input) {
      const now = message || null;
      const changed = input !== typed;
      typed = input;
      if (!now) {
        cancel();
        said = null;
        return;
      }
      if (now === said) {
        cancel();
        return;
      }
      if (!focused) return speak(now);
      if (now === pending && !changed) return;
      cancel();
      pending = now;
      handle = timers.set(() => {
        handle = null;
        pending = null;
        said = now;
        say(now);
      }, pauseMs);
    },
    flush() {
      if (pending) speak(pending);
    },
    repeat(message) {
      if (message) speak(message);
      else {
        cancel();
        said = null;
      }
    },
    dispose: cancel,
  };
}
