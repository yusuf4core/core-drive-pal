// When an error is spoken, and which one. Pure, with the timers and the speech passed in, so tests/announcer.test.ts
// can drive it: no React Native here.
//
// - A new submit attempt (`attempt` changed) speaks at once, even the same words as before. A field that can take
//   screen reader focus moves it there instead: its label already carries the error, so it is said once. If the field
//   already has focus (Return pressed on it), moving focus there may say nothing, so the error is said instead.
// - An error that appears or changes without the member typing (a button press, a check on the server, leaving the
//   field) speaks at once.
// - While the member types in the field, the error waits for a pause (TYPING_PAUSE_MS), restarting on each keystroke,
//   and is dropped if the error clears: typing “120” must not hear “too low” at “12”. Leaving the field or pressing
//   Return (`flush`) says a waiting error at once.
// - When several fields fail on one submit, only the first speaks (`firstError`); the others stay `quiet`, and they
//   are not said later unless their words change or the member submits again.
// - Nothing is said after the field has gone (`dispose`).

/** How long a field waits, while the member types, before it says an error. */
export const TYPING_PAUSE_MS = 1200;

type Timers = { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void };

export type AnnounceState = {
  /** The error now, if any. */
  message: string | null | undefined | false;
  /** The field has focus. */
  focused?: boolean;
  /** What is typed in the field. A change means the member is typing. */
  input?: string;
  /** Raised on every submit, so an error is said again even if its words have not changed. */
  attempt?: number;
  /** Another field's error is said for this submit, so this one keeps quiet. */
  quiet?: boolean;
};

export type Announcer = {
  /** Called whenever anything in the state changes. */
  update: (state: AnnounceState) => void;
  /** Say a waiting error now: the member pressed Return. */
  flush: () => void;
  /** Stop any waiting error, so nothing is said after the field has gone. */
  dispose: () => void;
};

/** Which of a form's errors is said on submit: the first one, in the order the fields are on screen. -1 for none. */
export function firstError(errors: ReadonlyArray<string | null | undefined | false>): number {
  return errors.findIndex((e) => !!e);
}

export function createAnnouncer(
  say: (message: string) => void,
  timers: Timers,
  { focus, pauseMs = TYPING_PAUSE_MS }: { focus?: () => void; pauseMs?: number } = {},
): Announcer {
  let said: string | null = null;
  let pending: string | null = null;
  let handle: unknown = null;
  let typed: string | undefined;
  let lastAttempt: number | undefined;
  let started = false;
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
    update({ message, focused = false, input, attempt, quiet = false }) {
      const now = message || null;
      const typing = started && input !== typed;
      const submitted = started && attempt !== lastAttempt;
      typed = input;
      lastAttempt = attempt;
      started = true;
      if (!now) {
        cancel();
        said = null;
        return;
      }
      if (quiet) {
        // Counted as said: it speaks again only when its words change or on the next submit.
        cancel();
        said = now;
        return;
      }
      if (submitted) {
        cancel();
        said = now;
        if (focus && !focused) focus();
        else say(now);
        return;
      }
      if (now === said) {
        cancel();
        return;
      }
      if (!focused || !typing) return speak(now);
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
    dispose: cancel,
  };
}
