import { requireOptionalNativeModule } from "expo";

export type RestInfo = { title: string; label: string; next: string | null; endsAt: number; url: string; channelName: string; channelDescription: string };
export type RunInfo = { title: string; running: boolean; movingMs: number; time: string; line: string; status: string | null; url: string; channelName: string; channelDescription: string; taskName: string };

type Native = {
  showRest(info: RestInfo): boolean;
  clearRest(): void;
  showRun(info: RunInfo): boolean;
  clearRun(): void;
};

/** Android only. Null on iPhone (a Live Activity there) and in builds from before it was added. */
export const SessionNotification = requireOptionalNativeModule<Native>("FourCoreSessionNotification");
