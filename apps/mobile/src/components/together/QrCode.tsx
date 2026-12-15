// A QR code for a training-together session, drawn with react-native-svg. The `qrcode` package only encodes it (plain
// JavaScript), so no native module is needed. Black on white in both themes, so every camera reads it.
import { create } from "qrcode";
import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";
import { fixed } from "@/ui";

export function QrCode({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const { path, cells } = useMemo(() => {
    const qr = create(value, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path: d, cells: n + 8 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} accessibilityRole="image" accessibilityLabel={label}>
      <Rect x={0} y={0} width={cells} height={cells} fill={fixed.white} />
      <Path d={path} fill={fixed.black} />
    </Svg>
  );
}
