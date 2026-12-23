import { View } from "react-native";

import { useTheme } from "../../../hooks/useTheme";
import { Title, Body } from "../../../components/typography/Typography";
import { spacing } from "../../../theme/tokens";

export default function ProfileIndexScreen() {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
        padding: spacing.md,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Title style={{ marginBottom: spacing.sm }}>My Profile</Title>
      <Body secondary>This screen will be implemented soon</Body>
    </View>
  );
}
