// Today's title: "Good morning, Sam". The iOS large title is a single line that never wraps or grows with the text
// size, so the full greeting is measured in the same font first. If the name would be cut off, the title is the
// greeting alone.
import { greeting, greetingTitle } from "@4core/core/greeting";
import { Stack } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useGreetingClock } from "@/lib/greeting";
import { fonts, Text } from "@/ui";

// iOS large titles are 34 pt, inside the system margins: 16 pt a side, 20 pt on the widest phones (414 pt and up).
const LARGE_TITLE_SIZE = 34;
const titleRoom = (screenWidth: number) => screenWidth - (screenWidth >= 414 ? 40 : 32);

export function GreetingTitle({ firstName }: { firstName?: string | null }) {
  const now = useGreetingClock();
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = useState<{ text: string; width: number } | null>(null);
  const full = greeting(now, firstName);
  const fits = measured?.text === full ? measured.width <= titleRoom(width) : true;
  return (
    <>
      <Stack.Screen options={{ title: greetingTitle(now, firstName, fits) }} />
      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: 10000, opacity: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={{ fontFamily: fonts.display, fontSize: LARGE_TITLE_SIZE, lineHeight: 46, alignSelf: "flex-start" }}
          onLayout={(e) => setMeasured({ text: full, width: e.nativeEvent.layout.width })}
        >
          {full}
        </Text>
      </View>
    </>
  );
}
