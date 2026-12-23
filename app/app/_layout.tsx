import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Host } from "react-native-portalize";

import { useTheme } from "../hooks/useTheme";
// import { DebugOverlay } from "../components/debug/DebugOverlay";
import { useAppVisibility } from "../hooks/useAppVisibility";
import { AuthGateProvider } from "../providers/AuthGateProvider";

export default function RootLayout() {
  const { colors } = useTheme();

  // Observa el ciclo de vida de la app (UX only)
  useAppVisibility();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Host>
        <AuthGateProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background.main },
            }}
          />

          {/* DEBUG OVERLAY - DEV ONLY */}
          {/* <DebugOverlay /> */}
        </AuthGateProvider>
      </Host>
    </GestureHandlerRootView>
  );
}
