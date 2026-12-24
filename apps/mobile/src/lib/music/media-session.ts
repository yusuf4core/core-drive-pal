// Any audio app on Android, through its media session (modules/media-controls): play, pause, skip and what is playing.
// Android shows media sessions only to an app with notification access, so connecting asks for that, after a one-line
// primer. 4Core reads only the chosen app's session, never a notification.
import { androidPackages, mediaNowPlaying, type AudioAppId } from "@4core/core/music-player";
import { Alert, AppState } from "react-native";
import { t } from "@/lib/i18n";
import { MediaControls } from "../../../modules/media-controls";
import { MusicProblem, type MusicPlayer } from "./types";

function native() {
  if (!MediaControls) throw new MusicProblem("refused");
  return MediaControls;
}

/** Access taken back in Settings reads as signed out: the card offers Control again. */
const ask = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (e) {
    throw new MusicProblem((e as { code?: string } | null)?.code === "NO_ACCESS" ? "signed-out" : "refused");
  }
};

/** The one-line primer. True when the member goes on to Settings. */
const primer = () =>
  new Promise<boolean>((done) =>
    Alert.alert(t("screens:music.musicPlayer.accessTitle"), t("screens:music.musicPlayer.accessBody"), [
      { text: t("screens:music.musicPlayer.accessNotNow"), style: "cancel", onPress: () => done(false) },
      { text: t("screens:music.musicPlayer.accessOpen"), onPress: () => done(true) },
    ], { cancelable: true, onDismiss: () => done(false) }),
  );

/** Resolves when 4Core is back on screen after Settings. If Settings never covered 4Core within 3 seconds, it did
 * not open, so there is nothing to wait for (and no listener is left behind). */
const backFromSettings = () =>
  new Promise<void>((done) => {
    let left = false;
    const timer = setTimeout(() => {
      if (!left) finish();
    }, 3000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") left = true;
      else if (left) finish();
    });
    function finish() {
      clearTimeout(timer);
      sub.remove();
      done();
    }
  });

export function mediaSessionPlayer(id: AudioAppId): MusicPlayer {
  const packages = [...androidPackages(id)];
  const send = (what: "play" | "pause" | "next" | "previous") => async () => {
    // No session: the app is not open, so the card opens it.
    if (!(await ask(() => native().command(packages, what)))) throw new MusicProblem("no-device");
  };
  return {
    isConnected: async () => MediaControls?.hasAccess() === true,
    async connect() {
      if (native().hasAccess()) return true;
      if (!(await primer())) return false;
      const back = backFromSettings();
      if (!native().openAccessSettings()) throw new MusicProblem("refused");
      await back;
      // Back without turning it on: say so, rather than leave the card as it was.
      if (!native().hasAccess()) throw new MusicProblem("no-access");
      return true;
    },
    // Access is the phone's to take back, in Settings.
    disconnect: async () => undefined,
    nowPlaying: async () => mediaNowPlaying(await ask(() => native().nowPlaying(packages))),
    play: send("play"),
    pause: send("pause"),
    next: send("next"),
    previous: send("previous"),
    // A 4Core playlist opens in the app by its link.
    playPlaylist: async () => false,
  };
}
