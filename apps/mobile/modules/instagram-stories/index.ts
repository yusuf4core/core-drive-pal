import { requireOptionalNativeModule } from "expo";

type Native = { share(link: string, file: string, isSticker: boolean, backgroundTop: string, backgroundBottom: string): Promise<boolean> };

/** Null where there is no native side: Android, and app builds from before it was added. */
export const InstagramStories = requireOptionalNativeModule<Native>("FourCoreInstagramStories");
