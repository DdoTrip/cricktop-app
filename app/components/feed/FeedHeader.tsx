import { View, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Subtitle } from "../typography/Typography";
import { Colors } from "../../constants/theme";

import { spacing, radius, fontWeight } from "../../theme/tokens";

export type Tab = "following" | "foryou" | "favorites";

type Props = {
  tab: Tab;
  onChange: (tab: Tab) => void;
};

const BRAND_ACTIVE = Colors.dark.brand.primary;

export function FeedHeader({ tab, onChange }: Props) {
  const insets = useSafeAreaInsets();

  const activeBg = BRAND_ACTIVE;

  const inactiveBg = "rgba(30,30,35,0.65)";

  const borderColor = "rgba(255,255,255,0.15)";
  const activeText = "#0B0B0F";
  const inactiveText = "rgba(255,255,255,0.55)";

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.row}>
        <TabItem
          label="Following"
          active={tab === "following"}
          onPress={() => onChange("following")}
          activeBg={activeBg}
          inactiveBg={inactiveBg}
          borderColor={borderColor}
          activeText={activeText}
          inactiveText={inactiveText}
        />

        <TabItem
          label="For you"
          active={tab === "foryou"}
          onPress={() => onChange("foryou")}
          activeBg={activeBg}
          inactiveBg={inactiveBg}
          borderColor={borderColor}
          activeText={activeText}
          inactiveText={inactiveText}
        />

        <TabItem
          label="Favorites"
          active={tab === "favorites"}
          onPress={() => onChange("favorites")}
          activeBg={activeBg}
          inactiveBg={inactiveBg}
          borderColor={borderColor}
          activeText={activeText}
          inactiveText={inactiveText}
        />
      </View>
    </View>
  );
}

function TabItem({
  label,
  active,
  onPress,
  activeBg,
  inactiveBg,
  borderColor,
  activeText,
  inactiveText,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  activeBg: string;
  inactiveBg: string;
  borderColor: string;
  activeText: string;
  inactiveText: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.tab,
        {
          backgroundColor: active ? activeBg : inactiveBg,
          borderWidth: 1,
          borderColor: active ? "transparent" : borderColor,
          ...(active && {
            shadowColor: "#BDFD00",
            shadowOpacity: 0.25,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 0 },
            elevation: 6,
          }),
        },
      ]}
    >
      <Subtitle
        style={{
          color: active ? activeText : inactiveText,
          fontWeight: active ? fontWeight.semibold : fontWeight.medium,
        }}
      >
        {label}
      </Subtitle>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    width: "100%",
    top: 0,
    alignItems: "center",
    zIndex: 10,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: spacing.md,
  },

  tab: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 110,
  },
});
