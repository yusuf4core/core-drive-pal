// Edit profile: photo, name, username, bio. The photo and bio are checked before friends see them.
import { t as tx } from "@/lib/i18n";
import { checkUsername, updateProfile } from "@4core/api";
import { FIRST_NAME_MAX_LENGTH } from "@4core/core/signup";
import { BIO_MAX } from "@4core/core/moderation";
import { checkUsernameRules } from "@4core/core/username";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Avatar } from "@/components/squad/Avatar";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { useProfilePhoto } from "@/lib/profile-photo";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Button, Header, IconButton, ListGroup, Screen, Text, TextField, space, useColours, useToast, useFieldChain } from "@/ui";

type Check = { state: "idle" | "checking" | "available" | "failed" } | { state: "unavailable"; reason: string };

export default function ProfileSettingsScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  const profile = useProfile().data;
  const [name, setName] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const photo = useProfilePhoto();
  const photoBusy = photo.busy;
  const photoOptions = photo.options;

  const shownName = name ?? profile?.first_name ?? "";
  const shownUsername = username ?? profile?.username ?? "";
  const shownBio = bio ?? profile?.bio ?? "";
  const usernameChanged = username !== null && username.trim() !== (profile?.username ?? "");
  const changed = (name !== null && name.trim() !== profile?.first_name) || usernameChanged || (bio !== null && bio.trim() !== (profile?.bio ?? ""));

  useEffect(() => {
    if (!usernameChanged) return setCheck({ state: "idle" });
    const candidate = (username ?? "").trim();
    const local = checkUsernameRules(candidate);
    if (!local.ok) return setCheck({ state: "unavailable", reason: local.reason });
    setCheck({ state: "checking" });
    let live = true;
    const t = setTimeout(() => {
      checkUsername(db, candidate)
        .then((r) => live && setCheck(r.available ? { state: "available" } : { state: "unavailable", reason: r.reason ?? tx("screens:settings.profile.tryAnother") }))
        .catch(() => live && setCheck({ state: "failed" }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [username, usernameChanged]);

  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.profile(uid) });

  const save = async () => {
    if (!profile) return;
    if (usernameChanged && check.state !== "available") return;
    setBusy(true);
    try {
      const changes = {
        ...(name !== null && name.trim() ? { first_name: name.trim().slice(0, FIRST_NAME_MAX_LENGTH) } : {}),
        ...(usernameChanged ? { username: (username ?? "").trim() } : {}),
      };
      if (Object.keys(changes).length) client.setQueryData(queryKeys.profile(uid), await updateProfile(db, changes));
      if (bio !== null && bio.trim() !== (profile.bio ?? "")) {
        const { data, error } = await db.functions.invoke<{ ok: boolean; reason?: string }>("squad", { body: { action: "bio", bio: bio.trim() } });
        if (error || !data) throw new Error("Could not save your bio. Check your connection.");
        if (!data.ok) {
          toast(data.reason ?? tx("errors:settings.profile.thatBioCanTBe"), "error");
          return;
        }
      }
      setName(null);
      setUsername(null);
      setBio(null);
      haptic.success();
      toast(tx("screens:settings.profile.profileSaved"));
      await refresh();
    } catch (e) {
      const taken = e instanceof Error && /duplicate|unique/i.test(e.message);
      if (taken) setCheck({ state: "unavailable", reason: tx("screens:settings.profile.thatUsernameIsTakenTry") });
      else toast(e instanceof Error ? e.message : tx("errors:settings.profile.thatDidnTWorkTry"), "error");
    } finally {
      setBusy(false);
    }
  };

  const usernameHint = check.state === "checking" ? "Checking." : check.state === "available" ? "Available." : tx("screens:settings.profile.lettersNumbersAndUnderscores3");
  const usernameError = check.state === "unavailable" ? check.reason : check.state === "failed" ? tx("screens:settings.profile.couldNotCheckThatTry") : null;

  // First name, then username. Return on the username closes the keyboard; the bio takes new lines.
  const field = useFieldChain(2, () => undefined, "done");
  return (
    <Screen header={<Header title={tx("screens:settings.profile.editProfile")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.profile.back")} onPress={() => router.back()} />} />}>
      <View style={{ alignItems: "center", gap: space.sm, paddingVertical: space.md }}>
        <Pressable onPress={photoOptions} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={profile?.avatar_path ? tx("screens:settings.profile.profilePhotoChangeOrRemove") : tx("screens:settings.profile.addAProfilePhoto")} style={({ pressed }) => ({ opacity: pressed || photoBusy ? 0.6 : 1 })}>
          <Avatar name={profile?.first_name ?? null} username={profile?.username} path={profile?.avatar_status === "approved" ? (profile.avatar_path ?? null) : null} size={104} />
        </Pressable>
        <Button label={photoBusy ? tx("screens:settings.profile.checkingYourPhoto") : profile?.avatar_path ? tx("screens:settings.profile.changePhoto") : tx("screens:settings.profile.addPhoto")} variant="ghost" loading={photoBusy} onPress={photoOptions} />
        <Text variant="caption" tone="muted" align="center">{tx("screens:settings.profile.friendsSeeYourPhotoOnce")}</Text>
      </View>
      <ListGroup>
        <View style={{ padding: space.md, gap: space.md }}>
          <TextField label={tx("screens:settings.profile.firstName")} value={shownName} onChangeText={setName} maxLength={FIRST_NAME_MAX_LENGTH} autoCapitalize="words" autoCorrect={false} autoComplete="given-name" textContentType="givenName" {...field(0)} />
          <TextField label={tx("screens:settings.profile.username")} value={shownUsername} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" {...field(1)} maxLength={20} hint={usernameChanged ? usernameHint : tx("screens:settings.profile.friendsFindYouByThis")} error={usernameError} />
          <TextField label={tx("screens:settings.profile.bio")} value={shownBio} onChangeText={setBio} maxLength={BIO_MAX} multiline placeholder={tx("screens:settings.profile.trainingForMyFirstHybrid")} hint={tx("screens:settings.profile.of", { shownBio: shownBio.length, BIO_MAX })} />
        </View>
      </ListGroup>
      <Button label={tx("screens:settings.profile.save")} onPress={() => void save()} loading={busy} disabled={!changed || (usernameChanged && check.state !== "available")} />
    </Screen>
  );
}
