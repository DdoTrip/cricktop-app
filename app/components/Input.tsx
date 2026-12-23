import { TextInput, View } from "react-native";

import { useTheme } from "../hooks/useTheme";

import {
  radius,
  spacing,
  fontSize,
  fontWeight,
  componentSize,
} from "../theme/tokens";

type InputProps = {
  placeholder: string;
  secureTextEntry?: boolean;
  value?: string;
  onChangeText?: (text: string) => void;
  height?: number;
};

export function Input({
  height = componentSize.inputHeight,
  ...props
}: InputProps) {
  const { colors } = useTheme();

  return (
    <View>
      <TextInput
        {...props}
        style={{
          height,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border.subtle,
          paddingHorizontal: spacing.md,
          color: colors.text.primary,
          fontSize: fontSize.md,
          fontWeight: fontWeight.medium,
        }}
        placeholderTextColor={colors.text.secondary}
      />
    </View>
  );
}
