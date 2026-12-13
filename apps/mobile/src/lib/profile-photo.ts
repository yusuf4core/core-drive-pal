// The profile photo: take, choose or remove it. Used by Profile (tap the photo) and Edit profile.
import { removeProfilePhoto, setProfilePhoto } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { PHOTOS_MIN_AGE } from "@4core/core/moderation";
import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";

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

export function useProfilePhoto() {
  const toast = useToast();
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  const profile = useProfile().data;
  const [busy, setBusy] = useState(false);
  const canPhoto = profile ? ageOn(profile.date_of_birth, Date.now()) >= PHOTOS_MIN_AGE : false;
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.profile(uid) });

  const save = async (uri: string) => {
    setBusy(true);
    try {
      const r = await setProfilePhoto(db, randomUUID(), await squarePhoto(uri));
      if (!r.ok) return toast(r.reason, "error");
      haptic.success();
      toast("Photo saved.");
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "That didn’t work. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };
  const take = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return toast("Allow the camera in Settings to take a photo.", "error");
    const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, cameraType: ImagePicker.CameraType.front });
    if (!shot.canceled && shot.assets[0]) await save(shot.assets[0].uri);
  };
  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, exif: false });
    if (!picked.canceled && picked.assets[0]) await save(picked.assets[0].uri);
  };
  const remove = async () => {
    setBusy(true);
    try {
      client.setQueryData(queryKeys.profile(uid), await removeProfilePhoto(db));
      toast("Photo removed.");
    } catch {
      toast("Could not remove it. Check your connection.", "error");
    } finally {
      setBusy(false);
    }
  };
  /** Take, choose or remove: an action sheet on iOS, an alert on Android. */
  const options = () => {
    if (!canPhoto) return Alert.alert("Profile photos", `Photos can be added from ${PHOTOS_MIN_AGE}.`);
    const has = !!profile?.avatar_path;
    const choices = ["Take photo", "Choose from library", ...(has ? ["Remove photo"] : []), "Cancel"];
    const run = (i: number) => {
      if (i === 0) void take();
      if (i === 1) void choose();
      if (has && i === 2) void remove();
    };
    if (Platform.OS === "ios") return ActionSheetIOS.showActionSheetWithOptions({ options: choices, cancelButtonIndex: choices.length - 1, ...(has ? { destructiveButtonIndex: 2 } : {}) }, run);
    Alert.alert("Profile photo", undefined, choices.slice(0, -1).map((text, i) => ({ text, onPress: () => run(i) })).concat({ text: "Cancel", onPress: () => undefined }));
  };
  return { busy, options };
}
