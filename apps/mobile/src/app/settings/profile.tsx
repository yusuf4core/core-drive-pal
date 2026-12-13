// Profile: photo, name, username, bio. The photo and bio are checked before friends see them.
import { checkUsername, removeProfilePhoto, setProfilePhoto, updateProfile } from "@4core/api";
import { FIRST_NAME_MAX_LENGTH } from "@4core/core/signup";
import { BIO_MAX, PHOTOS_MIN_AGE } from "@4core/core/moderation";
import { ageOn } from "@4core/core/game-replay";
import { checkUsernameRules } from "@4core/core/username";
import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, View } from "react-native";
import { Avatar } from "@/components/squad/Avatar";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Button, Header, IconButton, ListGroup, Screen, Text, TextField, space, useColours, useToast } from "@/ui";

type Check = { state: "idle" | "checking" | "available" | "failed" } | { state: "unavailable"; reason: string };

/** Square, 640 px, saved again as a plain JPEG: no place or camera details. The server strips it too. */
async function squarePhoto(uri: string): Promise<ArrayBuffer> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(image.width, image.height);
  const cropped = await ImageManipulator.manipulate(image).crop({ originX: (image.width - side) / 2, originY: (image.height - side) / 2, width: side, height: side }).resize({ width: Math.min(640, side) }).renderAsync();
  const saved = await cropped.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const file = new File(saved.uri);
  const bytes = await file.arrayBuffer();
  file.delete();
  return bytes;
}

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
  const [photoBusy, setPhotoBusy] = useState(false);
  const canPhoto = profile ? ageOn(profile.date_of_birth, Date.now()) >= PHOTOS_MIN_AGE : false;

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
        .then((r) => live && setCheck(r.available ? { state: "available" } : { state: "unavailable", reason: r.reason ?? "Try another." }))
        .catch(() => live && setCheck({ state: "failed" }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [username, usernameChanged]);

  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.profile(uid) });

  const usePhoto = async (uri: string) => {
    setPhotoBusy(true);
    try {
      const r = await setProfilePhoto(db, randomUUID(), await squarePhoto(uri));
      if (!r.ok) return toast(r.reason, "error");
      haptic.success();
      toast("Photo saved.");
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "That didn’t work. Try again.", "error");
    } finally {
      setPhotoBusy(false);
    }
  };
  const take = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return toast("Allow the camera in Settings to take a photo.", "error");
    const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, cameraType: ImagePicker.CameraType.front });
    if (!shot.canceled && shot.assets[0]) await usePhoto(shot.assets[0].uri);
  };
  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, exif: false });
    if (!picked.canceled && picked.assets[0]) await usePhoto(picked.assets[0].uri);
  };
  const remove = async () => {
    setPhotoBusy(true);
    try {
      client.setQueryData(queryKeys.profile(uid), await removeProfilePhoto(db));
      toast("Photo removed.");
    } catch {
      toast("Could not remove it. Check your connection.", "error");
    } finally {
      setPhotoBusy(false);
    }
  };
  const photoOptions = () => {
    if (!canPhoto) return Alert.alert("Profile photos", `Photos can be added from ${PHOTOS_MIN_AGE}.`);
    const has = !!profile?.avatar_path;
    const options = ["Take photo", "Choose from library", ...(has ? ["Remove photo"] : []), "Cancel"];
    const run = (i: number) => {
      if (i === 0) void take();
      if (i === 1) void choose();
      if (has && i === 2) void remove();
    };
    if (Platform.OS === "ios") return ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: options.length - 1, ...(has ? { destructiveButtonIndex: 2 } : {}) }, run);
    Alert.alert("Profile photo", undefined, options.slice(0, -1).map((text, i) => ({ text, onPress: () => run(i) })).concat({ text: "Cancel", onPress: () => undefined }));
  };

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
          toast(data.reason ?? "That bio can’t be used.", "error");
          return;
        }
      }
      setName(null);
      setUsername(null);
      setBio(null);
      haptic.success();
      toast("Profile saved.");
      await refresh();
    } catch (e) {
      const taken = e instanceof Error && /duplicate|unique/i.test(e.message);
      if (taken) setCheck({ state: "unavailable", reason: "That username is taken. Try another." });
      else toast(e instanceof Error ? e.message : "That didn’t work. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const usernameHint = check.state === "checking" ? "Checking." : check.state === "available" ? "Available." : "Letters, numbers and underscores. 3 to 20 characters.";
  const usernameError = check.state === "unavailable" ? check.reason : check.state === "failed" ? "Could not check that. Try again." : null;

  return (
    <Screen header={<Header title="Profile" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <View style={{ alignItems: "center", gap: space.sm, paddingVertical: space.md }}>
        <Pressable onPress={photoOptions} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={profile?.avatar_path ? "Profile photo. Change or remove it" : "Add a profile photo"} style={({ pressed }) => ({ opacity: pressed || photoBusy ? 0.6 : 1 })}>
          <Avatar name={profile?.first_name ?? null} username={profile?.username} path={profile?.avatar_status === "approved" ? (profile.avatar_path ?? null) : null} size={104} />
        </Pressable>
        <Button label={photoBusy ? "Checking your photo" : profile?.avatar_path ? "Change photo" : "Add photo"} variant="ghost" loading={photoBusy} onPress={photoOptions} />
        <Text variant="caption" tone="muted" align="center">Friends see your photo once it’s been checked.</Text>
      </View>
      <ListGroup>
        <View style={{ padding: space.md, gap: space.md }}>
          <TextField label="First name" value={shownName} onChangeText={setName} maxLength={FIRST_NAME_MAX_LENGTH} autoComplete="given-name" textContentType="givenName" />
          <TextField label="Username" value={shownUsername} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" maxLength={20} hint={usernameChanged ? usernameHint : "Friends find you by this."} error={usernameError} />
          <TextField label="Bio" value={shownBio} onChangeText={setBio} maxLength={BIO_MAX} multiline placeholder="Training for my first hybrid race." hint={`${shownBio.length} of ${BIO_MAX}`} />
        </View>
      </ListGroup>
      <Button label="Save" onPress={() => void save()} loading={busy} disabled={!changed || (usernameChanged && check.state !== "available")} />
    </Screen>
  );
}
