import React, { useRef } from "react";
import { View, StyleSheet, Image, Pressable, Text } from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { Body } from "../typography/Typography";
import { spacing, radius } from "../../theme/tokens";

type Props = {
  content: string;
  avatarUrl?: string | null;
  liked?: boolean;
  likesCount?: number;
  onToggleLike?: () => void;
};

const DEFAULT_AVATAR = require("../../assets/avatar/default.png");

const BUBBLE_BG = "rgba(8,8,10,0.92)";

export function CommentItem({
  content,
  avatarUrl,
  liked = false,
  likesCount = 0,
  onToggleLike,
}: Props) {
  const lastTap = useRef(0);
  const hasLikes = likesCount > 0;

  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const triggerAnimation = () => {
    scale.value = 1.4;
    scale.value = withSpring(1, {
      damping: 8,
      stiffness: 200,
    });
  };

  const handleTap = () => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 300;

    if (lastTap.current && now - lastTap.current < DOUBLE_PRESS_DELAY) {
      triggerAnimation();
      onToggleLike?.();
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  };

  const handleLikePress = () => {
    triggerAnimation();
    onToggleLike?.();
  };

  const avatarSource =
    avatarUrl && typeof avatarUrl === "string" && avatarUrl.trim().length > 0
      ? { uri: avatarUrl }
      : DEFAULT_AVATAR;

  return (
    <View style={styles.row}>
      {/* Avatar */}
      <Image source={avatarSource} style={styles.avatar} resizeMode="cover" />

      {/* Content */}
      <View style={styles.contentContainer}>
        <View style={styles.bubbleWrapper}>
          <Pressable onPress={handleTap}>
            <View style={styles.bubble}>
              <Body style={styles.text}>{content}</Body>
            </View>
          </Pressable>

          {(hasLikes || liked) && (
            <Pressable onPress={handleLikePress} style={styles.likeContainer}>
              <Animated.Text
                style={[
                  styles.heart,
                  liked && styles.heartActive,
                  animatedStyle,
                ]}
              >
                ❤️
              </Animated.Text>

              {hasLikes && <Text style={styles.count}>{likesCount}</Text>}
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: spacing.md,
    width: "100%",
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    marginRight: spacing.sm,
  },

  contentContainer: {
    flex: 1,
  },

  bubbleWrapper: {
    alignSelf: "flex-start",
    position: "relative",
    maxWidth: "80%",
  },

  bubble: {
    backgroundColor: BUBBLE_BG,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },

  text: {
    color: "#FFFFFF",
    flexShrink: 1,
  },

  likeContainer: {
    position: "absolute",
    right: -12,
    bottom: -6,
    flexDirection: "row",
    alignItems: "center",
  },

  heart: {
    fontSize: 18,
    color: "#AAA",
  },

  heartActive: {
    color: "#FF2D55",
  },

  count: {
    marginLeft: 4,
    fontSize: 12,
    color: "#AAA",
  },
});
