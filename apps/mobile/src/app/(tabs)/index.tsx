import { TabHeader } from "@/components/TabHeader";
import { Screen, Text } from "@/ui";

export default function TodayScreen() {
  return (
    <Screen header={<TabHeader title="Today" />}>
      <Text>Today</Text>
    </Screen>
  );
}
