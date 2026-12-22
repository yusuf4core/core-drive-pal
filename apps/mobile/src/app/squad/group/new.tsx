import { t } from "@/lib/i18n";
import { DEFAULT_GROUP_COLOUR, GROUP_COLOURS, GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX, type GroupColour } from "@4core/core/groups";
import { memberMessage, type GroupSaved } from "@4core/api";
import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { showSupport } from "@/components/squad/support";
import { useGroup, useGroupActions } from "@/data/groups";
import { usePlayFairFirst } from "@/data/play-fair";
import { Button, fixed, radius, space, useColours, useToast, Text, TextField, useFieldChain } from "@/ui";

/** Make a group, or with an id, change its name, description or colour (owners only). */
export default function NewGroup() {
  const c = useColours();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useGroup(id ?? "").data;
  const { create, update } = useGroupActions();
  const playFairFirst = usePlayFairFirst();
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [colour, setColour] = useState<GroupColour>(existing?.colour ?? DEFAULT_GROUP_COLOUR);
  const saving = create.isPending || update.isPending;

  const save = () => {
    if (!name.trim()) return toast(t("errors:squad.groupNew.giveItAName"), "error");
    const fields = { name, description, colour };
    const done = (r: GroupSaved) => {
      if (!r.ok) {
        toast(r.reason, "error");
        if (r.support) showSupport(r.support);
        return;
      }
      router.back();
      if (id) return toast(t("screens:squad.groupNew.saved"));
      toast(t("screens:squad.groupNew.isReadyInvitePeopleIn", { name: name.trim() }));
      setTimeout(() => router.push({ pathname: "/squad/group/[id]", params: { id: r.id } }), 350);
    };
    const failed = (e: Error) => toast(memberMessage(e), "error");
    if (id) update.mutate({ id, ...fields }, { onSuccess: done, onError: failed });
    else playFairFirst("squad", () => create.mutate(fields, { onSuccess: done, onError: failed }));
  };

  const field = useFieldChain(2, () => undefined);
  return (
    <SheetScreen title={id ? t("screens:squad.groupNew.editGroup") : t("screens:squad.groupNew.newGroup")} footer={<Button label={id ? t("screens:squad.groupNew.save") : t("screens:squad.groupNew.makeGroup")} loading={saving} onPress={save} />}>
      <TextField label={t("screens:squad.groupNew.name")} value={name} onChangeText={setName} maxLength={GROUP_NAME_MAX} placeholder={t("screens:squad.groupNew.tuesdayRunClub")} autoFocus={!id} {...field(0)} />
      <TextField label={t("screens:squad.groupNew.description")} {...field(1)} returnKeyType="default" submitBehavior="newline" value={description} onChangeText={setDescription} maxLength={GROUP_DESCRIPTION_MAX} multiline placeholder={t("screens:squad.groupNew.whoItSForAnd")} style={{ minHeight: 88, paddingTop: space.md, textAlignVertical: "top" }} />
      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:squad.groupNew.colour")}</SectionLabel>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          {GROUP_COLOURS.map((x) => {
            const selected = x.hex === colour;
            return (
              <Pressable
                key={x.hex}
                onPress={() => setColour(x.hex)}
                accessibilityRole="radio"
                accessibilityLabel={x.label}
                accessibilityState={{ selected }}
                style={{ width: 48, height: 48, borderRadius: radius.pill, backgroundColor: x.hex, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: selected ? c.text : "transparent" }}
              >
                {selected ? <Check size={22} color={fixed.white} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Text variant="caption" tone="muted">{t("screens:squad.groupNew.upTo20PeopleMembers")}</Text>
    </SheetScreen>
  );
}
