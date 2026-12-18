// Speech to text for the coach and AI logging, on the phone (expo-speech-recognition: Apple's or Google's speech
// service). Only the words come back to 4Core, and only when the member sends them. Microphone access is asked for
// the first time the member taps Speak, never before.
import { locale } from "@4core/core/i18n";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useRef, useState } from "react";
import { trackPrompt } from "@/lib/analytics";
import { t } from "@/lib/i18n";

export type Dictation = { listening: boolean; error: string | null; start: () => Promise<void>; stop: () => void };

/** Listens while on, and passes the words so far to onText (the whole text each time, not just the new words). */
export function useDictation(onText: (text: string) => void): Dictation {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = useRef(false);

  useSpeechRecognitionEvent("start", () => mine.current && setListening(true));
  useSpeechRecognitionEvent("end", () => {
    mine.current = false;
    setListening(false);
  });
  useSpeechRecognitionEvent("result", (e) => {
    if (!mine.current) return;
    const best = e.results[0]?.transcript;
    if (best) onText(best);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (!mine.current) return;
    // Stopping before any word is not a problem worth showing.
    if (e.error === "no-speech" || e.error === "aborted") return;
    setError(e.error === "not-allowed" ? t("errors:coach.speechDenied") : t("errors:coach.speechFailed"));
  });

  const start = useCallback(async () => {
    setError(null);
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setError(t("errors:coach.speechUnavailable"));
        return;
      }
      const before = await ExpoSpeechRecognitionModule.getPermissionsAsync();
      const perm = before.granted ? before : await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!before.granted) trackPrompt("microphone", perm.granted);
      if (!perm.granted) {
        setError(t("errors:coach.speechDenied"));
        return;
      }
      mine.current = true;
      ExpoSpeechRecognitionModule.start({ lang: locale(), interimResults: true, continuous: false, addsPunctuation: true });
    } catch {
      mine.current = false;
      setError(t("errors:coach.speechUnavailable"));
    }
  }, []);

  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);
  return { listening, error, start, stop };
}
