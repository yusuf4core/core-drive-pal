// The toast's onGone (a log's Undo holding back its celebrations, lib/celebrations.ts) and the VoiceOver copy a sheet
// holds (ToastInSheet), laid out as the drawn toast is. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render, waitFor } from "@testing-library/react-native/pure";
import { StyleSheet, Text } from "react-native";
import { ToastInSheet, ToastProvider, useToast } from "../../src/ui/Toast";
import { native } from "../setup/native";

type Said = { message: string; durationMs?: number };

function Screen({ said, onUndo, onGone }: { said: Said[]; onUndo: () => void; onGone: (message: string) => void }) {
  const toast = useToast();
  return (
    <>
      {said.map((s) => (
        <Text key={s.message} accessibilityRole="button" onPress={() => toast(s.message, "default", { action: { label: "Undo", onPress: onUndo }, onGone: () => onGone(s.message), ...(s.durationMs ? { durationMs: s.durationMs } : {}) })}>
          {`Say ${s.message}`}
        </Text>
      ))}
      <ToastInSheet />
    </>
  );
}

function draw(said: Said[]) {
  const gone: string[] = [];
  let undone = 0;
  const tree = (
    <ToastProvider>
      <Screen said={said} onUndo={() => undone++} onGone={(m) => gone.push(m)} />
    </ToastProvider>
  );
  return { tree, gone, undone: () => undone };
}

describe("onGone", () => {
  test("called once when the toast's time runs out", async () => {
    const d = draw([{ message: "Water logged", durationMs: 30 }]);
    const ui = await render(d.tree);
    await fireEvent.press(ui.getByRole("button", { name: "Say Water logged" }));
    expect(d.gone).toEqual([]);
    await waitFor(() => expect(ui.queryByText("Water logged")).toBeNull());
    expect(d.gone).toEqual(["Water logged"]);
  });

  test("called when another toast takes its place, and when it is dismissed", async () => {
    const d = draw([{ message: "Water logged" }, { message: "Walk logged" }]);
    const ui = await render(d.tree);
    await fireEvent.press(ui.getByRole("button", { name: "Say Water logged" }));
    await fireEvent.press(ui.getByRole("button", { name: "Say Walk logged" }));
    expect(d.gone).toEqual(["Water logged"]);
    await fireEvent(ui.getByText("Walk logged").parent!, "accessibilityEscape");
    expect(d.gone).toEqual(["Water logged", "Walk logged"]);
  });

  test("not called when Undo is used, from the toast or from the sheet's copy", async () => {
    const d = draw([{ message: "Water logged" }]);
    const ui = await render(d.tree);
    await fireEvent.press(ui.getByRole("button", { name: "Say Water logged" }));
    await fireEvent.press(ui.getByText("Undo"));
    await fireEvent.press(ui.getByRole("button", { name: "Say Water logged" }));
    const copy = ui.getAllByRole("button", { name: "Undo" }).find((n) => n.props.onAccessibilityTap)!;
    await fireEvent(copy, "accessibilityTap");
    expect(d.undone()).toBe(2);
    expect(d.gone).toEqual([]);
  });
});

describe("the sheet's copy sits on the drawn toast", () => {
  const flat = (n: { props: { style?: unknown } }) => StyleSheet.flatten(n.props.style as never) as Record<string, unknown>;
  const withoutInk = (s: Record<string, unknown>) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "backgroundColor" && k !== "opacity"));

  for (const fontScale of [1, 3.1]) {
    test(`same place, same pill, Undo in the same spot (text size ${fontScale})`, async () => {
      native.fontScale = fontScale;
      const d = draw([{ message: "Walk logged" }]);
      const ui = await render(d.tree);
      await fireEvent.press(ui.getByRole("button", { name: "Say Walk logged" }));
      const drawn = ui.getByText("Walk logged").parent!;
      const copyWords = ui.getByRole("alert", { name: "Walk logged" });
      const copyPill = copyWords.parent!;
      // The pill: everything but its colour.
      expect(flat(copyPill)).toEqual(withoutInk(flat(drawn)));
      // The place: the same insets from the edges and the bottom, centred.
      expect(flat(copyPill.parent!)).toEqual(flat(drawn.parent!));
      // Undo: the same box as the drawn button, so the focus box is on the drawn word.
      const copyUndo = ui.getAllByRole("button", { name: "Undo" }).find((n) => n.props.onAccessibilityTap)!;
      const drawnUndo = ui.getByText("Undo").parent!;
      expect(flat(copyUndo)).toEqual(withoutInk(flat(drawnUndo)));
      // The words take the drawn words' room, in clear ink, hidden from VoiceOver (the view around them is read).
      const words = copyWords.children[0] as { props: Record<string, unknown> };
      expect(words.props.children).toBe("Walk logged");
      expect(flat(words as never).color).toBe("transparent");
      expect(words.props.accessibilityElementsHidden).toBe(true);
    });
  }
});
