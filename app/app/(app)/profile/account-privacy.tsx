import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

export default function ProfileAccountPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [isPrivate, setIsPrivate] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const goBack = () => {
    if (isSaving) return;

    router.back();
  };

  const loadPrivacyStatus = async () => {
    setIsLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setIsLoading(false);

      Alert.alert(
        "Session error",
        userError?.message ?? "Could not read your active session.",
      );
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("is_private")
      .eq("id", user.id)
      .maybeSingle();

    setIsLoading(false);

    if (error) {
      Alert.alert("Privacy error", error.message);
      return;
    }

    setIsPrivate(Boolean(data?.is_private));
  };

  const updatePrivacyStatus = async (nextValue: boolean) => {
    if (isSaving) return;

    const previousValue = isPrivate;

    setIsPrivate(nextValue);
    setIsSaving(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setIsPrivate(previousValue);
      setIsSaving(false);

      Alert.alert(
        "Session error",
        userError?.message ?? "Could not read your active session.",
      );
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        is_private: nextValue,
      })
      .eq("id", user.id);

    setIsSaving(false);

    if (error) {
      setIsPrivate(previousValue);
      Alert.alert("Privacy error", error.message);
    }
  };

  useEffect(() => {
    void loadPrivacyStatus();
  }, []);

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background.main,
          paddingTop: insets.top + spacing.sm,
        },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable
          onPress={goBack}
          disabled={isSaving}
          style={styles.backButton}
        >
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Account privacy
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color={brandAccent} />

            <Body
              align="center"
              style={[styles.loadingText, { color: colors.text.secondary }]}
            >
              Loading privacy settings...
            </Body>
          </View>
        ) : (
          <>
            <View style={styles.privacyRow}>
              <Body
                weight="medium"
                style={[styles.optionTitle, { color: colors.text.primary }]}
              >
                Private account
              </Body>

              <Switch
                value={isPrivate}
                disabled={isSaving}
                onValueChange={(nextValue) => {
                  void updatePrivacyStatus(nextValue);
                }}
                trackColor={{
                  false: colors.border.strong,
                  true: brandAccent,
                }}
                thumbColor={
                  mode === "dark" ? colors.text.primary : colors.text.inverse
                }
                ios_backgroundColor={colors.border.strong}
              />
            </View>

            <Body
              style={[styles.description, { color: colors.text.secondary }]}
            >
              By turning private account settings on, only approved followers
              will be able to see your profile content. By turning private
              account settings off, your profile and posts may be visible to
              other CrickTop users.
            </Body>

            {isSaving ? (
              <View style={styles.savingRow}>
                <ActivityIndicator size="small" color={brandAccent} />

                <Body
                  style={[styles.savingText, { color: colors.text.secondary }]}
                >
                  Saving...
                </Body>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  content: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  loadingState: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
  },
  privacyRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  optionTitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  description: {
    maxWidth: "92%",
    fontSize: 13,
    lineHeight: 19,
  },
  savingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
  },
  savingText: {
    marginLeft: spacing.sm,
    fontSize: 13,
    lineHeight: 18,
  },
});
