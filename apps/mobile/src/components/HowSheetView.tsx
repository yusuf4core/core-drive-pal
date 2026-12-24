// “How this is worked out”: draws one sheet from core (how-worked-out.ts). It reads and writes nothing itself, so the
// screen (app/how/[topic].tsx) and the development preview (app/dev/under-18.tsx) both draw it.
import { t as tx } from "@/lib/i18n";
import { HOW_TITLE, type HowSheet, type HowTable } from "@4core/core/how-worked-out";
import { ExternalLink } from "lucide-react-native";
import { Linking, Pressable, useWindowDimensions, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { radius, space, Text, useColours } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

export function HowSheetView({ sheet }: { sheet: HowSheet }) {
  const c = useColours();
  return (
    <SheetScreen fit title={HOW_TITLE()} subtitle={sheet.about}>
      <View style={{ gap: space.sm }}>
        {sheet.lines.map((line) => <Text key={line}>{line}</Text>)}
      </View>
      {sheet.tables.map((t, i) => <Table key={i} table={t} />)}
      {sheet.notes.length ? (
        <View style={{ gap: space.xs }}>
          {sheet.notes.map((n) => <Text key={n} variant="caption" tone="muted">{n}</Text>)}
        </View>
      ) : null}
      {sheet.sources.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{tx("screens:how.topic.sources")}</SectionLabel>
          {sheet.sources.map((s) => (
            <Pressable
              key={s.url}
              onPress={() => void Linking.openURL(s.url)}
              accessibilityRole="link"
              accessibilityLabel={spokenLine(s.label, s.text)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48, opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="label">{s.label}</Text>
                <Text variant="caption" tone="muted">{s.text}</Text>
              </View>
              <ExternalLink size={16} color={c.accentText} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </SheetScreen>
  );
}

/** A small table. At large text sizes a wide one stacks: each row’s name, then each value on its own line. */
function Table({ table }: { table: HowTable }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const columns = table.rows[0]?.length ?? 0;
  const wide = columns > 2;
  const stacked = fontScale > (wide ? 1.2 : 1.6) && columns > 1;
  const head = table.head;
  return (
    <View style={{ gap: space.sm }}>
      {table.title ? <SectionLabel>{table.title}</SectionLabel> : null}
      <View style={{ backgroundColor: c.surface2, borderRadius: radius.inner, paddingHorizontal: space.lg, paddingVertical: space.xs }}>
        {head && !stacked ? (
          <View style={{ flexDirection: "row", gap: space.sm, paddingVertical: space.sm }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {head.map((h, i) => <Text key={h} variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit style={cell(i, wide)}>{h}</Text>)}
          </View>
        ) : null}
        {table.rows.map(([name = "", ...values], r) => (
          <View
            key={name}
            accessible
            accessibilityLabel={[name, ...values.map((v, i) => (head && wide ? `${head[i + 1]} ${v}` : v))].join(", ")}
            style={{ flexDirection: stacked ? "column" : "row", gap: stacked ? space.xxs : space.sm, paddingVertical: space.sm, borderTopWidth: r || (head && !stacked) ? 1 : 0, borderTopColor: c.border }}
          >
            <Text variant={columns > 1 ? "label" : "body"} style={stacked ? undefined : cell(0, wide)}>{name}</Text>
            {values.map((v, i) => (
              <Text key={i} variant="caption" style={[{ fontVariant: ["tabular-nums"] }, stacked ? undefined : cell(i + 1, wide)]}>{stacked && wide && head ? `${head[i + 1]}: ${v}` : v}</Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const cell = (i: number, wide: boolean) => ({ flex: i === 0 && wide ? 1.5 : 1, textAlign: i === 0 ? ("left" as const) : ("right" as const) });
