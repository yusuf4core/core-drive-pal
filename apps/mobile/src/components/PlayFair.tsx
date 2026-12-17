// The Play fair pledge: one short full-screen sheet, once per account. No close button and no second option: the
// only way on is “I promise”, which is saved on the account and then carries on with what the member was doing.
// When it shows is packages/core/src/play-fair.ts.
import { t } from "@/lib/i18n";
import { PLAY_FAIR_COPY } from "@4core/core/play-fair";
import { useEffect } from "react";
import { AccessibilityInfo, Modal, Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { usePromisePlayFair } from "@/data/play-fair";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { closePlayFair, usePlayFairAsk } from "@/lib/play-fair";
import { Button, space, Text, useColours, useToast } from "@/ui";

/** Drawn once, above everything (the tab bar and sheets included), whenever the pledge has been asked for. */
export function PlayFair() {
  const ask = usePlayFairAsk();
  if (!ask) return null;
  // Android's back button does nothing here: there is no way past it but the promise.
  if (Platform.OS === "ios") return <FullWindowOverlay unstable_accessibilityContainerViewIsModal><PlayFairSheet /></FullWindowOverlay>;
  return <Modal visible animationType="fade" onRequestClose={() => undefined}><PlayFairSheet /></Modal>;
}

export function PlayFairSheet({ onPromise }: { onPromise?: () => void }) {
  const c = useColours();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const promise = usePromisePlayFair();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${PLAY_FAIR_COPY.title} ${PLAY_FAIR_COPY.body}`);
  }, []);

  const press = () => {
    if (onPromise) return onPromise();
    promise.mutate(undefined, {
      onSuccess: () => {
        haptic.success();
        closePlayFair()?.();
      },
      onError: () => toast(t("errors:components.playFair.couldNotSaveThatCheck"), "error"),
    });
  };

  const enter = (delay: number) => (still ? {} : { entering: FadeInDown.delay(delay).duration(400) });
  return (
    <Animated.View {...(still ? {} : { entering: FadeIn.duration(250) })} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", gap: space.md, padding: space.xl, paddingTop: insets.top + space.xl }}>
        <Animated.View {...enter(0)}>
          <Text variant="display" accessibilityRole="header">{PLAY_FAIR_COPY.title}</Text>
        </Animated.View>
        <Animated.View {...enter(120)}>
          <Text variant="body" tone="muted">{PLAY_FAIR_COPY.body}</Text>
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.xl) }}>
        <Button label={PLAY_FAIR_COPY.button} loading={promise.isPending} onPress={press} />
      </View>
    </Animated.View>
  );
}
