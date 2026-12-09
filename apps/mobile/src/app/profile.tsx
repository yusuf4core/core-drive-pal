import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useProfile } from "@/data/queries";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, useColours, useToast } from "@/ui";

export default function ProfileScreen() {
  const c = useColours();
  const toast = useToast();
  const { data: profile } = useProfile();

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
      <ListGroup>
        <ListRow label="Sign out" destructive onPress={signOut} />
      </ListGroup>
    </Screen>
  );
}
