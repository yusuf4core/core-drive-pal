import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/** The keyboard's height while it is up on iOS, moving with it. Android resizes the window itself, so it stays 0. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const show = Keyboard.addListener("keyboardWillShow", (e) => {
      Keyboard.scheduleLayoutAnimation(e);
      setHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardWillHide", (e) => {
      Keyboard.scheduleLayoutAnimation(e);
      setHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
