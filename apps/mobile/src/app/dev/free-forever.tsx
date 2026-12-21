// Development only: the Free for everyone list as it shows on the onboarding plan screen, to check light, dark and the
// largest text size while signed in. Open fourcore://dev/free-forever in a development build.
import { Redirect } from "expo-router";
import { FreeForeverList } from "@/components/onboarding/steps";
import { Screen } from "@/ui";

export default function FreeForeverPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen>
      <FreeForeverList />
    </Screen>
  );
}
