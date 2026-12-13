// The (i) beside an Advanced mode number: what it means, in a few lines.
import { ADVANCED_TERMS, type TermId } from "@4core/core/advanced-training";
import { Info } from "lucide-react-native";
import { Alert, Pressable } from "react-native";
import { useColours } from "@/ui";

export function TermInfo({ term, size = 16 }: { term: TermId; size?: number }) {
  const c = useColours();
  const t = ADVANCED_TERMS[term];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`What is ${t.title}?`} hitSlop={12} onPress={() => Alert.alert(t.title, t.body)}>
      <Info size={size} color={c.textMuted} />
    </Pressable>
  );
}
