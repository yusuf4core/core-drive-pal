import { useState, type ReactNode } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { labelRowsStack, ROW_GAP, type LabelRow } from "@/lib/label-rows";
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
