import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { Portal } from "react-native-portalize";

import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../hooks/useTheme";
import { useComments } from "../../hooks/useComments";
import { useRequireAuth } from "../../hooks/useRequireAuth";
import { radius, spacing } from "../../theme/tokens";
import { Title } from "../typography/Typography";

import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";

type SheetHeight = number | `${number}%`;

type CommentsBottomSheetProps = {
  videoId: string | null;
  onClose: () => void;
  sheetHeight?: SheetHeight;
  minHeight?: number;
  maxHeight?: number;
  backdropColor?: string;
};

const CLOSE_DRAG_THRESHOLD = 90;
const CLOSE_VELOCITY_THRESHOLD = 1200;
const SHEET_CLOSE_TRANSLATE_Y = 600;

const DEFAULT_SHEET_HEIGHT: SheetHeight = "65%";
const DEFAULT_SHEET_MIN_HEIGHT = 460;
const DEFAULT_SHEET_MAX_HEIGHT = 600;

const SHEET_BG = "rgba(30,30,34,0.96)";
const HANDLE_BG = "rgba(255,255,255,0.32)";
const BACKDROP_BG = "rgba(0,0,0,0.28)";

const DEFAULT_AVATAR = require("../../assets/avatar/default.png");

export function CommentsBottomSheet({
  videoId,
  onClose,
  sheetHeight = DEFAULT_SHEET_HEIGHT,
  minHeight = DEFAULT_SHEET_MIN_HEIGHT,
  maxHeight = DEFAULT_SHEET_MAX_HEIGHT,
  backdropColor = BACKDROP_BG,
}: CommentsBottomSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { requireAuth } = useRequireAuth();

  const {
    items,
    isLoadingInitial,
    isLoadingMore,
    hasMore,
    loadMore,
    addComment,
    toggleLike,
  } = useComments(videoId);

  const [newComment, setNewComment] = useState("");
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);

  const translateY = useSharedValue(0);
  const startY = useSharedValue(0);
  const isAtTop = useSharedValue(true);
  const isScrolling = useSharedValue(false);

  useEffect(() => {
    if (videoId) {
      translateY.value = 0;
      setNewComment("");
      setSending(false);
      setClosing(false);
    }
  }, [videoId, translateY]);

  const handleClose = useCallback(() => {
    if (closing) return;

    setClosing(true);
    Keyboard.dismiss();

    translateY.value = withSpring(
      SHEET_CLOSE_TRANSLATE_Y,
      { damping: 30, stiffness: 220, overshootClamping: true },
      (finished) => {
        if (finished) {
          runOnJS(onClose)();
        }
      },
    );
  }, [closing, onClose, translateY]);

  const handleSend = useCallback(async () => {
    if (!videoId || closing) return;

    const trimmed = newComment.trim();

    if (!trimmed) return;

    const canContinue = await requireAuth("comment");

    if (!canContinue) {
      return;
    }

    setSending(true);
    await addComment(trimmed);
    setNewComment("");
    setSending(false);
  }, [addComment, closing, newComment, requireAuth, videoId]);

  const handleToggleCommentLike = useCallback(
    async (commentId: string) => {
      const canContinue = await requireAuth("commentLike");

      if (!canContinue) {
        return;
      }

      await toggleLike(commentId);
    },
    [requireAuth, toggleLike],
  );

  const panGesture = Gesture.Pan()
    .activeOffsetY([-15, 15])
    .simultaneousWithExternalGesture(Gesture.Native())
    .onBegin(() => {
      startY.value = translateY.value;
    })
    .onUpdate((evt) => {
      if (closing) return;
      if (isScrolling.value) return;
      if (!isAtTop.value && evt.translationY > 0) return;

      const next = Math.max(0, startY.value + evt.translationY);
      translateY.value = next;
    })
    .onEnd((evt) => {
      if (closing) return;

      const shouldClose =
        translateY.value > CLOSE_DRAG_THRESHOLD ||
        evt.velocityY > CLOSE_VELOCITY_THRESHOLD;

      if (shouldClose) {
        runOnJS(handleClose)();
      } else {
        translateY.value = withSpring(0, {
          damping: 18,
          stiffness: 220,
        });
      }
    });

  const sheetAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateY.value }],
    };
  });

  if (!videoId) return null;

  return (
    <Portal>
      <View style={styles.root} pointerEvents="box-none">
        <Pressable
          style={[styles.backdrop, { backgroundColor: backdropColor }]}
          onPress={handleClose}
          disabled={closing}
        />

        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              styles.sheet,
              sheetAnimatedStyle,
              {
                height: sheetHeight,
                minHeight,
                maxHeight,
                backgroundColor: SHEET_BG,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                paddingBottom: Math.max(insets.bottom, spacing.md),
              },
            ]}
          >
            <View style={styles.handleContainer}>
              <View style={[styles.handle, { backgroundColor: HANDLE_BG }]} />
            </View>

            <Title align="left" style={styles.title}>
              Comments
            </Title>

            <View style={styles.contentArea}>
              {isLoadingInitial ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator
                    size="small"
                    color={colors.brand.primary}
                  />
                </View>
              ) : (
                <FlatList
                  data={items}
                  keyExtractor={(item) => `comment-${item.id}`}
                  style={styles.list}
                  contentContainerStyle={styles.listContent}
                  onScroll={(event) => {
                    const offsetY = event.nativeEvent.contentOffset.y;
                    isAtTop.value = offsetY <= 0;
                  }}
                  onScrollBeginDrag={() => {
                    isScrolling.value = true;
                  }}
                  onScrollEndDrag={() => {
                    isScrolling.value = false;
                  }}
                  onMomentumScrollEnd={() => {
                    isScrolling.value = false;
                  }}
                  scrollEventThrottle={16}
                  onEndReachedThreshold={0.5}
                  onEndReached={() => {
                    if (hasMore && !isLoadingMore && !closing) {
                      loadMore();
                    }
                  }}
                  ListFooterComponent={
                    isLoadingMore ? (
                      <ActivityIndicator
                        style={styles.footerLoader}
                        color={colors.brand.primary}
                      />
                    ) : null
                  }
                  renderItem={({ item }) => (
                    <CommentItem
                      content={item.content}
                      avatarUrl={item.avatar_url || DEFAULT_AVATAR}
                      liked={item.liked_by_me ?? false}
                      likesCount={item.likes_count ?? 0}
                      onToggleLike={() => {
                        void handleToggleCommentLike(item.id);
                      }}
                    />
                  )}
                  keyboardShouldPersistTaps="handled"
                />
              )}
            </View>

            <View style={styles.composerWrap}>
              <CommentComposer
                value={newComment}
                onChange={setNewComment}
                onSend={handleSend}
                sending={sending || closing}
              />
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },

  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  sheet: {
    overflow: "hidden",
  },

  handleContainer: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 10,
  },

  handle: {
    width: 52,
    height: 6,
    borderRadius: radius.pill,
  },

  title: {
    color: "#FFFFFF",
    paddingHorizontal: spacing.lg,
  },

  contentArea: {
    flex: 1,
    marginTop: spacing.md,
    minHeight: 0,
  },

  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  list: {
    flex: 1,
  },

  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },

  footerLoader: {
    marginTop: spacing.md,
  },

  composerWrap: {
    width: "100%",
    paddingTop: spacing.sm,
  },
});
