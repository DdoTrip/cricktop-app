import { Pressable, Image } from "react-native";

import { useTheme } from "../hooks/useTheme";
import { Subtitle } from "./typography/Typography";

import { radius, componentSize, spacing } from "../theme/tokens";

type ButtonVariant = "primary" | "oauth" | "secondary";

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  height?: number;
  variant?: ButtonVariant;
  icon?: any;
};

export function Button({
  label,
  onPress,
  disabled = false,
  height = componentSize.buttonHeight,
  variant = "primary",
  icon,
}: ButtonProps) {
  const { colors, mode } = useTheme();
  const isDark = mode === "dark";

  let backgroundColor = "transparent";
  let textColor = "colors.text.primary";
  let borderWidth = 0;
  let borderColor = "transparent";

  if (variant === "primary") {
    if (disabled) {
      backgroundColor = isDark ? "#181818" : "#E0E0E0";
      textColor = colors.text.secondary;
    } else {
      backgroundColor = colors.brand.primary;
      textColor = isDark ? "#000000" : "#FFFFFF";
    }
  }

  if (variant === "oauth") {
    backgroundColor = isDark ? "#181818" : "#F2F2F2";
    textColor = colors.text.primary;
  }

  if (variant === "secondary") {
    backgroundColor = "transparent";
    textColor = colors.brand.primary;
    borderWidth = 1;
    borderColor = colors.border.strong;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        height,
        borderRadius: radius.md,
        backgroundColor,
        borderWidth,
        borderColor,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
      }}
    >
      {icon && (
        <Image
          source={icon}
          style={{
            width: 20,
            height: 20,
            marginRight: spacing.sm,
            resizeMode: "contain",
          }}
        />
      )}

      <Subtitle align="center" style={{ color: textColor }}>
        {label}
      </Subtitle>
    </Pressable>
  );
}
