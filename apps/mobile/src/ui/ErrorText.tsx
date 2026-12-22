import type { StyleProp, TextStyle } from "react-native";
import { useAnnounce } from "./announce";
import { Text } from "./Text";

type Props = {
  /** The error, or nothing: with nothing the line is not drawn, but its Android live region stays. */
  children: string | null | undefined | false;
  /** The form's submit count, so pressing the button again says the same error again. */
  attempt?: number;
  /** Another error on the form is said first. */
  quiet?: boolean;
  /** Body size for a line that stands on its own (a server error); caption under a field. */
  variant?: "caption" | "body";
  style?: StyleProp<TextStyle>;
};

/**
 * A red line for an error that is not under one field: a wrong password, a server error, a wrong code. Spoken when it
 * appears and on every submit (announce.tsx), so a screen reader member who presses Continue always hears why.
 */
export function ErrorText({ children, attempt, quiet, variant = "caption", style }: Props) {
  const { region } = useAnnounce(children, { attempt, quiet });
  return (
    <>
      {children ? (
        <Text variant={variant} tone="danger" style={style}>
          {children}
        </Text>
      ) : null}
      {region}
    </>
  );
}
