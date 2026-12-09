import { Header } from "@/ui";
import { AvatarButton } from "./AvatarButton";

export function TabHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return <Header title={title} subtitle={subtitle} right={<AvatarButton />} />;
}
