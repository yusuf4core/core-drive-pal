// Settings: every choice in one place, in ten sections. Each opens its own page.
import { THEME_LABEL } from "@4core/core/preferences";
import { router } from "expo-router";
import { Bell, ChevronLeft, CircleHelp, CreditCard, Dumbbell, Info, Palette, Ruler, ShieldCheck, User, Utensils } from "lucide-react-native";
import { SettingsIcon } from "@/components/settings/SettingsIcon";
import { useProfile } from "@/data/queries";
import { useAdvancedMode } from "@/lib/advanced-mode";
import { usePrefs } from "@/lib/prefs";
import { Header, IconButton, ListGroup, ListRow, Screen, useColours } from "@/ui";

export default function SettingsScreen() {
  const c = useColours();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const advanced = useAdvancedMode();
  const u = prefs.units;
  const on = Object.values(prefs.notifications).filter((v) => v === true).length - (prefs.notifications.quietHours ? 1 : 0);
  return (
    <Screen header={<Header title="Settings" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow icon={<SettingsIcon icon={User} />} label="Account" detail={profile?.username ? `${profile.first_name}, @${profile.username}` : "Photo, name, email and password"} onPress={() => router.push("/settings/account")} />
      </ListGroup>
      <ListGroup>
        <ListRow icon={<SettingsIcon icon={Palette} />} label="Appearance" value={THEME_LABEL[prefs.theme]} onPress={() => router.push("/settings/appearance")} />
        <ListRow icon={<SettingsIcon icon={Ruler} />} label="Units and formats" value={`${u.weight}, ${u.distance}`} onPress={() => router.push("/settings/units")} />
      </ListGroup>
      <ListGroup>
        <ListRow icon={<SettingsIcon icon={Dumbbell} />} label="Training" detail={advanced ? "Advanced mode on" : "Plan, rest and warm-ups"} onPress={() => router.push("/settings/training")} />
        <ListRow icon={<SettingsIcon icon={Utensils} />} label="Nutrition" detail="Targets and water" onPress={() => router.push("/settings/nutrition")} />
        <ListRow icon={<SettingsIcon icon={Bell} />} label="Notifications" value={`${on} on`} onPress={() => router.push("/settings/notifications")} />
        <ListRow icon={<SettingsIcon icon={ShieldCheck} />} label="Privacy and safety" detail="Visibility, messages, blocked, consent" onPress={() => router.push("/settings/privacy")} />
      </ListGroup>
      <ListGroup>
        <ListRow icon={<SettingsIcon icon={CircleHelp} />} label="Help and feedback" detail="Report a bug, ideas, contact us" onPress={() => router.push("/settings/help")} />
        <ListRow icon={<SettingsIcon icon={CreditCard} />} label="Subscription" detail="4Core Plus" onPress={() => router.push("/settings/subscription")} />
        <ListRow icon={<SettingsIcon icon={Info} />} label="About" detail="Version, terms and licences" onPress={() => router.push("/settings/about")} />
      </ListGroup>
    </Screen>
  );
}
