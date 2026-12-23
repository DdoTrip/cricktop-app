import { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";

import { useTheme } from "../../hooks/useTheme";
import { supabase } from "../../lib/supabase";
import { ensureProfileExists } from "../../services/profile";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

async function reactivateProfileIfNeeded() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    console.error("[callback] getSession error:", sessionError.message);
    return false;
  }

  if (!session) {
    return false;
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[callback] getUser error:", userError.message);
    return false;
  }

  if (!user) return false;

  await ensureProfileExists();

  const { error } = await supabase
    .from("profiles")
    .update({
      is_deactivated: false,
      deactivated_at: null,
    })
    .eq("id", user.id);

  if (error) {
    console.error("[callback] reactivate profile error:", error.message);
  }

  return true;
}

export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  useEffect(() => {
    let cancelled = false;

    async function finishAuthCallback() {
      const hasActiveUser = await reactivateProfileIfNeeded();

      if (cancelled) return;

      if (hasActiveUser) {
        router.replace("/(tabs)" as never);
        return;
      }

      router.replace("/auth/login" as never);
    }

    void finishAuthCallback();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <ActivityIndicator size="large" color={brandAccent} />
    </View>
  );
}
