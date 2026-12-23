import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Portal } from "react-native-portalize";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { Body, Caption, Title } from "../typography/Typography";
import { radius, spacing } from "../../theme/tokens";
import { useLikeUsers } from "../../hooks/useLikeUsers";

type LikeUsersBottomSheetProps = {
  visible: boolean;
  videoId: string | null;
  onClose: () => void;
};

const DEFAULT_AVATAR = require("../../assets/avatar/default.png");

const CLOSE_DRAG_THRESHOLD = 90;
const CLOSE_VELOCITY_THRESHOLD = 1200;
const SHEET_CLOSE_TRANSLATE_Y = 620;

const SHEET_COLORS = {
  backdrop: "rgba(0,0,0,0.34)",
  background: "rgba(30,30,34,0.98)",
  border: "rgba(255,255,255,0.10)",
  handle: "rgba(255,255,255,0.34)",
  textPrimary: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.68)",
  rowPressed: "rgba(255,255,255,0.06)",
  lime: "#BDFD00",
};

export function LikeUsersBottomSheet({
  visible,
  videoId,
  onClose,
}: LikeUsersBottomSheetProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { users, isLoading, error, refresh } = useLikeUsers(videoId, visible);

  const [closing, setClosing] = useState(false);

  const translateY = useSharedValue(0);
  const startY = useSharedValue(0);
  const isAtTop = useSharedValue(true);
  const isScrolling = useSharedValue(false);

  useEffect(() => {
    if (!visible) return;

    translateY.value = 0;
    setClosing(false);
  }, [translateY, visible]);

  const handleClose = useCallback(() => {
    if (closing) return;

    setClosing(true);

    translateY.value = withSpring(
      SHEET_CLOSE_TRANSLATE_Y,
      {
        damping: 30,
        stiffness: 220,
        overshootClamping: true,
      },
      (finished) => {
        if (finished) {
          runOnJS(onClose)();
        }
      },
    );
  }, [closing, onClose, translateY]);

  const goToProfile = useCallback(
    (username: string) => {
      onClose();

      requestAnimationFrame(() => {
        router.push(`/(app)/profile/${encodeURIComponent(username)}` as any);
      });
    },
    [onClose, router],
  );

  const panGesture = Gesture.Pan()
    .activeOffsetY([-15, 15])
    .simultaneousWithExternalGesture(Gesture.Native())
    .onBegin(() => {
      startY.value = translateY.value;
    })
    .onUpdate((event) => {
      if (closing) return;
      if (isScrolling.value) return;
      if (!isAtTop.value && event.translationY > 0) return;

      const nextTranslateY = Math.max(0, startY.value + event.translationY);
      translateY.value = nextTranslateY;
    })
    .onEnd((event) => {
      if (closing) return;

      const shouldClose =
        translateY.value > CLOSE_DRAG_THRESHOLD ||
        event.velocityY > CLOSE_VELOCITY_THRESHOLD;

      if (shouldClose) {
        runOnJS(handleClose)();
        return;
      }

      translateY.value = withSpring(0, {
        damping: 18,
        stiffness: 220,
      });
    });

  const sheetAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateY.value }],
    };
  });

  if (!visible) {
    return null;
  }

  return (
    <Portal>
      <View style={styles.root} pointerEvents="box-none">
        <Pressable
          style={styles.backdrop}
          onPress={handleClose}
          disabled={closing}
        />

        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              styles.sheet,
              sheetAnimatedStyle,
              {
                paddingBottom: Math.max(insets.bottom, spacing.md),
              },
            ]}
          >
            <View style={styles.handleContainer}>
              <View style={styles.handle} />
            </View>

            <View style={styles.header}>
              <Title style={styles.title}>Liked by</Title>

              <Pressable
                onPress={handleClose}
                disabled={closing}
                style={styles.closeButton}
              >
                <Body weight="medium" style={styles.closeText}>
                  Done
                </Body>
              </Pressable>
            </View>

            {isLoading ? (
              <View style={styles.centerState}>
                <ActivityIndicator size="small" color={SHEET_COLORS.lime} />

                <Body align="center" style={styles.centerText}>
                  Loading likes...
                </Body>
              </View>
            ) : error ? (
              <View style={styles.centerState}>
                <Body weight="medium" align="center" style={styles.emptyTitle}>
                  Could not load likes
                </Body>

                <Body align="center" style={styles.centerText}>
                  {error}
                </Body>

                <Pressable
                  onPress={() => {
                    void refresh();
                  }}
                  style={styles.retryButton}
                >
                  <Body weight="medium" style={styles.retryButtonText}>
                    Retry
                  </Body>
                </Pressable>
              </View>
            ) : users.length === 0 ? (
              <View style={styles.centerState}>
                <Body weight="medium" align="center" style={styles.emptyTitle}>
                  No likes yet
                </Body>

                <Body align="center" style={styles.centerText}>
                  Be the first to like this post.
                </Body>
              </View>
            ) : (
              <FlatList
                data={users}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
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
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => goToProfile(item.username)}
                    style={({ pressed }) => [
                      styles.userRow,
                      pressed && styles.userRowPressed,
                    ]}
                  >
                    <Image
                      source={
                        item.avatarUrl
                          ? { uri: item.avatarUrl }
                          : DEFAULT_AVATAR
                      }
                      style={styles.avatar}
                    />

                    <View style={styles.userTextBlock}>
                      <Body
                        weight="medium"
                        numberOfLines={1}
                        style={styles.displayName}
                      >
                        {item.displayName}
                      </Body>

                      <Caption numberOfLines={1} style={styles.username}>
                        @{item.username}
                      </Caption>
                    </View>
                  </Pressable>
                )}
              />
            )}
          </Animated.View>
        </GestureDetector>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: SHEET_COLORS.backdrop,
  },
  sheet: {
    height: "56%",
    minHeight: 380,
    maxHeight: 560,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: SHEET_COLORS.border,
    backgroundColor: SHEET_COLORS.background,
    overflow: "hidden",
  },
  handleContainer: {
    alignItems: "center",
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  handle: {
    width: 52,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: SHEET_COLORS.handle,
  },
  header: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xs,
  },
  title: {
    color: SHEET_COLORS.textPrimary,
    fontSize: 22,
    lineHeight: 28,
  },
  closeButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  closeText: {
    color: SHEET_COLORS.lime,
    fontSize: 14,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  userRow: {
    minHeight: 62,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xs,
  },
  userRowPressed: {
    backgroundColor: SHEET_COLORS.rowPressed,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    marginRight: spacing.md,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  userTextBlock: {
    flex: 1,
  },
  displayName: {
    color: SHEET_COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 19,
  },
  username: {
    color: SHEET_COLORS.textSecondary,
    marginTop: 2,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  centerText: {
    color: SHEET_COLORS.textSecondary,
    marginTop: spacing.sm,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyTitle: {
    color: SHEET_COLORS.textPrimary,
    fontSize: 15,
    lineHeight: 21,
  },
  retryButton: {
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: SHEET_COLORS.lime,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  retryButtonText: {
    color: "#000000",
    fontSize: 13,
    lineHeight: 17,
  },
});
