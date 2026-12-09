import { Tabs } from "expo-router";
import { Dumbbell, House, Plus, Users, Utensils } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { LogSheet } from "@/components/LogSheet";
import { fonts, radius, useColours } from "@/ui";

export default function TabsLayout() {
  const c = useColours();
  const [logOpen, setLogOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: "rgba(255,255,255,0.16)" },
          tabBarActiveTintColor: "#ffffff",
          tabBarInactiveTintColor: c.tabBarText,
          tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 11 },
          sceneStyle: { backgroundColor: c.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: ({ color }) => <House size={22} color={color} /> }} />
        <Tabs.Screen name="fuel" options={{ title: "Fuel", tabBarIcon: ({ color }) => <Utensils size={22} color={color} /> }} />
        <Tabs.Screen
          name="log"
          options={{
            title: "Log",
            tabBarAccessibilityLabel: "Log",
            tabBarButton: ({ style }) => (
              <View style={[style, { alignItems: "center" }]}>
                <Pressable
                  onPress={() => setLogOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Log"
                  style={({ pressed }) => [
                    { width: 56, height: 56, marginTop: -18, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", shadowColor: c.accent, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Plus size={28} color="#ffffff" strokeWidth={2.5} />
                </Pressable>
              </View>
            ),
          }}
          listeners={{ tabPress: (e) => e.preventDefault() }}
        />
        <Tabs.Screen name="train" options={{ title: "Train", tabBarIcon: ({ color }) => <Dumbbell size={22} color={color} /> }} />
        <Tabs.Screen name="squad" options={{ title: "Squad", tabBarIcon: ({ color }) => <Users size={22} color={color} /> }} />
      </Tabs>
      <LogSheet visible={logOpen} onClose={() => setLogOpen(false)} />
    </>
  );
}
