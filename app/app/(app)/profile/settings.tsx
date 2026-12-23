import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type SettingItem = {
  label: string;
  danger?: boolean;
  onPress: () => void;
};

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);

  const goBack = () => {
    if (isLoggingOut) return;

    router.back();
  };

  const goToEditProfile = () => {
    router.push("/(app)/profile/edit");
  };

  const openLogoutModal = () => {
    if (isLoggingOut) return;

    setIsLogoutModalVisible(true);
  };

  const closeLogoutModal = () => {
    if (isLoggingOut) return;

    setIsLogoutModalVisible(false);
  };

  const logout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    setIsLoggingOut(false);

    if (error) {
      Alert.alert("Logout error", error.message);
      return;
    }

    setIsLogoutModalVisible(false);
    router.replace("/auth/login");
  };

  const settings: SettingItem[] = [
    {
      label: "Change password",
      onPress: () => router.push("/(app)/profile/password"),
    },
    {
      label: "Account privacy",
      onPress: () => router.push("/(app)/profile/account-privacy"),
    },
    {
      label: "Edit profile",
      onPress: goToEditProfile,
    },
    {
      label: "Notifications",
      onPress: () => router.push("/(app)/profile/notifications"),
    },
    {
      label: "Language & translations",
      onPress: () => router.push("/(app)/profile/language"),
    },
    {
      label: "Help center",
      onPress: () => router.push("/(app)/profile/help-center"),
    },
    {
      label: "About us",
      onPress: () => router.push("/(app)/profile/about"),
    },
    {
      label: "Deactivate your account",
      danger: true,
      onPress: () => router.push("/(app)/profile/deactivate"),
    },
    {
      label: "Logout",
      danger: true,
      onPress: openLogoutModal,
    },
  ];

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
          disabled={isLoggingOut}
          style={styles.backButton}
        >
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Settings
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.list}>
          {settings.map((item) => (
            <Pressable
              key={item.label}
              onPress={item.onPress}
              disabled={isLoggingOut}
              style={[
                styles.row,
                {
                  borderBottomColor: colors.border.subtle,
                },
              ]}
            >
              <Body
                weight="medium"
                style={[
                  styles.rowText,
                  {
                    color: item.danger
                      ? colors.status.danger
                      : colors.text.primary,
                  },
                ]}
              >
                {item.label}
              </Body>

              {isLoggingOut && item.label === "Logout" ? (
                <ActivityIndicator size="small" color={brandAccent} />
              ) : null}
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={isLogoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeLogoutModal}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              backgroundColor:
                mode === "dark" ? "rgba(0,0,0,0.62)" : "rgba(0,0,0,0.42)",
            },
          ]}
        >
          <View
            style={[
              styles.logoutCard,
              {
                backgroundColor:
                  mode === "dark"
                    ? "rgba(32,32,36,0.94)"
                    : "rgba(255,255,255,0.96)",
                borderColor:
                  mode === "dark"
                    ? "rgba(255,255,255,0.12)"
                    : "rgba(0,0,0,0.08)",
              },
            ]}
          >
            <Body
              weight="medium"
              align="center"
              style={[
                styles.logoutTitle,
                {
                  color: colors.text.primary,
                },
              ]}
            >
              Are you sure you want to logout?
            </Body>

            <Pressable
              onPress={closeLogoutModal}
              disabled={isLoggingOut}
              style={[
                styles.modalAction,
                {
                  borderTopColor:
                    mode === "dark"
                      ? "rgba(255,255,255,0.10)"
                      : "rgba(0,0,0,0.08)",
                },
              ]}
            >
              <Body
                weight="medium"
                align="center"
                style={[
                  styles.cancelText,
                  {
                    color: colors.text.secondary,
                  },
                ]}
              >
                Cancel
              </Body>
            </Pressable>

            <Pressable
              onPress={() => {
                void logout();
              }}
              disabled={isLoggingOut}
              style={[
                styles.modalAction,
                {
                  borderTopColor:
                    mode === "dark"
                      ? "rgba(255,255,255,0.10)"
                      : "rgba(0,0,0,0.08)",
                },
              ]}
            >
              {isLoggingOut ? (
                <ActivityIndicator size="small" color={colors.status.danger} />
              ) : (
                <Body
                  weight="medium"
                  align="center"
                  style={[
                    styles.logoutText,
                    {
                      color: colors.status.danger,
                    },
                  ]}
                >
                  Logout
                </Body>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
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
  list: {
    width: "100%",
  },
  row: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  rowText: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  logoutCard: {
    width: "100%",
    maxWidth: 250,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  logoutTitle: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: 14,
    lineHeight: 20,
  },
  modalAction: {
    minHeight: 44,
    borderTopWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  cancelText: {
    fontSize: 14,
    lineHeight: 20,
  },
  logoutText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
