// Icons that point a way, flipped in a right-to-left language: import these from "@/ui" rather than from lucide.
// Icons that show a thing (a clock, a dumbbell) or a real direction (up, down, play) come from lucide as they are.
import { ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon, type LucideIcon, type LucideProps, Send as SendIcon } from "lucide-react-native";
import { mirrored } from "./direction";

function pointing(Icon: LucideIcon, name: string): LucideIcon {
  const Pointing = (props: LucideProps) => <Icon {...props} style={[mirrored(), props.style] as LucideProps["style"]} />;
  Pointing.displayName = name;
  return Pointing as unknown as LucideIcon;
}

export const ChevronLeft = pointing(ChevronLeftIcon, "ChevronLeft");
export const ChevronRight = pointing(ChevronRightIcon, "ChevronRight");
export const Send = pointing(SendIcon, "Send");
