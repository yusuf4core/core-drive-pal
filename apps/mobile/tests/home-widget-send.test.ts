// What the home-screen widgets are sent, and what the app remembers they show: run as on the phone, with stand-ins for
// the widgets and the flame file. The rules for what they show are tested in packages/core (home-widget).
import { describe, expect, it } from "bun:test";
import { homeWidget, signedOutHomeWidget, type HomeWidgetData } from "@4core/core/home-widget";
import type { FlameFolder } from "@4core/core/streak-flame";
import { homeWidgetSender, widgetProps, type HomeWidgetDeps, type WidgetKinds } from "../src/lib/home-widget-send";
import type { TodayCoresProps, WidgetColours } from "../src/widgets/TodayCores";

const shade: WidgetColours = {
  bg: "#fff",
  text: "#000",
  muted: "#666",
  streak: "#f80",
  streakText: "#c60",
  core: { energy: "#f80", performance: "#08f", hydration: "#0cf", recovery: "#8c0" },
  track: { energy: "#f803", performance: "#08f3", hydration: "#0cf3", recovery: "#8c03" },
};
const colours = { light: shade, dark: shade };
const member = homeWidget({ day: "2026-12-22", weekday: 2, streakDays: 28, cores: { energy: 50, performance: 75, hydration: 100, recovery: 25 } });
const noStreak = homeWidget({ day: "2026-12-22", weekday: 2, streakDays: 0 });
const NOW = new Date(2026, 11, 22, 15, 0).getTime();

/** Every place a null sits in a value, as a path: the iPhone cannot store a null anywhere in a widget's props. */
function nullsIn(value: unknown, path = "props"): string[] {
  if (value === null) return [path];
  if (Array.isArray(value)) return value.flatMap((v, i) => nullsIn(v, `${path}[${i}]`));
  if (typeof value === "object" && value) return Object.entries(value).flatMap(([k, v]) => nullsIn(v, `${path}.${k}`));
  return [];
}

type Sent = { kind: "timeline" | "snapshot"; props: TodayCoresProps[] };

function phone(platform: "ios" | "android", o: { refuse?: (props: TodayCoresProps[]) => boolean; flame?: HomeWidgetDeps["flame"] } = {}) {
  const sent: Sent[] = [];
  const asked: number[] = [];
  const iPhoneStore = (props: TodayCoresProps[]) => {
    // As expo-widgets on iPhone: the props go into UserDefaults, which throws on a null.
    if (platform === "ios" && props.some((p) => nullsIn(p).length > 0)) throw new Error("Exception in HostFunction: <unknown>");
    if (o.refuse?.(props)) throw new Error("refused");
  };
  const target = {
    updateTimeline: (entries: { date: Date; props: TodayCoresProps }[]) => {
      const props = entries.map((e) => e.props);
      iPhoneStore(props);
      sent.push({ kind: "timeline", props });
    },
    updateSnapshot: (props: TodayCoresProps) => {
      iPhoneStore([props]);
      sent.push({ kind: "snapshot", props: [props] });
    },
  };
  const kinds: WidgetKinds = platform === "ios" ? { ios: target } : { android: [target, target] };
  const folder: FlameFolder = { size: () => null, writeBase64: () => {}, move: () => {}, remove: () => {}, list: () => [], uri: (n) => `file:///w/${n}` };
  const warnings: string[] = [];
  const sender = homeWidgetSender({
    platform,
    widgets: () => kinds,
    scheme: () => "light",
    flame:
      o.flame ??
      ((days) => {
        asked.push(days);
        return { uri: `file:///w/streak-flame-${days > 0 ? "filled" : "outline"}.png`, filled: days > 0 };
      }),
    folder: () => folder,
    colours,
    warn: (m) => warnings.push(m),
  });
  return { sender, sent, asked, warnings };
}

describe("the widgets' props", () => {
  it("never hold a null, at any depth, in any state either phone sends", () => {
    for (const platform of ["ios", "android"] as const) {
      for (const flame of [undefined, () => null] as HomeWidgetDeps["flame"][]) {
        const p = phone(platform, { flame });
        for (const data of [member, noStreak, signedOutHomeWidget()]) {
          p.sender.show(data, NOW);
          p.sender.clear(NOW);
        }
        expect(p.sent.length).toBeGreaterThan(0);
        for (const s of p.sent) for (const props of s.props) expect(nullsIn(props)).toEqual([]);
        expect(p.warnings).toEqual([]);
      }
    }
  });

  it("leave the flame out, rather than null, when there is none", () => {
    expect("flame" in widgetProps(signedOutHomeWidget(), colours, null)).toBe(false);
    expect("flame" in widgetProps(member, colours, null)).toBe(false);
    // Signed out never shows a flame, even if one were passed.
    expect("flame" in widgetProps(signedOutHomeWidget(), colours, { uri: "file:///w/x.png", filled: true })).toBe(false);
    expect(widgetProps(member, colours, { uri: "file:///w/x.png", filled: true }).flame).toEqual({ uri: "file:///w/x.png", filled: true });
  });
});

describe("sign-out", () => {
  for (const platform of ["ios", "android"] as const) {
    it(`sends the signed-out widget with no flame, and asks for none (${platform})`, () => {
      const p = phone(platform);
      p.sender.show(member, NOW);
      expect(p.sent.at(-1)!.props[0]!.flame?.filled).toBe(true);
      const asked = p.asked.length;
      p.sender.clear(NOW);
      const last = p.sent.at(-1)!;
      expect(last.props.length).toBeGreaterThan(0);
      for (const props of last.props) {
        expect(props.signedIn).toBe(false);
        expect(props.streakLine).toBe("");
        expect("flame" in props).toBe(false);
        expect(props.cores.every((c) => c.pct === 0)).toBe(true);
      }
      expect(p.asked.length).toBe(asked);
      expect(p.sender.lastShown()?.signedIn).toBe(false);
      expect(p.warnings).toEqual([]);
    });
  }

  it("when the update throws, never keeps the member's figures as what the widgets show, and tries again", () => {
    let refuse = true;
    const p = phone("ios", { refuse: (props) => refuse && !props[0]!.signedIn });
    p.sender.show(member, NOW);
    expect(p.sender.lastShown()).toBe(member);
    p.sender.clear(NOW);
    // Tried twice at once, both refused: nothing is remembered as shown, so nothing redraws the member's figures.
    expect(p.warnings).toEqual(["clear", "clear"]);
    expect(p.sender.lastShown()).toBeNull();
    expect(p.sent.at(-1)!.props[0]!.signedIn).toBe(true);
    // The next call while signed out sends the signed-out widget again.
    refuse = false;
    p.sender.clear(NOW);
    expect(p.sent.at(-1)!.props[0]!.signedIn).toBe(false);
    expect(p.sender.lastShown()?.signedIn).toBe(false);
  });

  it("gets through on the second try when the first is refused", () => {
    let refusals = 1;
    const p = phone("android", { refuse: () => refusals-- > 0 });
    p.sender.clear(NOW);
    expect(p.warnings).toEqual(["clear"]);
    expect(p.sender.lastShown()?.signedIn).toBe(false);
  });

  it("does not redraw the widgets again when they already show the signed-out widget", () => {
    const p = phone("ios");
    p.sender.clear(NOW);
    const count = p.sent.length;
    p.sender.clear(NOW);
    expect(p.sent.length).toBe(count);
  });

  it("runs the Android after-update hook only once the widgets took the props, and never on iPhone", () => {
    for (const platform of ["android", "ios"] as const) {
      let refuse = true;
      let after = 0;
      const sender = homeWidgetSender({
        platform,
        widgets: () => (platform === "ios" ? { ios: { updateTimeline: () => {}, updateSnapshot: () => {} } } : { android: [{ updateTimeline: () => {}, updateSnapshot: () => { if (refuse) throw new Error("refused"); } }] }),
        scheme: () => "light",
        flame: () => null,
        folder: () => null,
        colours,
        warn: () => {},
        afterAndroidUpdate: () => after++,
      });
      sender.show(member, NOW);
      expect(after).toBe(0);
      refuse = false;
      sender.show(member, NOW);
      expect(after).toBe(platform === "android" ? 1 : 0);
    }
  });

  it("a refused update with the member's figures keeps the last good state, not the refused one", () => {
    const p = phone("android", { refuse: (props) => props[0]!.streakDays === 0 && props[0]!.signedIn });
    p.sender.show(member, NOW);
    p.sender.show(noStreak as HomeWidgetData, NOW);
    expect(p.sender.lastShown()).toBe(member);
    expect(p.warnings).toEqual(["update"]);
  });
});
