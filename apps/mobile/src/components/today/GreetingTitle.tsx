// Today's title. The iOS large title is a single line that never wraps or grows with the text size, so each form is
// measured in the same font first, and the title is the first that fits: "Good afternoon, Jake", then "Hi Jake",
// then "Good afternoon" (greetingTitle in core).
import { greeting, greetingTitle, hiGreeting } from "@4core/core/greeting";
import { Stack } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useGreetingClock } from "@/lib/greeting";
import { fonts, Text } from "@/ui";

// iOS large titles are 34 pt, inside the system margins: 16 pt a side, 20 pt on the widest phones (414 pt and up).
const LARGE_TITLE_SIZE = 34;
const titleRoom = (screenWidth: number) => screenWidth - (screenWidth >= 414 ? 40 : 32);

/** `now` is for the dev preview only; the app uses the phone's clock. */
export function GreetingTitle({ firstName, now: fixedNow }: { firstName?: string | null; now?: Date }) {
  const clock = useGreetingClock();
  const now = fixedNow ?? clock;
  const { width } = useWindowDimensions();
  const [widths, setWidths] = useState<Record<string, number>>({});
  const name = firstName?.trim();
  const forms = name ? [greeting(now, name), hiGreeting(name)] : [];
  // Until a form is measured it counts as fitting, so the title does not flicker on the first frame.
  const fits = (text: string | undefined) => !text || widths[text] === undefined || widths[text] <= titleRoom(width);
  const title = greetingTitle(now, name, { full: fits(forms[0]), hi: fits(forms[1]) });
  return (
    <>
      <Stack.Screen options={{ title }} />
      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: 10000, opacity: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {forms.map((text) => (
          <Text
            key={text}
            allowFontScaling={false}
            numberOfLines={1}
            style={{ fontFamily: fonts.display, fontSize: LARGE_TITLE_SIZE, lineHeight: 46, alignSelf: "flex-start" }}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              setWidths((all) => (all[text] === w ? all : { ...all, [text]: w }));
            }}
          >
            {text}
          </Text>
        ))}
      </View>
    </>
  );
}
