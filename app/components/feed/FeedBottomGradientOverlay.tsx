import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

export function FeedBottomGradientOverlay() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[
        "rgba(0,0,0,0.0)",
        "rgba(0,0,0,0.25)",
        "rgba(0,0,0,0.55)",
        "rgba(0,0,0,0.85)",
      ]}
      style={styles.gradient}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 300,
    zIndex: 4,
  },
});
