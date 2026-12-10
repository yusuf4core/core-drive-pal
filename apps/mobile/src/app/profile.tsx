import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { LOG_BUTTON_SIDE_LABEL } from "@4core/core/display";
import { useProfile } from "@/data/queries";
import { useDisplay } from "@/lib/display";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, useColours, useToast } from "@/ui";

export default function ProfileScreen() {
  const c = useColours();
  const toast = useToast();
  const { data: profile } = useProfile();
  const { logButtonSide } = useDisplay();

  const signOut = async () => {
    const { error } = await db.auth.signOut();
    if (error) toast("Could not sign out. Try again.", "error");
  };

  return (
    <Screen header={<Header title="Profile" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Account">
        <ListRow label="Name" value={profile?.first_name ?? ""} />
        <ListRow label="Username" value={profile?.username ? `@${profile.username}` : "Not set"} />
      </ListGroup>
      <ListGroup title="Progress">
        <ListRow label="Muscle map" detail="Your level for each muscle" onPress={() => router.push({ pathname: "/progress", params: { tab: "map" } })} />
        <ListRow label="Progress photos" detail="Private to you" onPress={() => router.push({ pathname: "/progress", params: { tab: "photos" } })} />
      </ListGroup>
      <ListGroup title="Settings">
        <ListRow label="Display" detail={`Log button on the ${LOG_BUTTON_SIDE_LABEL[logButtonSide].toLowerCase()}`} onPress={() => router.push("/settings/display")} />
        <ListRow label="Progress" detail="Body diagram, photos and reminders" onPress={() => router.push("/settings/progress")} />
      </ListGroup>
      <ListGroup>
        <ListRow label="Sign out" destructive onPress={signOut} />
      </ListGroup>
    </Screen>
  );
}
