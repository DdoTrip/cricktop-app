import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Caption, Title } from "../../components/typography/Typography";
import { Button } from "../../components/Button";
import { useTheme } from "../../hooks/useTheme";
import { componentSize, radius, spacing } from "../../theme/tokens";
import { supabase } from "../../lib/supabase";
import {
  listMyConversations,
  type MessageConversation,
} from "../../services/messages";

import MessagesIcon from "../../assets/iconsNav/mensajes.svg";

const CRICKTOP_LOGO_WHITE = require("../../assets/logo/cricktop-white.png");
const CRICKTOP_LOGO_BLACK = require("../../assets/logo/cricktop-black.png");
const CRICKTOP_CT_LOGO_WHITE = require("../../assets/logo/ct-logo-white.png");
const CRICKTOP_CT_LOGO_BLACK = require("../../assets/logo/ct-logo-black.png");

type MessagesUi = {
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

function formatConversationTime(value: string | null): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  if (diffMinutes < 1) {
    return "now";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }

  if (diffHours < 24) {
    return `${diffHours}h`;
  }

  if (diffDays === 1) {
    return "Yesterday";
  }

  if (diffDays < 7) {
    return `${diffDays}d`;
  }

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
  });
}

function GuestMessagesState({
  ui,
  logoSource,
  onLogin,
  onCreateAccount,
  onExplore,
}: {
  ui: MessagesUi;
  logoSource: number;
  onLogin: () => void;
  onCreateAccount: () => void;
  onExplore: () => void;
}) {
  return (
    <View style={styles.guestWrap}>
      <View
        style={[
          styles.guestCard,
          {
            backgroundColor: ui.surface,
            borderColor: ui.inputBorder,
          },
        ]}
      >
        <Image source={logoSource} style={styles.guestLogo} />

        <Title
          align="center"
          style={[
            styles.guestTitle,
            {
              color: ui.textPrimary,
            },
          ]}
        >
          Message cricket creators
        </Title>

        <Body
          align="center"
          style={[
            styles.guestText,
            {
              color: ui.textSecondary,
            },
          ]}
        >
          Log in to start conversations, reply to creators, and keep track of
          your cricket network.
        </Body>

        <View style={styles.guestActions}>
          <Button label="Log in" variant="primary" onPress={onLogin} />

          <Button
            label="Create account"
            variant="secondary"
            onPress={onCreateAccount}
          />

          <Pressable onPress={onExplore} style={styles.guestTertiaryButton}>
            <Caption
              align="center"
              style={[
                styles.guestTertiaryText,
                {
                  color: ui.textSecondary,
                },
              ]}
            >
              Continue exploring
            </Caption>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function MessagesScreen() {
  const router = useRouter();
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();

  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState("");
  const [conversations, setConversations] = useState<MessageConversation[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isDark = mode === "dark";

  const ui: MessagesUi = {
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

  const logoSource = isDark ? CRICKTOP_LOGO_WHITE : CRICKTOP_LOGO_BLACK;
  const guestLogoSource = isDark
    ? CRICKTOP_CT_LOGO_WHITE
    : CRICKTOP_CT_LOGO_BLACK;

  const loadConversations = useCallback(
    async ({ showLoading = false }: { showLoading?: boolean } = {}) => {
      if (showLoading) {
        setIsLoading(true);
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setIsGuest(true);
        setConversations([]);

        if (showLoading) {
          setIsLoading(false);
        }

        return;
      }

      setIsGuest(false);

      const nextConversations = await listMyConversations();
      setConversations(nextConversations);

      if (showLoading) {
        setIsLoading(false);
      }
    },
    [],
  );

  const scheduleRealtimeRefresh = useCallback(() => {
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }

    refreshTimeoutRef.current = setTimeout(() => {
      void loadConversations({ showLoading: false });
    }, 250);
  }, [loadConversations]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadOnFocus() {
        setIsLoading(true);

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!isActive) {
          return;
        }

        if (!session) {
          setIsGuest(true);
          setConversations([]);
          setIsLoading(false);
          return;
        }

        setIsGuest(false);

        const nextConversations = await listMyConversations();

        if (isActive) {
          setConversations(nextConversations);
          setIsLoading(false);
        }
      }

      void loadOnFocus();

      return () => {
        isActive = false;
      };
    }, []),
  );

  useEffect(() => {
    const channel = supabase
      .channel("messages-inbox-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .subscribe();

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      void supabase.removeChannel(channel);
    };
  }, [scheduleRealtimeRefresh]);

  const filteredConversations = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return conversations;
    }

    return conversations.filter((conversation) => {
      const searchableText = [
        conversation.display_name,
        conversation.title,
        conversation.last_message,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [conversations, query]);

  const unreadTotal = useMemo(() => {
    return conversations.reduce(
      (total, conversation) => total + conversation.unread_count,
      0,
    );
  }, [conversations]);

  async function handleRefresh() {
    setIsRefreshing(true);
    await loadConversations({ showLoading: false });
    setIsRefreshing(false);
  }

  function handleNewMessagePress() {
    if (isGuest) {
      router.push("/auth/login" as never);
      return;
    }

    router.push("/(app)/messages/new");
  }

  function handleConversationPress(conversation: MessageConversation) {
    router.push(`/(app)/messages/${conversation.id}`);
  }

  function goToLogin() {
    router.push("/auth/login" as never);
  }

  function goToCreateAccount() {
    router.push("/auth/sign-in" as never);
  }

  function goExplore() {
    router.replace("/(tabs)" as never);
  }

  return (
    <View style={[styles.screen, { backgroundColor: ui.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            tintColor={ui.accent}
            colors={[ui.accent]}
            onRefresh={handleRefresh}
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + 112,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerSide} />

          <Image source={logoSource} resizeMode="contain" style={styles.logo} />

          <Pressable
            onPress={handleNewMessagePress}
            style={[
              styles.newMessageButton,
              {
                borderColor: ui.inputBorder,
                backgroundColor: ui.surfaceSoft,
              },
            ]}
          >
            <Text style={[styles.newMessageIcon, { color: ui.textPrimary }]}>
              +
            </Text>
          </Pressable>
        </View>

        {isGuest ? (
          <GuestMessagesState
            ui={ui}
            logoSource={guestLogoSource}
            onLogin={goToLogin}
            onCreateAccount={goToCreateAccount}
            onExplore={goExplore}
          />
        ) : (
          <>
            <View
              style={[
                styles.searchBox,
                {
                  borderColor: ui.inputBorder,
                  backgroundColor: ui.input,
                },
              ]}
            >
              <Text style={[styles.searchIcon, { color: ui.textMuted }]}>
                ⌕
              </Text>

              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor={ui.textMuted}
                autoCorrect={false}
                autoCapitalize="none"
                style={[styles.searchInput, { color: ui.textPrimary }]}
              />

              {query.trim().length > 0 ? (
                <Pressable
                  onPress={() => setQuery("")}
                  style={styles.clearButton}
                >
                  <Text
                    style={[styles.clearButtonText, { color: ui.textMuted }]}
                  >
                    ×
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.metaRow}>
              <Caption style={[styles.metaText, { color: ui.textMuted }]}>
                {unreadTotal > 0
                  ? `${unreadTotal} unread messages`
                  : "Direct messages"}
              </Caption>

              <Caption style={[styles.metaText, { color: ui.textMuted }]}>
                {conversations.length} conversations
              </Caption>
            </View>

            {isLoading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator size="small" color={ui.accent} />
                <Caption
                  style={[styles.loadingText, { color: ui.textSecondary }]}
                >
                  Loading messages...
                </Caption>
              </View>
            ) : filteredConversations.length > 0 ? (
              <View style={styles.list}>
                {filteredConversations.map((conversation) => (
                  <ConversationRow
                    key={conversation.id}
                    conversation={conversation}
                    ui={ui}
                    onPress={() => handleConversationPress(conversation)}
                  />
                ))}
              </View>
            ) : (
              <View
                style={[
                  styles.emptyState,
                  {
                    borderColor: ui.inputBorder,
                    backgroundColor: ui.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.emptyIconShell,
                    {
                      backgroundColor: ui.surfaceSoft,
                      borderColor: ui.inputBorder,
                    },
                  ]}
                >
                  <MessagesIcon width={34} height={34} color={ui.textMuted} />
                </View>

                <Body style={[styles.emptyTitle, { color: ui.textPrimary }]}>
                  {query.trim().length > 0
                    ? "No conversations found"
                    : "No messages yet"}
                </Body>

                <Caption
                  style={[styles.emptyText, { color: ui.textSecondary }]}
                >
                  {query.trim().length > 0
                    ? "Try another search term."
                    : "Start a new message to create your first conversation."}
                </Caption>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

type ConversationRowProps = {
  conversation: MessageConversation;
  ui: MessagesUi;
  onPress: () => void;
};

function ConversationRow({ conversation, ui, onPress }: ConversationRowProps) {
  const timestamp = formatConversationTime(conversation.last_message_at);

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.conversationRow,
        {
          borderBottomColor: ui.rowBorder,
        },
      ]}
    >
      <View style={styles.avatarWrapper}>
        {conversation.avatar_url ? (
          <Image
            source={{ uri: conversation.avatar_url }}
            style={[styles.avatarImage, { backgroundColor: ui.surfaceSoft }]}
          />
        ) : (
          <View style={[styles.avatar, { backgroundColor: ui.surfaceSoft }]}>
            <Text style={[styles.avatarText, { color: ui.textPrimary }]}>
              {conversation.initials}
            </Text>
          </View>
        )}

        {conversation.unread_count > 0 ? (
          <View
            style={[
              styles.onlineDot,
              {
                borderColor: ui.background,
                backgroundColor: ui.accent,
              },
            ]}
          />
        ) : null}
      </View>

      <View style={styles.conversationContent}>
        <View style={styles.conversationTopRow}>
          <Body
            numberOfLines={1}
            style={[styles.conversationTitle, { color: ui.textPrimary }]}
          >
            {conversation.display_name}
          </Body>

          <Caption style={[styles.timestamp, { color: ui.textMuted }]}>
            {timestamp}
          </Caption>
        </View>

        <View style={styles.conversationBottomRow}>
          <Caption
            numberOfLines={1}
            style={[styles.lastMessage, { color: ui.textSecondary }]}
          >
            {conversation.last_message}
          </Caption>

          {conversation.unread_count > 0 ? (
            <View style={[styles.unreadBadge, { backgroundColor: ui.accent }]}>
              <Caption style={[styles.unreadText, { color: ui.accentText }]}>
                {conversation.unread_count}
              </Caption>
            </View>
          ) : null}
        </View>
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
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  headerSide: {
    width: 32,
    height: 32,
  },
  logo: {
    width: 92,
    height: 24,
  },
  newMessageButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 16,
  },
  newMessageIcon: {
    fontSize: 22,
    fontWeight: "500",
    lineHeight: 24,
  },
  guestWrap: {
    minHeight: 430,
    justifyContent: "center",
  },
  guestCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  guestLogo: {
    width: 96,
    height: 96,
    resizeMode: "contain",
    marginBottom: spacing.md,
  },
  guestTitle: {
    marginBottom: spacing.sm,
  },
  guestText: {
    maxWidth: 310,
    marginBottom: spacing.lg,
  },
  guestActions: {
    width: "100%",
    rowGap: spacing.sm,
  },
  guestTertiaryButton: {
    minHeight: componentSize.buttonHeight - spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  guestTertiaryText: {
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  searchBox: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  searchIcon: {
    width: 22,
    fontSize: 17,
    fontWeight: "500",
  },
  searchInput: {
    flex: 1,
    minHeight: 34,
    paddingVertical: 0,
    fontSize: 12,
    fontWeight: "600",
  },
  clearButton: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  clearButtonText: {
    fontSize: 20,
    fontWeight: "500",
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: spacing.md,
    marginBottom: spacing.sm,
  },
  metaText: {
    fontSize: 11,
    fontWeight: "600",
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
  list: {
    rowGap: spacing.xs,
  },
  conversationRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    columnGap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  avatarWrapper: {
    width: 40,
    height: 40,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarText: {
    fontSize: 12,
    fontWeight: "900",
  },
  onlineDot: {
    position: "absolute",
    right: 0,
    bottom: 1,
    width: 10,
    height: 10,
    borderWidth: 2,
    borderRadius: 5,
  },
  conversationContent: {
    flex: 1,
  },
  conversationTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: spacing.sm,
  },
  conversationTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
  },
  timestamp: {
    fontSize: 11,
    fontWeight: "600",
  },
  conversationBottomRow: {
    minHeight: 20,
    flexDirection: "row",
    alignItems: "center",
    columnGap: spacing.sm,
    marginTop: 2,
  },
  lastMessage: {
    flex: 1,
    fontSize: 11,
    fontWeight: "500",
  },
  unreadBadge: {
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 5,
  },
  unreadText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
  },
  emptyState: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginTop: spacing.lg,
  },
  emptyIconShell: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 32,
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
});
