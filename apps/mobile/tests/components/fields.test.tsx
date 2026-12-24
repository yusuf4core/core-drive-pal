// TextField and ErrorText, rendered: the field's spoken name, its hint, an error joining the name, the password
// switch, and an error said out loud (VoiceOver's announcement on iOS, a live region on Android). When an error is
// said is announcer.ts, tested on its own in announcer.test.ts. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render, waitFor } from "@testing-library/react-native/pure";
import { StyleSheet } from "react-native";
import { t } from "../../src/lib/i18n";
import { ErrorText } from "../../src/ui/ErrorText";
import { TextField } from "../../src/ui/TextField";
import { touch } from "../../src/ui/tokens";
import { announcements, focusMoves, setPlatform } from "../setup/native";

const showPassword = () => t("screens:ui.access.showPassword");
const withError = (name: string, error: string) => t("screens:ui.access.fieldWithError", { name, error });

describe("TextField", () => {
  test("the input is named by its label, with the hint as its hint", async () => {
    const ui = await render(<TextField label="Email" hint="We send your code here" value="" />);
    const input = ui.getByLabelText("Email");
    expect(input.type).toBe("TextInput");
    expect(ui.getByHintText("We send your code here")).toBe(input);
    expect(ui.getByText("We send your code here")).toBeOnTheScreen();
  });

  test("the visible label is hidden from screen readers, so a swipe hears the name once, on the field", async () => {
    const ui = await render(<TextField label="Email" value="" />);
    expect(ui.queryByText("Email")).toBeNull();
    expect(ui.getByText("Email", { includeHiddenElements: true })).not.toBeVisible();
    expect(ui.getAllByLabelText("Email")).toHaveLength(1);
  });

  test("typing reaches onChangeText", async () => {
    const typed: string[] = [];
    const ui = await render(<TextField label="Name" value="" onChangeText={(text) => typed.push(text)} />);
    await fireEvent.changeText(ui.getByLabelText("Name"), "Sam");
    expect(typed).toEqual(["Sam"]);
  });

  test("an error joins the field's name, replaces the hint, and the red line is not read a second time", async () => {
    const error = "Enter an email address like name@example.com";
    const ui = await render(<TextField label="Email" hint="We send your code here" error={error} value="sam" />);
    const input = ui.getByLabelText(withError("Email", error));
    expect(input.props.accessibilityHint).toBeUndefined();
    expect(ui.queryByText("We send your code here")).toBeNull();
    // On screen, but hidden from screen readers.
    expect(ui.queryByText(error)).toBeNull();
    expect(ui.getByText(error, { includeHiddenElements: true })).not.toBeVisible();
  });

  test("on iOS an error that appears is said once", async () => {
    const error = "Too short";
    const ui = await render(<TextField label="Password" value="ab" />);
    expect(announcements).toEqual([]);
    await ui.rerender(<TextField label="Password" value="ab" error={error} />);
    expect(announcements).toEqual([error]);
    await ui.rerender(<TextField label="Password" value="ab" error={error} />);
    expect(announcements).toEqual([error]);
  });

  test("on a submit, screen reader focus moves to the field with the error instead of a second announcement", async () => {
    const error = "Too short";
    const ui = await render(<TextField label="Password" value="ab" error={error} attempt={0} />);
    expect(announcements).toEqual([error]);
    await ui.rerender(<TextField label="Password" value="ab" error={error} attempt={1} />);
    expect(focusMoves).toHaveLength(1);
    expect(announcements).toEqual([error]);
  });

  test("a quiet field (another error is said first) says nothing", async () => {
    await render(<TextField label="Password" value="ab" error="Too short" quiet />);
    expect(announcements).toEqual([]);
  });

  describe("password", () => {
    const field = (value = "secret") => <TextField label="Password" value={value} secureTextEntry />;

    test("hidden at first, with a Show password switch that is off", async () => {
      const ui = await render(field());
      expect(ui.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
      expect(ui.getByRole("switch", { name: showPassword() })).not.toBeChecked();
    });

    test("the switch shows it and says it is on, and hides it again", async () => {
      const ui = await render(field());
      await fireEvent.press(ui.getByRole("switch", { name: showPassword() }));
      expect(ui.getByRole("switch", { name: showPassword() })).toBeChecked();
      expect(ui.getByLabelText("Password")).toHaveProp("secureTextEntry", false);
      await fireEvent.press(ui.getByRole("switch", { name: showPassword() }));
      expect(ui.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
    });

    test("the switch sits at the end of the field and the text stops short of it, in either direction", async () => {
      const ui = await render(field());
      const eye = ui.getByRole("switch", { name: showPassword() });
      expect(eye).toHaveStyle({ position: "absolute", end: 2 });
      expect(eye.props.style.right).toBeUndefined();
      expect(eye.props.style.left).toBeUndefined();
      const input = ui.getByLabelText("Password");
      expect(input).toHaveStyle({ paddingEnd: touch + 4 });
      expect(StyleSheet.flatten(input.props.style).paddingRight).toBeUndefined();
    });
  });
});

describe("ErrorText", () => {
  test("with no error nothing is drawn", async () => {
    const ui = await render(<ErrorText>{null}</ErrorText>);
    expect(ui.toJSON()).toBeNull();
    expect(announcements).toEqual([]);
  });

  test("an error is drawn and, on iOS, said when it appears", async () => {
    const ui = await render(<ErrorText>That code didn’t work</ErrorText>);
    expect(ui.getByText("That code didn’t work")).toBeOnTheScreen();
    expect(announcements).toEqual(["That code didn’t work"]);
  });

  test("pressing the button again says the same error again", async () => {
    const ui = await render(<ErrorText attempt={1}>That code didn’t work</ErrorText>);
    await ui.rerender(<ErrorText attempt={1}>That code didn’t work</ErrorText>);
    expect(announcements).toHaveLength(1);
    await ui.rerender(<ErrorText attempt={2}>That code didn’t work</ErrorText>);
    expect(announcements).toEqual(["That code didn’t work", "That code didn’t work"]);
  });

  test("quiet while another error is said first", async () => {
    await render(<ErrorText quiet>That code didn’t work</ErrorText>);
    expect(announcements).toEqual([]);
  });

  test("on Android it is said through a polite live region that stays mounted, never as an announcement", async () => {
    setPlatform("android");
    const ui = await render(<ErrorText>{null}</ErrorText>);
    const region = () => ui.container.queryAll((n) => n.props.accessibilityLiveRegion === "polite");
    expect(region()).toHaveLength(1);
    await ui.rerender(<ErrorText>That code didn’t work</ErrorText>);
    await waitFor(() => expect(region()[0]).toHaveTextContent("That code didn’t work"));
    expect(announcements).toEqual([]);
  });
});
