import { View, StyleSheet } from "react-native";

import { spacing, radius } from "../../theme/tokens";
import { useTheme } from "../../hooks/useTheme";
import { Body } from "../typography/Typography";

type FeedLoadingStateProps = {
  /**
   * Motivo del loading (solo UX, no negocio)
   */
  reason: "initial" | "tab_switch";
};

export function FeedLoadingState({ reason }: FeedLoadingStateProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[styles.overlay, { backgroundColor: colors.background.overlay }]}
    >
      <View style={[styles.card, { backgroundColor: colors.background.card }]}>
        <Body align="center" weight="medium">
          {getCopyByReason(reason)}
        </Body>
      </View>
    </View>
  );
}

/**
 * Copy UX centralizado
 */
function getCopyByReason(reason: FeedLoadingStateProps["reason"]) {
  switch (reason) {
    case "initial":
      return "Loading content...";

    case "tab_switch":
      return "Switching content...";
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
