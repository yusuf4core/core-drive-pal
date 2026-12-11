import type { Reaction } from "@4core/core/messages";
import { Dumbbell, Flame, Heart, Laugh, ThumbsUp, type LucideIcon } from "lucide-react-native";

/** Each reaction's icon. Reactions are named and drawn, never emoji. */
export const REACTION_ICONS: Record<Reaction, LucideIcon> = { strong: Dumbbell, fire: Flame, clap: ThumbsUp, love: Heart, laugh: Laugh };
