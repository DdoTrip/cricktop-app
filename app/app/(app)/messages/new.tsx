import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import {
  createDirectConversation,
  searchMessageRecipients,
  type MessageProfile,
} from "../../../services/messages";

type NewMessageUi = {
  background: string;
  surface: string;
  surfaceSoft: string;
  input: string;
  inputBorder: string;
  rowBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  danger: string;
};

function getProfileDisplayName(profile: MessageProfile): string {
  return profile.full_name?.trim() || profile.username?.trim() || "User";
}

function getProfileUsername(profile: MessageProfile): string {
  const username = profile.username?.trim();

  if (!username) {
    return "@user";
  }

  return username.startsWith("@") ? username : `@${username}`;
}

function getInitials(value: string): string {
  const cleaned = value.trim();

  if (!cleaned) {
    return "CT";
  }

  const parts = cleaned.replace(/^@+/, "").split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export default function NewMessageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const [query, setQuery] = useState("");
  const [recipients, setRecipients] = useState<MessageProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const isDark = mode === "dark";

  const ui: NewMessageUi = {
    background: colors.background.main,
    surface: colors.background.card,
    surfaceSoft: isDark ? colors.brand.secondary : "#EEF0F3",
    input: isDark ? "#15151A" : "#F0F2F5",
    inputBorder: colors.border.subtle,
    rowBorder: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)",
    textPrimary: colors.text.primary,
    textSecondary: colors.text.secondary,
    textMuted: colors.text.disabled,
    accent: colors.brand.accent,
    accentText: "#000000",
    danger: colors.status.danger,
  };

  const normalizedQuery = useMemo(() => query.trim(), [query]);

  useEffect(() => {
    let isActive = true;

    async function runSearch() {
      if (normalizedQuery.length < 2) {
        setRecipients([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);

      const nextRecipients = await searchMessageRecipients(normalizedQuery);

      if (isActive) {
        setRecipients(nextRecipients);
        setIsSearching(false);
      }
    }

    const timeoutId = setTimeout(() => {
      void runSearch();
    }, 300);

    return () => {
      isActive = false;
      clearTimeout(timeoutId);
    };
  }, [normalizedQuery]);

  const handleBackPress = useCallback(() => {
    router.back();
  }, [router]);

  async function handleRecipientPress(profile: MessageProfile) {
    if (selectedUserId) {
      return;
    }

    setSelectedUserId(profile.id);

    const result = await createDirectConversation(profile.id);

    setSelectedUserId(null);

    if (!result.ok) {
      Alert.alert("New message", result.message);
      return;
    }

    router.replace(`/(app)/messages/${result.conversationId}`);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      style={[styles.screen, { backgroundColor: ui.background }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + spacing.xl,
          },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={handleBackPress}
            style={[
              styles.backButton,
              {
                borderColor: ui.inputBorder,
                backgroundColor: ui.surfaceSoft,
              },
            ]}
          >
            <Text style={[styles.backIcon, { color: ui.textPrimary }]}>‹</Text>
          </Pressable>

          <View style={styles.headerCopy}>
            <Title style={[styles.title, { color: ui.textPrimary }]}>
              New message
            </Title>
            <Caption style={[styles.subtitle, { color: ui.textSecondary }]}>
              Search users to start a direct conversation.
            </Caption>
          </View>
        </View>

        <View
          style={[
            styles.searchBox,
            {
              borderColor: ui.inputBorder,
              backgroundColor: ui.input,
            },
          ]}
        >
          <Text style={[styles.searchIcon, { color: ui.textMuted }]}>⌕</Text>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by username or name"
            placeholderTextColor={ui.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            style={[styles.searchInput, { color: ui.textPrimary }]}
          />

          {query.trim().length > 0 ? (
            <Pressable onPress={() => setQuery("")} style={styles.clearButton}>
              <Text style={[styles.clearButtonText, { color: ui.textMuted }]}>
                ×
              </Text>
            </Pressable>
          ) : null}
        </View>

        {normalizedQuery.length > 0 && normalizedQuery.length < 2 ? (
          <Caption style={[styles.helperText, { color: ui.textMuted }]}>
            Type at least 2 characters to search.
          </Caption>
        ) : null}

        {isSearching ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color={ui.accent} />
            <Caption style={[styles.loadingText, { color: ui.textSecondary }]}>
              Searching users...
            </Caption>
          </View>
        ) : null}

        {!isSearching && normalizedQuery.length < 2 ? (
          <View
            style={[
              styles.emptyState,
              {
                borderColor: ui.inputBorder,
                backgroundColor: ui.surface,
              },
            ]}
          >
            <Text style={[styles.emptyIcon, { color: ui.textMuted }]}>@</Text>
            <Body style={[styles.emptyTitle, { color: ui.textPrimary }]}>
              Find someone to message
            </Body>
            <Caption style={[styles.emptyText, { color: ui.textSecondary }]}>
              Search for a profile and create a private conversation.
            </Caption>
          </View>
        ) : null}

        {!isSearching &&
        normalizedQuery.length >= 2 &&
        recipients.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              {
                borderColor: ui.inputBorder,
                backgroundColor: ui.surface,
              },
            ]}
          >
            <Text style={[styles.emptyIcon, { color: ui.textMuted }]}>⌕</Text>
            <Body style={[styles.emptyTitle, { color: ui.textPrimary }]}>
              No users found
            </Body>
            <Caption style={[styles.emptyText, { color: ui.textSecondary }]}>
              Try another username or display name.
            </Caption>
          </View>
        ) : null}

        {recipients.length > 0 ? (
          <View style={styles.resultsList}>
            <Caption style={[styles.sectionLabel, { color: ui.textMuted }]}>
              Results
            </Caption>

            {recipients.map((profile) => (
              <RecipientRow
                key={profile.id}
                profile={profile}
                ui={ui}
                isLoading={selectedUserId === profile.id}
                onPress={() => handleRecipientPress(profile)}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type RecipientRowProps = {
  profile: MessageProfile;
  ui: NewMessageUi;
  isLoading: boolean;
  onPress: () => void;
};

function RecipientRow({ profile, ui, isLoading, onPress }: RecipientRowProps) {
  const displayName = getProfileDisplayName(profile);
  const username = getProfileUsername(profile);
  const initials = getInitials(displayName || username);

  return (
    <Pressable
      onPress={onPress}
      disabled={isLoading}
      style={[
        styles.recipientRow,
        {
          borderBottomColor: ui.rowBorder,
        },
      ]}
    >
      {profile.avatar_url ? (
        <Image
          source={{ uri: profile.avatar_url }}
          style={[styles.avatarImage, { backgroundColor: ui.surfaceSoft }]}
        />
      ) : (
        <View style={[styles.avatar, { backgroundColor: ui.surfaceSoft }]}>
          <Text style={[styles.avatarText, { color: ui.textPrimary }]}>
            {initials}
          </Text>
        </View>
      )}

      <View style={styles.recipientCopy}>
        <Body
          numberOfLines={1}
          style={[styles.recipientName, { color: ui.textPrimary }]}
        >
          {displayName}
        </Body>
        <Caption
          numberOfLines={1}
          style={[styles.recipientUsername, { color: ui.textSecondary }]}
        >
          {username}
        </Caption>
      </View>

      <View
        style={[
          styles.messageButton,
          {
            backgroundColor: ui.accent,
          },
        ]}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color={ui.accentText} />
        ) : (
          <Caption style={[styles.messageButtonText, { color: ui.accentText }]}>
            Message
          </Caption>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: spacing.md,
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 20,
  },
  backIcon: {
    fontSize: 32,
    fontWeight: "400",
    lineHeight: 34,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: 13,
    fontWeight: "600",
  },
  searchBox: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  searchIcon: {
    width: 22,
    fontSize: 18,
    fontWeight: "500",
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: "600",
  },
  clearButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  clearButtonText: {
    fontSize: 22,
    fontWeight: "500",
    lineHeight: 24,
  },
  helperText: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: spacing.md,
  },
  loadingState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl,
    rowGap: spacing.sm,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginTop: spacing.lg,
  },
  emptyIcon: {
    fontSize: 36,
    fontWeight: "900",
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  emptyText: {
    textAlign: "center",
    marginTop: spacing.xs,
  },
  resultsList: {
    marginTop: spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  recipientRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    columnGap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarText: {
    fontSize: 13,
    fontWeight: "900",
  },
  recipientCopy: {
    flex: 1,
  },
  recipientName: {
    fontSize: 14,
    fontWeight: "800",
  },
  recipientUsername: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
  },
  messageButton: {
    minWidth: 82,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  messageButtonText: {
    fontSize: 12,
    fontWeight: "900",
  },
});
