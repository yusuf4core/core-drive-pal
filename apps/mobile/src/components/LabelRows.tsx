import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { labelRowsStack, mealHeaderStacks, ROW_GAP, type LabelRow } from "@/lib/label-rows";
import { useBoldText } from "@/ui/system-settings";

/**
 * One layout for a group of label and value rows: side by side while every row fits, or, once any would wrap, a
 * label line and a value line in every row. Put `onLayout` on the view that holds the rows.
 */
export function useLabelRows(rows: LabelRow[]) {
  const { fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const [width, setWidth] = useState(0);
  const stacked = labelRowsStack(rows, width, fontScale, bold);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width));
  return { stacked, onLayout };
}

/** The line, or two lines, that hold a row's label and value, in the group's layout. */
export function LabelRowLine({ stacked, children }: { stacked: boolean; children: ReactNode }) {
  return <View style={stacked ? { gap: 2 } : { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: ROW_GAP }}>{children}</View>;
}

/**
 * A meal card's title row: the title and its summary, with options and + Add beside them while both fit, or on a row
 * of their own below them once either would not, so the title only ever wraps between words.
 */
export function MealHeader({ title, summary, heading, buttons, buttonsRef }: { title: string; summary: string; heading: ReactNode; buttons: ReactNode; buttonsRef?: Ref<ComponentRef<typeof View>> }) {
  const { fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const [width, setWidth] = useState(0);
  const stacked = mealHeaderStacks(title, summary, width, fontScale, bold);
  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={stacked ? { gap: ROW_GAP } : { flexDirection: "row", alignItems: "center", gap: ROW_GAP }}>
      {heading}
      <View ref={buttonsRef} style={{ flexDirection: "row", alignItems: "center", gap: ROW_GAP }}>{buttons}</View>
    </View>
  );
}
