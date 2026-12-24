import { requireOptionalNativeModule } from "expo";

export type RestInfo = {
  title: string;
  label: string;
  next: string | null;
  endsAt: number;
  url: string;
  channelName: string;
  channelDescription: string;
  /** The notification's accent: the brand purple. */
  colour: string;
  /** Rest over from a short foreground service at zero, on time (restOverDelivery in core). */
  service: boolean;
  overTitle: string;
  overBody: string;
  /** restAlertId: this rest's scheduled alert, which the service takes away, and the tag Rest over is posted with. */
  overId: string;
  overChannelId: string;
  overChannelName: string;
  overChannelDescription: string;
};
export type RunActionInfo = { id: "pause" | "resume" | "finish"; label: string; inPlace: boolean; url: string };
export type RunInfo = {
  title: string;
  running: boolean;
  paused: boolean;
  movingMs: number;
  time: string;
  line: string;
  status: string | null;
  url: string;
  channelName: string;
  channelDescription: string;
  colour: string;
  actions: RunActionInfo[];
  taskName: string;
};

type Subscription = { remove(): void };

type Native = {
  showRest(info: RestInfo): boolean;
  clearRest(): void;
  showRun(info: RunInfo): boolean;
  clearRun(): void;
  /** Pause from the run notification (Resume and Finish open the run screen instead). */
  addListener(event: "onRunAction", listener: (e: { action: "pause" }) => void): Subscription;
};

/** Android only. Null on iPhone (a Live Activity there) and in builds from before it was added. */
export const SessionNotification = requireOptionalNativeModule<Native>("FourCoreSessionNotification");
