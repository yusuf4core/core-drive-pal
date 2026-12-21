// Asking for the Expo push token also fires the token listener with the phone's device token, and the listener asks
// for the Expo token again: without a gate that loops for as long as the app is open. The gate lets a listener event
// through only when the device token is one it has not seen.

/** A gate that says yes the first time it sees a device token and no to the same token after that. */
export function pushTokenGate(): (deviceToken: string) => boolean {
  let last: string | null = null;
  return (deviceToken) => {
    if (deviceToken === last) return false;
    last = deviceToken;
    return true;
  };
}
