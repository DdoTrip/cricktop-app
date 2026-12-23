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

type NotificationSettingKey =
  | "push_notifications"
  | "comments"
  | "likes"
  | "new_followers"
  | "mentions"
  | "direct_messages"
  | "match_reminders"
  | "marketing_updates";

type NotificationSettingsState = Record<NotificationSettingKey, boolean>;

type NotificationSettingsRow = NotificationSettingsState & {
  user_id: string;
  updated_at: string | null;
};

type NotificationOption = {
  key: NotificationSettingKey;
  title: string;
  description: string;
  isMaster?: boolean;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsState = {
  push_notifications: true,
  comments: true,
  likes: true,
  new_followers: true,
  mentions: true,
  direct_messages: true,
  match_reminders: true,
  marketing_updates: false,
};

const NOTIFICATION_OPTIONS: NotificationOption[] = [
  {
    key: "push_notifications",
    title: "Push Notifications",
    description:
      "Turn push notifications on or off for important CrickTop activity.",
    isMaster: true,
  },
  {
    key: "comments",
    title: "Comments",
    description: "Get notified when someone comments on your posts.",
  },
  {
    key: "likes",
    title: "Likes",
    description: "Get notified when someone likes your content.",
  },
  {
    key: "new_followers",
    title: "New followers",
    description: "Get notified when someone starts following you.",
  },
  {
    key: "mentions",
    title: "Mentions",
    description: "Get notified when someone mentions or tags you.",
  },
  {
    key: "direct_messages",
    title: "Direct messages",
    description: "Get notified when someone sends you a message.",
  },
  {
    key: "match_reminders",
    title: "Match reminders",
    description: "Get reminders for cricket matches and related activity.",
  },
  {
    key: "marketing_updates",
    title: "Product updates",
    description: "Receive occasional CrickTop news, releases and updates.",
  },
];

function mapRowToSettings(row: Partial<NotificationSettingsRow>) {
  return {
    push_notifications: Boolean(row.push_notifications),
    comments: Boolean(row.comments),
    likes: Boolean(row.likes),
    new_followers: Boolean(row.new_followers),
    mentions: Boolean(row.mentions),
    direct_messages: Boolean(row.direct_messages),
    match_reminders: Boolean(row.match_reminders),
    marketing_updates: Boolean(row.marketing_updates),
  };
}

export default function ProfileNotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [userId, setUserId] = useState<string | null>(null);
  const [settings, setSettings] = useState<NotificationSettingsState>(
    DEFAULT_NOTIFICATION_SETTINGS,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<NotificationSettingKey | null>(
    null,
  );

  const isSaving = savingKey !== null;

  const goBack = () => {
    if (isSaving) return;

    router.back();
  };

  useEffect(() => {
    let cancelled = false;

    async function loadNotificationSettings() {
      setIsLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError || !user) {
        setIsLoading(false);

        Alert.alert(
          "Session error",
          userError?.message ?? "Could not read your active session.",
        );
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("notification_settings")
        .select(
          `
          user_id,
          push_notifications,
          comments,
          likes,
          new_followers,
          mentions,
          direct_messages,
          match_reminders,
          marketing_updates,
          updated_at
          `,
        )
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setIsLoading(false);
        Alert.alert("Notifications error", error.message);
        return;
      }

      if (!data) {
        const { error: insertError } = await supabase
          .from("notification_settings")
          .insert({
            user_id: user.id,
            ...DEFAULT_NOTIFICATION_SETTINGS,
          });

        if (cancelled) return;

        setIsLoading(false);

        if (insertError) {
          Alert.alert("Notifications error", insertError.message);
          return;
        }

        setSettings({ ...DEFAULT_NOTIFICATION_SETTINGS });
        return;
      }

      setSettings(mapRowToSettings(data as NotificationSettingsRow));
      setIsLoading(false);
    }

    void loadNotificationSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  const updateSetting = async (
    key: NotificationSettingKey,
    nextValue: boolean,
  ) => {
    if (!userId || isSaving) return;

    const previousSettings = settings;
    const nextSettings = {
      ...settings,
      [key]: nextValue,
    };

    setSettings(nextSettings);
    setSavingKey(key);

    const { error } = await supabase
      .from("notification_settings")
      .update({
        [key]: nextValue,
      })
      .eq("user_id", userId);

    setSavingKey(null);

    if (error) {
      setSettings(previousSettings);
      Alert.alert("Notifications error", error.message);
    }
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
          disabled={isSaving}
          style={styles.backButton}
        >
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Notifications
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
              Loading notification settings...
            </Body>
          </View>
        ) : (
          <View style={styles.list}>
            {NOTIFICATION_OPTIONS.map((option) => {
              const value = settings[option.key];
              const isCurrentSaving = savingKey === option.key;
              const isDisabled =
                isSaving || (!option.isMaster && !settings.push_notifications);

              return (
                <View
                  key={option.key}
                  style={[
                    styles.row,
                    {
                      borderBottomColor: colors.border.subtle,
                      opacity: isDisabled && !isCurrentSaving ? 0.5 : 1,
                    },
                  ]}
                >
                  <View style={styles.rowContent}>
                    <Body
                      weight="medium"
                      style={[
                        styles.rowTitle,
                        {
                          color: colors.text.primary,
                        },
                      ]}
                    >
                      {option.title}
                    </Body>

                    <Body
                      style={[
                        styles.rowDescription,
                        {
                          color: colors.text.secondary,
                        },
                      ]}
                    >
                      {option.description}
                    </Body>
                  </View>

                  <View style={styles.switchWrap}>
                    {isCurrentSaving ? (
                      <ActivityIndicator size="small" color={brandAccent} />
                    ) : (
                      <Switch
                        value={value}
                        disabled={isDisabled}
                        onValueChange={(nextValue) => {
                          void updateSetting(option.key, nextValue);
                        }}
                        trackColor={{
                          false: colors.border.strong,
                          true: brandAccent,
                        }}
                        thumbColor={
                          mode === "dark"
                            ? colors.text.primary
                            : colors.text.inverse
                        }
                        ios_backgroundColor={colors.border.strong}
                      />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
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
  list: {
    width: "100%",
  },
  row: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    paddingVertical: spacing.sm,
  },
  rowContent: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  rowTitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 2,
  },
  rowDescription: {
    maxWidth: "96%",
    fontSize: 12,
    lineHeight: 17,
  },
  switchWrap: {
    width: 72,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
});
