import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { User } from "@supabase/supabase-js";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

type DeactivateAccessState = "checking" | "email" | "external" | "error";

type ProviderInfo = {
  state: DeactivateAccessState;
  label: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

function formatProviderName(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "apple") return "Apple";
  if (provider === "facebook") return "Facebook";
  if (provider === "github") return "GitHub";

  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

function getUserProviderInfo(user: User): ProviderInfo {
  const providers = new Set<string>();

  const appProvider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider
      : null;

  const appProviders = Array.isArray(user.app_metadata?.providers)
    ? user.app_metadata.providers
    : [];

  if (appProvider) {
    providers.add(appProvider);
  }

  appProviders.forEach((provider) => {
    if (typeof provider === "string") {
      providers.add(provider);
    }
  });

  user.identities?.forEach((identity) => {
    if (typeof identity.provider === "string") {
      providers.add(identity.provider);
    }
  });

  if (providers.has("email")) {
    return {
      state: "email",
      label: "Email",
    };
  }

  const externalProvider = Array.from(providers).find(
    (provider) => provider !== "email",
  );

  if (externalProvider) {
    return {
      state: "external",
      label: formatProviderName(externalProvider),
    };
  }

  return {
    state: "email",
    label: "Email",
  };
}

export default function ProfileDeactivateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [accessState, setAccessState] =
    useState<DeactivateAccessState>("checking");
  const [providerLabel, setProviderLabel] = useState("your provider");
  const [currentPassword, setCurrentPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const inputBackground =
    mode === "dark" ? "rgba(255,255,255,0.08)" : colors.background.card;

  const inputBorder =
    mode === "dark" ? "rgba(255,255,255,0.04)" : colors.border.subtle;

  const goBack = () => {
    if (isSubmitting) return;

    router.back();
  };

  useEffect(() => {
    let cancelled = false;

    async function loadProviderInfo() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (error || !user) {
        setAccessState("error");
        return;
      }

      const providerInfo = getUserProviderInfo(user);

      setProviderLabel(providerInfo.label);
      setAccessState(providerInfo.state);
    }

    void loadProviderInfo();

    return () => {
      cancelled = true;
    };
  }, []);

  const deactivateCurrentUser = async () => {
    setIsSubmitting(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setIsSubmitting(false);

      Alert.alert(
        "Session error",
        userError?.message ?? "Could not read your active session.",
      );
      return;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        is_deactivated: true,
        deactivated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      setIsSubmitting(false);
      Alert.alert("Deactivate error", updateError.message);
      return;
    }

    const { error: signOutError } = await supabase.auth.signOut();

    setIsSubmitting(false);

    if (signOutError) {
      Alert.alert("Logout error", signOutError.message);
      return;
    }

    router.replace("/auth/login");
  };

  const confirmDeactivate = () => {
    if (isSubmitting) return;

    Alert.alert(
      "Deactivate your account?",
      "Your account will be deactivated and you will be logged out.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: () => {
            void deactivateCurrentUser();
          },
        },
      ],
    );
  };

  const validateAndDeactivateEmailAccount = async () => {
    if (isSubmitting) return;

    const cleanPassword = currentPassword.trim();

    if (!cleanPassword) {
      Alert.alert("Current password required", "Enter your current password.");
      return;
    }

    setIsSubmitting(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user?.email) {
      setIsSubmitting(false);

      Alert.alert(
        "Session error",
        userError?.message ?? "Could not read your active session.",
      );
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: cleanPassword,
    });

    setIsSubmitting(false);

    if (signInError) {
      Alert.alert(
        "Incorrect password",
        "Your current password is not correct.",
      );
      return;
    }

    confirmDeactivate();
  };

  const renderContent = () => {
    if (accessState === "checking") {
      return (
        <View style={styles.centerContent}>
          <ActivityIndicator size="small" color={brandAccent} />

          <Body
            align="center"
            style={[styles.helperText, { color: colors.text.secondary }]}
          >
            Checking your account type...
          </Body>
        </View>
      );
    }

    if (accessState === "error") {
      return (
        <View style={styles.centerContent}>
          <Body
            weight="medium"
            align="center"
            style={[styles.errorText, { color: colors.text.primary }]}
          >
            Could not verify your account
          </Body>

          <Body
            align="center"
            style={[styles.helperText, { color: colors.text.secondary }]}
          >
            Please go back and try again.
          </Body>
        </View>
      );
    }

    if (accessState === "external") {
      return (
        <>
          <Body style={[styles.description, { color: colors.text.secondary }]}>
            This account was created using {providerLabel} Sign-In. You do not
            have a local CrickTop password for this account. By confirming, your
            account will be deactivated and you will be logged out.
          </Body>

          <Pressable
            onPress={confirmDeactivate}
            disabled={isSubmitting}
            style={[
              styles.confirmButton,
              {
                backgroundColor: brandAccent,
                opacity: isSubmitting ? 0.7 : 1,
              },
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#000000" />
            ) : (
              <Body weight="medium" style={styles.confirmButtonText}>
                Confirm
              </Body>
            )}
          </Pressable>
        </>
      );
    }

    return (
      <>
        <View style={styles.fieldBlock}>
          <Body
            weight="medium"
            style={[styles.label, { color: colors.text.primary }]}
          >
            Current password
          </Body>

          <TextInput
            value={currentPassword}
            onChangeText={setCurrentPassword}
            editable={!isSubmitting}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
            placeholderTextColor={colors.text.secondary}
            style={[
              styles.input,
              {
                color: colors.text.primary,
                backgroundColor: inputBackground,
                borderColor: inputBorder,
              },
            ]}
          />
        </View>

        <Body style={[styles.description, { color: colors.text.secondary }]}>
          By entering your current password, you will deactivate your account
          for a specific period of time. If you wish to login again, your
          account can be restored. Otherwise, your account may remain inactive.
        </Body>

        <Pressable
          onPress={validateAndDeactivateEmailAccount}
          disabled={isSubmitting}
          style={[
            styles.confirmButton,
            {
              backgroundColor: brandAccent,
              opacity: isSubmitting ? 0.7 : 1,
            },
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#000000" />
          ) : (
            <Body weight="medium" style={styles.confirmButtonText}>
              Confirm
            </Body>
          )}
        </Pressable>
      </>
    );
  };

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
          disabled={isSubmitting}
          style={styles.backButton}
        >
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Deactivate your account
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {renderContent()}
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
    flex: 1,
    fontSize: 22,
    lineHeight: 28,
  },
  content: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  centerContent: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  helperText: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    fontSize: 15,
    lineHeight: 21,
  },
  fieldBlock: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 58,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  description: {
    maxWidth: "94%",
    fontSize: 13,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  confirmButton: {
    alignSelf: "center",
    minWidth: 210,
    minHeight: 50,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  confirmButtonText: {
    color: "#000000",
    fontSize: 16,
    lineHeight: 20,
  },
});
