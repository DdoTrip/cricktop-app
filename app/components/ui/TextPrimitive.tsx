import React from "react";
import {
  Text,
  type TextProps,
  StyleSheet,
  StyleProp,
  TextStyle,
} from "react-native";

import { useTheme } from "../../hooks/useTheme";

type Props = Omit<TextProps, "style"> & {
  style?: StyleProp<TextStyle>;
};

export function TextPrimitive({ style, ...rest }: Props) {
  const { colors } = useTheme();

  return (
    <Text
      {...rest}
      style={[styles.base, { color: colors.text.primary } as TextStyle, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    // Primitivo neutro: no define tipografía
  },
});
