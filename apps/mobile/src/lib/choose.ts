import { showOptions } from "@/ui/OptionSheet";

export type Choice = { label: string; onPress: () => void; destructive?: boolean };

/** A short list of things to do, as the phone shows one (ui/OptionSheet.tsx): every choice, then Cancel. */
export function choose(title: string | undefined, choices: Choice[]): void {
  showOptions({ ...(title ? { title } : {}), options: choices });
}
