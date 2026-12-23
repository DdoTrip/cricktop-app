import { View, type ViewProps } from "react-native";

import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
};

export function ThemedView({
  style,
  lightColor,
  darkColor,
  ...otherProps
}: ThemedViewProps) {
  const colorScheme = useColorScheme() ?? "light";

  const backgroundColor =
    colorScheme === "dark"
      ? (darkColor ?? Colors.dark.background.main)
      : (lightColor ?? Colors.light.background.main);

  return <View style={[{ backgroundColor }, style]} {...otherProps} />;
}
