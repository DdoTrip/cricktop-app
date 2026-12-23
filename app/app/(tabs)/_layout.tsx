import { Tabs } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { PillTabBar } from "../../components/navigation/PillTabBar";

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          elevation: 0,
        },

        tabBarActiveTintColor: colors.brand.primary,
        tabBarInactiveTintColor: colors.text.primary,
      }}
    >
      {/* ORDEN igual al pill */}
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="notifications" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
