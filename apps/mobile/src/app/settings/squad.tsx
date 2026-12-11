// Squad settings: whether friends can find you, posting, leagues and who you have blocked.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Alert } from "react-native";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useBlocked, useFriendActions } from "@/data/squad";
import { Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

export default function SquadSettings() {
  const c = useColours();
  const toast = useToast();
  const s = useSettings().data;
  const update = useUpdateSettings();
  const blocked = useBlocked();
  const { unblock } = useFriendActions();
  const change = (patch: Parameters<typeof update.mutate>[0]) => update.mutate(patch, { onError: () => toast("Could not save. Check your connection.", "error") });
  return (
    <Screen header={<Header title="Squad" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {s ? (
        <>
          <ListGroup>
            <ListRow label="Squad" detail="Friends can find you and add you" toggle={{ value: s.squad_on, onChange: (v) => change({ squad_on: v }) }} />
            {s.squad_on ? <ListRow label="Posts and comments" detail="Friends see the workouts you post" toggle={{ value: s.posts_on, onChange: (v) => change({ posts_on: v }) }} /> : null}
          </ListGroup>
          {s.squad_on ? (
            <ListGroup title="Leagues">
              <ListRow label="Weekly leagues" detail="With members at your level" toggle={{ value: s.leagues, onChange: (v) => change({ leagues: v }) }} />
              {s.leagues ? <ListRow label="Show my first name" detail="Otherwise only friends see it. Everyone else sees Member." toggle={{ value: s.league_name, onChange: (v) => change({ league_name: v }) }} /> : null}
            </ListGroup>
          ) : null}
        </>
      ) : null}
      {blocked.data?.length ? (
        <ListGroup title="Blocked">
          {blocked.data.map((p) => (
            <ListRow
              key={p.id}
              label={p.firstName}
              {...(p.username ? { detail: `@${p.username}` } : {})}
              value="Unblock"
              onPress={() => Alert.alert(`Unblock ${p.firstName}?`, "You can find each other again. You won’t be friends until one of you asks.", [
                { text: "Cancel", style: "cancel" },
                { text: "Unblock", onPress: () => unblock.mutate(p.id, { onSuccess: () => toast(`${p.firstName} is unblocked.`), onError: () => toast("Could not unblock. Check your connection.", "error") }) },
              ])}
            />
          ))}
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Friends only ever see your first name, username, photo, streak, level and weekly XP, and the workouts you post. Your food, body and health are never shown.</Text>
    </Screen>
  );
}
