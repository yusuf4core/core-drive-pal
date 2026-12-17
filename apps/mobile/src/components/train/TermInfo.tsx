// The (i) beside an Advanced mode number: what it means, in a few lines.
import { t as tx } from "@/lib/i18n";
import { ADVANCED_TERMS, type TermId } from "@4core/core/advanced-training";
import { Info } from "lucide-react-native";
import { Alert, Pressable } from "react-native";
import { useColours } from "@/ui";

export function TermInfo({ term, size = 16 }: { term: TermId; size?: number }) {
  const c = useColours();
  const t = ADVANCED_TERMS[term];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tx("screens:train.termInfo.whatIs", { title: t.title })} hitSlop={12} onPress={() => Alert.alert(t.title, t.body)}>
      <Info size={size} color={c.textMuted} />
    </Pressable>
  );
}
