import React from "react";
import { View, StyleSheet } from "react-native";

import { spacing, radius } from "../../theme/tokens";
import { useTheme } from "../../hooks/useTheme";
import { Body } from "../typography/Typography";

type FeedModerationStateProps = {
  variant: "deleted" | "hidden" | "empty";
};

export function FeedModerationState({ variant }: FeedModerationStateProps) {
  const { colors } = useTheme();
  const copy = getCopyByVariant(variant);

  return (
    <View
      style={[styles.overlay, { backgroundColor: colors.background.overlay }]}
    >
      <View style={[styles.card, { backgroundColor: colors.background.card }]}>
        <Body
          align="center"
          weight="medium"
          style={{ marginBottom: spacing.xs }}
        >
          {copy.title}
        </Body>

        <Body align="center" secondary>
          {copy.subtitle}
        </Body>
      </View>
    </View>
  );
}

function getCopyByVariant(variant: FeedModerationStateProps["variant"]) {
  switch (variant) {
    case "deleted":
      return {
        title: "This video is no longer available",
        subtitle:
          "It may have been removed due to moderation or by the creator",
      };

    case "hidden":
      return {
        title: "This video is hidden",
        subtitle: "We can't show this content right now.",
      };

    case "empty":
      return {
        title: "No videos available",
        subtitle: "Check back later to see new content.",
      };
  }
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    pointerEvents: "none",
  },
  card: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    maxWidth: "80%",
  },
});
