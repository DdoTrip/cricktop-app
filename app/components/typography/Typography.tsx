import React from "react";
import { StyleSheet, TextStyle, StyleProp, TextProps } from "react-native";

import { TextPrimitive } from "../ui/TextPrimitive";
import { useTheme } from "../../hooks/useTheme";
import { typography, fontWeight } from "../../theme/tokens";

/**
 * Base props tipadas correctamente.
 * Ahora extiende TextProps (clave para que fontWeight no dé error)
 */
type BaseTypographyProps = Omit<TextProps, "style"> & {
  align?: TextStyle["textAlign"];
  style?: StyleProp<TextStyle>;
};

/**
 * Hero title (Profile name, big headers)
 */
export function TitleXL({
  children,
  align = "left",
  style,
  ...rest
}: BaseTypographyProps) {
  const { colors } = useTheme();

  return (
    <TextPrimitive
      {...rest}
      style={[
        styles.titleXL,
        { color: colors.text.primary, textAlign: align },
        style,
      ]}
    >
      {children}
    </TextPrimitive>
  );
}

export function Title({
  children,
  align = "left",
  style,
  ...rest
}: BaseTypographyProps) {
  const { colors } = useTheme();

  return (
    <TextPrimitive
      {...rest}
      style={[
        styles.title,
        { color: colors.text.primary, textAlign: align },
        style,
      ]}
    >
      {children}
    </TextPrimitive>
  );
}

export function Subtitle({
  children,
  align = "left",
  style,
  ...rest
}: BaseTypographyProps) {
  const { colors } = useTheme();

  return (
    <TextPrimitive
      {...rest}
      style={[
        styles.subtitle,
        { color: colors.text.primary, textAlign: align },
        style,
      ]}
    >
      {children}
    </TextPrimitive>
  );
}

type BodyProps = BaseTypographyProps & {
  weight?: "regular" | "medium";
  secondary?: boolean;
};

export function Body({
  children,
  align = "left",
  weight = "regular",
  secondary = false,
  style,
  ...rest
}: BodyProps) {
  const { colors } = useTheme();

  return (
    <TextPrimitive
      {...rest}
      style={[
        styles.body,
        weight === "medium" && styles.bodyMedium,
        {
          color: secondary ? colors.text.secondary : colors.text.primary,
          textAlign: align,
        },
        style,
      ]}
    >
      {children}
    </TextPrimitive>
  );
}

export function Caption({
  children,
  align = "left",
  style,
  ...rest
}: BaseTypographyProps) {
  const { colors } = useTheme();

  return (
    <TextPrimitive
      {...rest}
      style={[
        styles.caption,
        { color: colors.text.secondary, textAlign: align },
        style,
      ]}
    >
      {children}
    </TextPrimitive>
  );
}

const styles = StyleSheet.create({
  titleXL: {
    fontSize: typography.titleXL.fontSize,
    lineHeight: typography.titleXL.lineHeight,
    fontWeight: typography.titleXL.fontWeight,
  },
  title: {
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
    fontWeight: typography.title.fontWeight,
  },
  subtitle: {
    fontSize: typography.subtitle.fontSize,
    lineHeight: typography.subtitle.lineHeight,
    fontWeight: typography.subtitle.fontWeight,
  },
  body: {
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    fontWeight: typography.body.fontWeight,
  },
  bodyMedium: {
    fontWeight: fontWeight.medium,
  },
  caption: {
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    fontWeight: typography.caption.fontWeight,
  },
});
