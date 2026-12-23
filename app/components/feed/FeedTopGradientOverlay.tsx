import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

export function FeedTopGradientOverlay() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[
        "rgba(0,0,0,0.75)",
        "rgba(0,0,0,0.45)",
        "rgba(0,0,0,0.15)",
        "rgba(0,0,0,0.0)",
      ]}
      style={styles.gradient}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 260,
    zIndex: 4,
  },
});
