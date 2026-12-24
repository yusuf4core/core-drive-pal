# Pre-release checklist

Work through this before every App Store or Google Play build.

## The app starts and runs with no warnings

1. Start Metro fresh (a long-running Metro can print stale resolution warnings for files added after it started):

   ```bash
   cd apps/mobile && bunx expo start --dev-client --clear
   ```

2. In the simulator, as a seeded member (`bun run test:sim-user`), launch the app and open: Today, Fuel, Train, Squad,
   + Log, Profile and every settings page under it, Progress, Why this plan and Streak.
3. Pass when:
   - no yellow “Open debugger to view warnings” banner appears and no red error screen appears, and
   - the Metro terminal shows no `WARN` or `ERROR` lines except the two silenced in `apps/mobile/src/app/_layout.tsx`
     (`LogBox.ignoreLogs`), each explained there. Any new entry in that list needs a comment saying why it is not a fault.
4. A require cycle warning (`Require cycle: ...`) always fails: move the shared code into its own file.

## On a phone

1. Password field (Profile > Password, never submit), on a real iPhone with a password manager:
   - hidden, type, show, Select All, type one letter: only that letter remains;
   - show, hide, type a letter: the whole password is kept and the letter added;
   - type, hide, open another screen and come back, type a letter: the field holds only that letter, as on any iPhone password field;
   - hide while focused, move the caret off the end, type a letter: only that letter remains;
   - sign-in with a wrong password, tap back into the field and retype: the sign-in goes through;
   - hidden, Select All, type a letter: only that letter;
   - hide, Select All, delete, wait, type: only the new letter;
   - backspace after hiding empties the field and turns Continue off;
   - autofill, the suggested strong password and paste each fill exactly what they offer.
2. TalkBack: a field error on blur, on submit and on a second submit, said once.
