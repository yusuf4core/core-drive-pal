// A support reply on Describe a meal: the coach function's own message, exactly as sent, and where to find help,
// as the coach screen shows it. Never hidden behind a tap. How these tests run: tests/README.md.
import { CRISIS_HELP, EATING_HELP } from "@4core/core/coach";
import { readDescribeReply } from "@4core/core/ai-logging";
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { SupportReply } from "../../src/components/coach/SupportReply";
import { t } from "../../src/lib/i18n";

const MESSAGE = "It sounds like food might feel hard right now. You don’t have to go through it alone.";

describe("SupportReply", () => {
  test("a reply with support and a message shows the message as sent, then the eating lines as links", async () => {
    const view = readDescribeReply({ ok: true, items: [], support: "eating", message: MESSAGE });
    const ui = await render(<SupportReply support={view.support!} />);
    expect(ui.getByText(MESSAGE)).toBeOnTheScreen();
    expect(ui.getByRole("header", { name: t("coach:help.title") })).toBeOnTheScreen();
    for (const h of EATING_HELP) expect(ui.getByText(h.name)).toBeOnTheScreen();
    expect(ui.getAllByRole("link").length).toBe(EATING_HELP.length);
    expect(ui.queryByText(t("coach:describe.nothingMatched"))).toBeNull();
  });

  test("self-harm shows the crisis lines", async () => {
    const ui = await render(<SupportReply support={{ kind: "self-harm", message: "Words from the server." }} />);
    expect(ui.getByText("Words from the server.")).toBeOnTheScreen();
    for (const h of CRISIS_HELP) expect(ui.getByText(h.name)).toBeOnTheScreen();
    expect(ui.getAllByRole("link").length).toBe(CRISIS_HELP.length);
  });

  test("each help line is at least 44 pt tall to tap", async () => {
    const ui = await render(<SupportReply support={{ kind: "eating", message: MESSAGE }} />);
    for (const link of ui.getAllByRole("link")) {
      const style = typeof link.props.style === "function" ? link.props.style({ pressed: false }) : link.props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style) : style;
      expect(flat.minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  test("with no message, the lines still show and nothing of our own is added", async () => {
    const ui = await render(<SupportReply support={{ kind: "eating", message: null }} />);
    for (const h of EATING_HELP) expect(ui.getByText(h.name)).toBeOnTheScreen();
    const texts = ui.container.queryAll((n) => typeof n.props.children === "string").map((n) => n.props.children as string);
    expect(texts.length).toBeGreaterThan(0);
    const ours = new Set([t("coach:help.title"), ...EATING_HELP.flatMap((h) => [h.name, h.how])]);
    expect(texts.filter((s) => !ours.has(s))).toEqual([]);
  });
});
