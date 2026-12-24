import { t as tx } from "@/lib/i18n";
import { spaceUnits } from "@4core/core/portion";
import { draftErrors, draftFoodChanged, draftNutrients, draftTotal, foodSourceLabel, setAmount, setMacro, setName, setUnit, unitsFor, type FoodDraft, type MacroKey } from "@4core/core/fuel";
import type { PortionUnit } from "@4core/core/log";
import { useState } from "react";
import { TextInput, useWindowDimensions, View } from "react-native";
import { macroBoxColumns } from "@4core/core/display";
import { haptic } from "@/lib/haptics";
import { Chip, fonts, radius, SegmentedControl, space, Text, TextField, useColours } from "@/ui";

const UNIT_LABEL: Record<PortionUnit, string> = { get serving() { return tx("screens:fuel.draftEditor.servings"); }, get g() { return tx("screens:fuel.draftEditor.grams"); }, get ml() { return tx("screens:fuel.draftEditor.millilitres"); } };
const PRESETS: Record<PortionUnit, number[]> = { serving: [0.5, 1, 1.5, 2], g: [50, 100, 150, 200], ml: [100, 250, 330, 500] };
const MACROS: Array<{ key: MacroKey; label: string; unit: string }> = [
  { key: "kcal", get label() { return tx("screens:fuel.draftEditor.kcal"); }, unit: "" },
  { key: "protein", get label() { return tx("screens:fuel.draftEditor.protein"); }, unit: "g" },
  { key: "carbs", get label() { return tx("screens:fuel.draftEditor.carbs"); }, unit: "g" },
  { key: "fat", get label() { return tx("screens:fuel.draftEditor.fat"); }, unit: "g" },
];

/** Portion, unit, name and macros of one food, all editable, with live calories and macros. */
export function DraftEditor({ draft, onChange }: { draft: FoodDraft; onChange: (d: FoodDraft) => void }) {
  const c = useColours();
  const units = unitsFor(draft);
  const errors = draftErrors(draft);
  const totals = draftNutrients(draft);
  const source = foodSourceLabel(draft.foodId, draft.kind);
  const total = draftTotal(draft);
  // Four boxes to a row, then two, then one as the text grows, so every number shows whole.
  const { fontScale } = useWindowDimensions();
  const columns = macroBoxColumns(fontScale);
  const rows = Array.from({ length: Math.ceil(MACROS.length / columns) }, (_, i) => MACROS.slice(i * columns, i * columns + columns));
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <TextField label={tx("screens:fuel.draftEditor.name")} value={draft.name} onChangeText={(t) => onChange(setName(draft, t))} error={errors.name} autoCapitalize="sentences" returnKeyType="done" />
        {source ? <Text variant="caption" tone="muted">{tx("screens:fuel.draftEditor.from", { source })}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:fuel.draftEditor.portion")}</Text>
        {units.length > 1 ? (
          <SegmentedControl role="choice" accessibilityLabel={tx("screens:fuel.draftEditor.portion")} options={units.map((u) => ({ value: u, label: UNIT_LABEL[u] }))} value={draft.unit} onChange={(u) => { haptic.selection(); onChange(setUnit(draft, u)); }} />
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <NumberInput label={draft.unit === "serving" ? tx("screens:fuel.draftEditor.servings") : draft.unit === "g" ? tx("screens:fuel.draftEditor.grams") : tx("screens:fuel.draftEditor.millilitres")} value={draft.amount} onCommit={(n) => onChange(setAmount(draft, n))} width={96} invalid={!!errors.amount} />
          <Text variant="body" tone="muted" style={{ flexShrink: 1 }}>{draft.unit === "serving" ? tx("screens:fuel.draftEditor.servingsOf", { count: draft.amount, size: spaceUnits(draft.servingLabel) }) : draft.unit}</Text>
        </View>
        {total && !errors.amount ? <Text variant="label" tone="muted" accessibilityLiveRegion="polite">{total}</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {PRESETS[draft.unit].map((v) => (
            <Chip key={v} label={draft.unit === "serving" ? tx("screens:fuel.draftEditor.presetServings", { value: v }) : tx("screens:fuel.draftEditor.presetAmount", { value: v, unit: draft.unit })} selected={draft.amount === v} onPress={() => { haptic.selection(); onChange(setAmount(draft, v)); }} />
          ))}
        </View>
        {errors.amount ? <Text variant="caption" tone="danger">{errors.amount}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:fuel.draftEditor.caloriesAndMacros")}</Text>
        <View style={{ gap: space.md, backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md }}>
          {rows.map((row) => (
            <View key={row.map((m) => m.key).join("-")} style={{ flexDirection: "row", gap: space.sm }}>
              {row.map((m) => (
                <View key={m.key} style={{ flex: 1, minWidth: 0, alignItems: "center", gap: space.xs }}>
                  <Text variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{m.label}</Text>
                  <NumberInput label={m.unit ? tx("screens:fuel.draftEditor.inGrams", { label: m.label }) : m.label} value={totals[m.key]} onCommit={(n) => onChange(setMacro(draft, m.key, n))} suffix={m.unit} />
                </View>
              ))}
            </View>
          ))}
        </View>
        <Text variant="caption" tone="muted">{draft.shared && draftFoodChanged(draft) ? tx("screens:fuel.draftEditor.savedAsYourOwnVersion") : tx("screens:fuel.draftEditor.tapANumberToChange")}</Text>
      </View>
    </View>
  );
}

/** A number that can be typed freely and shows the live value when not being edited. */
export function NumberInput({ label, value, onCommit, width, suffix, invalid = false }: { label: string; value: number; onCommit: (n: number) => void; width?: number; suffix?: string; invalid?: boolean }) {
  const c = useColours();
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? `${Math.round(value * 10) / 10}`;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", width, alignSelf: width ? undefined : "stretch", minHeight: 44, borderRadius: radius.inner, borderWidth: 1, borderColor: invalid ? c.danger : c.borderStrong, backgroundColor: c.inputBg, paddingHorizontal: space.sm }}>
      <TextInput
        accessibilityLabel={label}
        value={shown}
        keyboardType="decimal-pad"
        returnKeyType="done"
        selectTextOnFocus
        onFocus={() => setText(shown)}
        onChangeText={(t) => {
          setText(t);
          const n = Number(t.replace(",", "."));
          if (t.trim() !== "" && Number.isFinite(n)) onCommit(n);
        }}
        onBlur={() => setText(null)}
        style={{ flex: 1, minWidth: 24, color: c.text, fontFamily: fonts.bodyBold, fontSize: 16, textAlign: "center", fontVariant: ["tabular-nums"], paddingVertical: space.sm }}
      />
      {suffix ? <Text variant="caption" tone="muted" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{suffix}</Text> : null}
    </View>
  );
}
