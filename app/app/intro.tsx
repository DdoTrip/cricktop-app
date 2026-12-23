import { useEffect, useRef } from "react";
import { View, Animated } from "react-native";
import { useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";

import { supabase } from "../lib/supabase";
import { useTheme } from "../hooks/useTheme";

SplashScreen.preventAutoHideAsync();

export default function IntroScreen() {
  const { colors, mode } = useTheme();
  const router = useRouter();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    const start = async () => {
      const sessionPromise = supabase.auth.getSession();

      await SplashScreen.hideAsync();

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]).start(async () => {
        await sessionPromise;

        router.replace("/(tabs)");
      });
    };

    start();
  }, [fadeAnim, scaleAnim, router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Animated.Image
        source={
          mode === "dark"
            ? require("../assets/logo/ct-logo-white.png")
            : require("../assets/logo/ct-logo-black.png")
        }
        style={{
          width: 200,
          height: 200,
          resizeMode: "contain",
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        }}
      />
    </View>
  );
}
