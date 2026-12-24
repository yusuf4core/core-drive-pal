# Mobile tests

Run with `bun test`, from the repository root or from `apps/mobile`. Most files here read the app's source or call pure
functions. The files in `components/` render the base components in `src/ui` with React Native Testing Library.

## Component tests

React Native cannot run under `bun test` (its JavaScript is Flow and talks to native modules), so `setup/native.tsx`
stands in for it and for the native modules `src/ui` imports. Bun loads that file before every test (`[test] preload`
in both `bunfig.toml` files). It also sets up the library's matchers and unmounts what a test drew after each test.

To write one:

- Put it in `components/<name>.test.tsx`. Import `render`, `fireEvent` and `waitFor` from
  `@testing-library/react-native/pure`, and the component from `../../src/ui/<File>` (not `@/ui`, which loads every
  screen helper).
- Use what `render` returns (`const ui = await render(...)`), not `screen`: under Bun, `screen` stays empty.
- Find things as a member would: `ui.getByRole("button", { name: "Save" })`, `getByLabelText`, `getByHintText`,
  `getByText`. Test IDs only as a last resort.
- Check what a member would notice: the name, role and state a screen reader gets (`toBeDisabled`, `toBeBusy`,
  `toBeChecked`, `toBeSelected`), that a press calls the handler once and a disabled one does not, errors said out
  loud, and the still version under Reduce Motion.
- Press with `fireEvent.press` (instant; it respects a disabled Pressable). `userEvent.press` works too but waits
  130 ms each time.
- Set the phone from `../setup/native`: `setReduceMotion`, `setBoldText`, `setPlatform`, `setTestPrefs`, and
  `native.rtl` or `native.fontScale` before rendering. `announcements`, `focusMoves` and `haptics` hold what
  VoiceOver was told to say, where focus was sent and which haptics played. Everything goes back to a light, English,
  left-to-right iPhone before each test.
- Never call `mock.module` in a test file. Bun applies it to the whole run, so it replaces these stand-ins for every
  file that runs after it and results depend on file order (`setup-guard.test.ts` fails on one). For iOS and Android,
  use `setPlatform`. `bun test --randomize` shuffles the order to check.
- A container that is not one element on a phone (a tab bar, a radio group) is not found by a role query: find it by
  its props (`ui.container.queryAll((n) => n.props.accessibilityRole === "tabbar")`).
- Words that come from the language files: look them up with `t()` from `../../src/lib/i18n`, so the test follows
  the copy.
- A component that needs a native module with no stand-in fails with an import error: add the smallest stand-in to
  `setup/native.tsx`, never in the test file.
- If a test shows a fault, do not change the test to pass: write it as “documents today's behaviour” and say so in
  the pull request.
