// Turns a drawn share card into a PNG file, and hands it to Photos, the share sheet or Instagram.
import { instagramStoriesUrl, type ShareStyle } from "@4core/core/share-cards";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import * as Sharing from "expo-sharing";
import { Linking, PixelRatio } from "react-native";
import type Svg from "react-native-svg";
import { services } from "@/lib/env";
import { shareColours } from "@/ui/tokens";
import { InstagramStories } from "../../modules/instagram-stories";
import { track, trackPrompt } from "./analytics";

/** The width in points that gives exactly `px` pixels on this screen. The SVG renders at the screen's scale. */
export const pointsFor = (px: number) => px / PixelRatio.get();

/** Saves the SVG as a PNG in the cache, at its full size in pixels. */
export async function renderPng(svg: Svg, size: { width: number; height: number }, name: string): Promise<string> {
  const base64 = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The card took too long to draw")), 10_000);
    svg.toDataURL(
      (data: string | undefined) => {
        clearTimeout(timer);
        if (data) resolve(data.replace(/\s/g, ""));
        else reject(new Error("The card could not be drawn"));
      },
      { width: Math.round(pointsFor(size.width)), height: Math.round(pointsFor(size.height)) },
    );
  });
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  // Waits for the whole picture: whatever reads it next would otherwise find an empty file.
  await file.write(base64, { encoding: "base64" });
  return file.uri;
}

/**
 * A card made ready for a public link: a JPEG at exactly the card's size (the server refuses anything else), as base64.
 * The server strips it and checks it before anyone can see it.
 */
export async function cardJpegBase64(pngUri: string, size: { width: number; height: number }): Promise<string> {
  const exact = await ImageManipulator.manipulate(pngUri).resize({ width: size.width, height: size.height }).renderAsync();
  const saved = await exact.saveAsync({ compress: 0.85, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) throw new Error("The card could not be saved");
  return saved.base64;
}

/** Saves to Photos, asking only to add pictures. False when the member says no. */
export async function saveToPhotos(uri: string): Promise<boolean> {
  const { granted } = await requestPermissionsAsync(true, ["photo"]);
  trackPrompt("photos", granted);
  if (!granted) return false;
  await Asset.create(uri);
  return true;
}

export async function openShareSheet(uri: string): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png" });
  void track("share_sent");
}

/** Instagram shows only with a Meta App ID set, on a phone that has Instagram. */
export async function canShareToInstagram(): Promise<boolean> {
  const url = instagramStoriesUrl(services.metaAppId);
  if (!url || !InstagramStories) return false;
  return Linking.canOpenURL(url).catch(() => false);
}

export async function shareToInstagram(uri: string, opts: { sticker: boolean; style: ShareStyle }): Promise<void> {
  const url = instagramStoriesUrl(services.metaAppId);
  if (!url || !InstagramStories) throw new Error("Instagram is not set up");
  const [top, bottom] = shareColours.storyGround[opts.style];
  if (!(await InstagramStories.share(url, uri, opts.sticker, top, bottom))) throw new Error("Instagram did not open");
  void track("share_sent");
}

/**
 * A photo made ready for a card: turned the right way up, because the SVG ignores a photo's rotation tag, and no
 * bigger than the card needs. A web address is fetched to the cache first.
 */
export async function preparePhoto(uri: string): Promise<string> {
  let local = uri;
  if (/^https?:/.test(uri)) {
    const file = new File(Paths.cache, "share-photo-source.jpg");
    if (file.exists) file.delete();
    local = (await File.downloadFileAsync(uri, file)).uri;
  }
  const upright = await ImageManipulator.manipulate(local).renderAsync();
  // Wide enough to cover a Story, whichever way round the photo is.
  const scale = Math.min(1, Math.max(1080 / upright.width, 1920 / upright.height));
  const sized = scale < 1 ? await ImageManipulator.manipulate(upright).resize({ width: Math.round(upright.width * scale) }).renderAsync() : upright;
  return (await sized.saveAsync({ compress: 0.9, format: SaveFormat.JPEG })).uri;
}
