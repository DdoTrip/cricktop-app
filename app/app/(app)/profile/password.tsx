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
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { User } from "@supabase/supabase-js";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type PasswordAccessState = "checking" | "email" | "external" | "error";

type ProviderInfo = {
  state: PasswordAccessState;
  label: string;
};

function formatProviderName(provider: string): string {
  if (provider === "google") {
    return "Google";
  }

  if (provider === "apple") {
    return "Apple";
  }

  if (provider === "facebook") {
    return "Facebook";
  }

  if (provider === "github") {
    return "GitHub";
  }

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

export default function ProfilePasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const [accessState, setAccessState] =
    useState<PasswordAccessState>("checking");
  const [providerLabel, setProviderLabel] = useState("your provider");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const inputBackground =
    mode === "dark" ? "rgba(255,255,255,0.08)" : colors.background.card;

  const inputBorder =
    mode === "dark" ? "rgba(255,255,255,0.04)" : colors.border.subtle;

  const infoBackground =
    mode === "dark" ? "rgba(255,255,255,0.06)" : colors.background.card;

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

  const resetForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
  };

  const validateForm = () => {
    if (!currentPassword) {
      Alert.alert("Current password required", "Enter your current password.");
      return false;
    }

    if (!newPassword) {
      Alert.alert("New password required", "Enter your new password.");
      return false;
    }

    if (newPassword.length < 6) {
      Alert.alert(
        "Password too short",
        "Your new password must have at least 6 characters.",
      );
      return false;
    }

    if (newPassword !== confirmNewPassword) {
      Alert.alert(
        "Passwords do not match",
        "New password and confirmation must be the same.",
      );
      return false;
    }

    if (currentPassword === newPassword) {
      Alert.alert(
        "Choose a different password",
        "Your new password must be different from your current password.",
      );
      return false;
    }

    return true;
  };

  const updatePassword = async () => {
    if (isSubmitting) return;

    const isValid = validateForm();

    if (!isValid) return;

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
      password: currentPassword,
    });

    if (signInError) {
      setIsSubmitting(false);

      Alert.alert(
        "Incorrect password",
        "Your current password is not correct.",
      );
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setIsSubmitting(false);

    if (updateError) {
      Alert.alert("Password error", updateError.message);
      return;
    }

    resetForm();

    Alert.alert("Password updated", "Your password has been changed.", [
      {
        text: "OK",
        onPress: () => router.back(),
      },
    ]);
  };

  const renderContent = () => {
    if (accessState === "checking") {
      return (
        <View style={styles.centerContent}>
          <ActivityIndicator size="small" color={colors.brand.primary} />

          <Body
            align="center"
            style={[styles.helperText, { color: colors.text.secondary }]}
          >
            Checking your account type...
          </Body>
        </View>
      );
    }

    if (accessState === "external") {
      return (
        <View
          style={[
            styles.infoBox,
            {
              backgroundColor: infoBackground,
              borderColor: colors.border.subtle,
            },
          ]}
        >
          <Body
            weight="medium"
            style={[styles.infoTitle, { color: colors.text.primary }]}
          >
            Password managed by {providerLabel}
          </Body>

          <Body style={[styles.infoText, { color: colors.text.secondary }]}>
            This account was created using {providerLabel} Sign-In. To change
            your password, manage it from your {providerLabel} account settings.
          </Body>

          <Pressable
            onPress={goBack}
            style={[
              styles.backToSettingsButton,
              {
                backgroundColor: colors.brand.primary,
              },
            ]}
          >
            <Body
              weight="medium"
              style={[
                styles.backToSettingsText,
                {
                  color: colors.text.inverse,
                },
              ]}
            >
              Back to settings
            </Body>
          </Pressable>
        </View>
      );
    }

    if (accessState === "error") {
      return (
        <View
          style={[
            styles.infoBox,
            {
              backgroundColor: infoBackground,
              borderColor: colors.border.subtle,
            },
          ]}
        >
          <Body
            weight="medium"
            style={[styles.infoTitle, { color: colors.text.primary }]}
          >
            Could not verify your account
          </Body>

          <Body style={[styles.infoText, { color: colors.text.secondary }]}>
            Please go back and try again.
          </Body>

          <Pressable
            onPress={goBack}
            style={[
              styles.backToSettingsButton,
              {
                backgroundColor: colors.brand.primary,
              },
            ]}
          >
            <Body
              weight="medium"
              style={[
                styles.backToSettingsText,
                {
                  color: colors.text.inverse,
                },
              ]}
            >
              Back to settings
            </Body>
          </Pressable>
        </View>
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

        <View style={styles.fieldBlock}>
          <Body
            weight="medium"
            style={[styles.label, { color: colors.text.primary }]}
          >
            New password
          </Body>

          <View
            style={[
              styles.inputWithIcon,
              {
                backgroundColor: inputBackground,
                borderColor: inputBorder,
              },
            ]}
          >
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              editable={!isSubmitting}
              secureTextEntry={!showNewPassword}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              placeholderTextColor={colors.text.secondary}
              style={[styles.inputInner, { color: colors.text.primary }]}
            />

            <Pressable
              onPress={() => setShowNewPassword((current) => !current)}
              disabled={isSubmitting}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={colors.text.primary}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.fieldBlock}>
          <Body
            weight="medium"
            style={[styles.label, { color: colors.text.primary }]}
          >
            Confirm new password
          </Body>

          <View
            style={[
              styles.inputWithIcon,
              {
                backgroundColor: inputBackground,
                borderColor: inputBorder,
              },
            ]}
          >
            <TextInput
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              editable={!isSubmitting}
              secureTextEntry={!showConfirmNewPassword}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              placeholderTextColor={colors.text.secondary}
              style={[styles.inputInner, { color: colors.text.primary }]}
            />

            <Pressable
              onPress={() => setShowConfirmNewPassword((current) => !current)}
              disabled={isSubmitting}
              style={styles.eyeButton}
            >
              <Ionicons
                name={
                  showConfirmNewPassword ? "eye-off-outline" : "eye-outline"
                }
                size={22}
                color={colors.text.primary}
              />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={updatePassword}
          disabled={isSubmitting}
          style={[
            styles.confirmButton,
            {
              backgroundColor: colors.brand.primary,
              opacity: isSubmitting ? 0.7 : 1,
            },
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.text.inverse} />
          ) : (
            <Body
              weight="medium"
              style={[styles.confirmText, { color: colors.text.inverse }]}
            >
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
          Password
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
    fontSize: 24,
    lineHeight: 30,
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
  fieldBlock: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  inputWithIcon: {
    minHeight: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  inputInner: {
    flex: 1,
    minHeight: 40,
    fontSize: 15,
    paddingVertical: 0,
  },
  eyeButton: {
    width: 42,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmButton: {
    alignSelf: "center",
    minWidth: 152,
    minHeight: 34,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  confirmText: {
    fontSize: 14,
    lineHeight: 18,
  },
  infoBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  infoTitle: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  backToSettingsButton: {
    alignSelf: "flex-start",
    minHeight: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  backToSettingsText: {
    fontSize: 14,
    lineHeight: 18,
  },
});
