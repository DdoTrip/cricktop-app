import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";
import {
  getConversationMessages,
  listMyConversations,
  sendMessage,
  type ChatMessage,
  type MessageConversation,
} from "../../../services/messages";

type ChatUi = {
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
  ownBubble: string;
  ownBubbleText: string;
  otherBubble: string;
  otherBubbleText: string;
  danger: string;
};

function formatMessageTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getConversationTitle(
  conversation: MessageConversation | null,
): string {
  if (!conversation) {
    return "Chat";
  }

  return conversation.display_name || conversation.title || "Chat";
}

export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors, mode } = useTheme();

  const scrollRef = useRef<ScrollView | null>(null);

  const [conversation, setConversation] = useState<MessageConversation | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftMessage, setDraftMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const conversationId = typeof id === "string" ? id : "";
  const isDark = mode === "dark";

  const ui: ChatUi = {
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
    ownBubble: colors.brand.accent,
    ownBubbleText: "#000000",
    otherBubble: isDark ? "#202026" : "#EEF0F3",
    otherBubbleText: colors.text.primary,
    danger: colors.status.danger,
  };

  const chatTitle = useMemo(() => {
    return getConversationTitle(conversation);
  }, [conversation]);

  const canSend = draftMessage.trim().length > 0 && !isSending;

  const scrollToEnd = useCallback((animated: boolean) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  }, []);

  const loadMessagesOnly = useCallback(
    async (animated = false) => {
      if (!conversationId) {
        return;
      }

      const nextMessages = await getConversationMessages(conversationId);
      setMessages(nextMessages);
      scrollToEnd(animated);
    },
    [conversationId, scrollToEnd],
  );

  const loadChat = useCallback(async () => {
    if (!conversationId) {
      setIsLoading(false);
      return;
    }

    const [nextConversations, nextMessages] = await Promise.all([
      listMyConversations(),
      getConversationMessages(conversationId),
    ]);

    const nextConversation =
      nextConversations.find((item) => item.id === conversationId) ?? null;

    setConversation(nextConversation);
    setMessages(nextMessages);
    setIsLoading(false);
    scrollToEnd(false);
  }, [conversationId, scrollToEnd]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadOnFocus() {
        setIsLoading(true);

        if (!isActive) {
          return;
        }

        await loadChat();
      }

      void loadOnFocus();

      return () => {
        isActive = false;
      };
    }, [loadChat]),
  );

  useEffect(() => {
    if (!conversationId) {
      return undefined;
    }

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          void loadMessagesOnly(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, loadMessagesOnly]);

  useEffect(() => {
    const keyboardShowEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const keyboardHideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSubscription = Keyboard.addListener(keyboardShowEvent, () => {
      scrollToEnd(true);
    });

    const hideSubscription = Keyboard.addListener(keyboardHideEvent, () => {
      scrollToEnd(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [scrollToEnd]);

  function handleBackPress() {
    router.back();
  }

  function handleInputFocus() {
    scrollToEnd(true);
  }

  async function handleSendPress() {
    const body = draftMessage.trim();

    if (!body || !conversationId || isSending) {
      return;
    }

    setIsSending(true);

    const result = await sendMessage(conversationId, body);

    setIsSending(false);

    if (!result.ok) {
      Alert.alert("Message", result.message);
      return;
    }

    setDraftMessage("");
    setMessages((currentMessages) => {
      const alreadyExists = currentMessages.some(
        (message) => message.id === result.message.id,
      );

      if (alreadyExists) {
        return currentMessages;
      }

      return [...currentMessages, result.message];
    });

    scrollToEnd(true);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: "height" })}
      keyboardVerticalOffset={0}
      style={[styles.screen, { backgroundColor: ui.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + spacing.sm,
            borderBottomColor: ui.rowBorder,
            backgroundColor: ui.background,
          },
        ]}
      >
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
          <Title
            numberOfLines={1}
            style={[styles.title, { color: ui.textPrimary }]}
          >
            {chatTitle}
          </Title>
          <Caption style={[styles.subtitle, { color: ui.textSecondary }]}>
            Direct message
          </Caption>
        </View>

        <View style={styles.headerSide} />
      </View>

      {isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={ui.accent} />
          <Caption style={[styles.loadingText, { color: ui.textSecondary }]}>
            Loading chat...
          </Caption>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.messagesContent,
            {
              paddingBottom: spacing.lg,
            },
          ]}
          onContentSizeChange={() => {
            scrollToEnd(false);
          }}
        >
          {messages.length > 0 ? (
            messages.map((message) => (
              <MessageBubble key={message.id} message={message} ui={ui} />
            ))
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
              <Text style={[styles.emptyIcon, { color: ui.textMuted }]}>
                💬
              </Text>
              <Body style={[styles.emptyTitle, { color: ui.textPrimary }]}>
                No messages yet
              </Body>
              <Caption style={[styles.emptyText, { color: ui.textSecondary }]}>
                Send the first message to start this conversation.
              </Caption>
            </View>
          )}
        </ScrollView>
      )}

      <View
        style={[
          styles.composerWrapper,
          {
            paddingBottom: insets.bottom + spacing.sm,
            borderTopColor: ui.rowBorder,
            backgroundColor: ui.background,
          },
        ]}
      >
        <View
          style={[
            styles.composer,
            {
              borderColor: ui.inputBorder,
              backgroundColor: ui.input,
            },
          ]}
        >
          <TextInput
            value={draftMessage}
            onChangeText={setDraftMessage}
            onFocus={handleInputFocus}
            placeholder="Message"
            placeholderTextColor={ui.textMuted}
            multiline
            maxLength={2000}
            returnKeyType="default"
            style={[styles.messageInput, { color: ui.textPrimary }]}
          />

          <Pressable
            onPress={handleSendPress}
            disabled={!canSend}
            style={[
              styles.sendButton,
              {
                backgroundColor: canSend ? ui.accent : ui.surfaceSoft,
              },
            ]}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={ui.accentText} />
            ) : (
              <Text
                style={[
                  styles.sendIcon,
                  {
                    color: canSend ? ui.accentText : ui.textMuted,
                  },
                ]}
              >
                ↑
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

type MessageBubbleProps = {
  message: ChatMessage;
  ui: ChatUi;
};

function MessageBubble({ message, ui }: MessageBubbleProps) {
  const isOwnMessage = message.is_own_message;

  return (
    <View
      style={[
        styles.messageRow,
        {
          justifyContent: isOwnMessage ? "flex-end" : "flex-start",
        },
      ]}
    >
      <View
        style={[
          styles.messageBubble,
          {
            backgroundColor: isOwnMessage ? ui.ownBubble : ui.otherBubble,
            borderBottomRightRadius: isOwnMessage ? radius.sm : radius.lg,
            borderBottomLeftRadius: isOwnMessage ? radius.lg : radius.sm,
          },
        ]}
      >
        <Body
          style={[
            styles.messageBody,
            {
              color: isOwnMessage ? ui.ownBubbleText : ui.otherBubbleText,
            },
          ]}
        >
          {message.body}
        </Body>

        <Caption
          style={[
            styles.messageTime,
            {
              color: isOwnMessage ? "rgba(0,0,0,0.54)" : ui.textSecondary,
            },
          ]}
        >
          {formatMessageTime(message.created_at)}
        </Caption>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    columnGap: spacing.md,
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
    alignItems: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
  },
  headerSide: {
    width: 40,
    height: 40,
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    rowGap: spacing.sm,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: "600",
  },
  messagesScroll: {
    flex: 1,
  },
  messagesContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  messageRow: {
    flexDirection: "row",
    marginBottom: spacing.sm,
  },
  messageBubble: {
    maxWidth: "78%",
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  messageBody: {
    fontSize: 14,
    fontWeight: "600",
  },
  messageTime: {
    alignSelf: "flex-end",
    marginTop: spacing.xs,
    fontSize: 10,
    fontWeight: "700",
  },
  composerWrapper: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  composer: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "flex-end",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    columnGap: spacing.sm,
  },
  messageInput: {
    flex: 1,
    maxHeight: 120,
    minHeight: 34,
    paddingTop: 7,
    paddingBottom: 7,
    fontSize: 14,
    fontWeight: "600",
  },
  sendButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
  },
  sendIcon: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 22,
  },
  emptyState: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginTop: spacing.lg,
  },
  emptyIcon: {
    fontSize: 34,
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
