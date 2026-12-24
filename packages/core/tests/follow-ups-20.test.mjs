// Follow-ups 20: the whole pull to refresh timeline as one rule (refreshStep), and the message when the phone knows it
// is offline. The app's timer and fact gathering are tested in apps/mobile/tests/follow-ups-20.test.ts.
import { describe, expect, it } from "bun:test";
import { refreshStep } from "../src/pull-refresh.ts";

const facts = (f = {}) => ({ settled: false, failed: false, retrying: false, paused: false, limitPassed: false, said: false, ...f });
const spin = { spinner: true, say: false };
const stop = { spinner: false, say: false };
const stopAndSay = { spinner: false, say: true };

describe("as the pull starts, before the limit", () => {
  it("the reads are running: the spinner turns, nothing said, even if another read is trying again", () => {
    expect(refreshStep(facts())).toEqual(spin);
    expect(refreshStep(facts({ retrying: true }))).toEqual(spin);
  });

  it("the phone knows it is offline and the reads wait: the spinner stops and the message shows at once", () => {
    expect(refreshStep(facts({ paused: true }))).toEqual(stopAndSay);
  });
});

describe("the reads end", () => {
  it("in time and fine: the spinner stops, nothing said", () => {
    expect(refreshStep(facts({ settled: true }))).toEqual(stop);
  });

  it("in time with a failure: the spinner stops and the message shows", () => {
    expect(refreshStep(facts({ settled: true, failed: true }))).toEqual(stopAndSay);
  });

  it("after the limit with a failure not yet said: said now", () => {
    expect(refreshStep(facts({ settled: true, failed: true, limitPassed: true }))).toEqual(stopAndSay);
  });

  it("with a failure already said (at the limit, or at once offline): not said twice", () => {
    expect(refreshStep(facts({ settled: true, failed: true, limitPassed: true, said: true }))).toEqual(stop);
    expect(refreshStep(facts({ settled: true, failed: true, said: true }))).toEqual(stop);
  });

  it("only what the reads did counts: a read retrying elsewhere does not make a success a failure", () => {
    expect(refreshStep(facts({ settled: true, retrying: true }))).toEqual(stop);
  });
});

describe("at the limit, the reads still running", () => {
  it("only slow: the spinner stops with no message, as the reads may still come back", () => {
    expect(refreshStep(facts({ limitPassed: true }))).toEqual(stop);
  });

  it("a read failed and is trying again: the message shows", () => {
    expect(refreshStep(facts({ limitPassed: true, retrying: true }))).toEqual(stopAndSay);
  });

  it("the phone went offline while waiting: the message shows", () => {
    expect(refreshStep(facts({ limitPassed: true, paused: true }))).toEqual(stopAndSay);
  });

  it("once said, never again", () => {
    expect(refreshStep(facts({ limitPassed: true, retrying: true, said: true }))).toEqual(stop);
    expect(refreshStep(facts({ limitPassed: true, paused: true, said: true }))).toEqual(stop);
    expect(refreshStep(facts({ paused: true, said: true }))).toEqual(stop);
  });
});
