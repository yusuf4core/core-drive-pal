import { t } from "@/lib/i18n";
import { Users } from "lucide-react-native";
import { useUpdateSettings } from "@/data/progress";
import { EmptyState, useColours, useToast } from "@/ui";

/** Squad is off: what turning it on means, and one button. */
export function SquadOff() {
  const c = useColours();
  const toast = useToast();
  const update = useUpdateSettings();
  return (
    <EmptyState
      icon={<Users size={40} color={c.accentText} />}
      title={t("screens:squad.squadOff.squadIsOff")}
      body={t("screens:squad.squadOff.nobodyCanFindYouOr")}
      action={{ label: t("screens:squad.squadOff.turnOnSquad"), onPress: () => update.mutate({ squad_on: true }, { onError: () => toast(t("errors:squad.squadOff.couldNotSaveCheckYour"), "error") }) }}
    />
  );
}
