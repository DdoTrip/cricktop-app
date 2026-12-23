import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

const ABOUT_ITEMS = [
  {
    title: "Our mission",
    description:
      "CrickTop is built to connect cricket fans, players and creators through short-form cricket content.",
  },
  {
    title: "Community",
    description:
      "We want CrickTop to be a safe and engaging place to share cricket moments, discover talent and follow the game.",
  },
  {
    title: "Product vision",
    description:
      "Our goal is to create a modern cricket-first social experience with profiles, posts, comments, notifications and community features.",
  },
];

export default function ProfileAboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const surfaceColor =
    mode === "dark" ? "rgba(255,255,255,0.06)" : colors.background.card;

  const surfaceBorderColor =
    mode === "dark" ? "rgba(255,255,255,0.08)" : colors.border.subtle;

  const logoSource =
    mode === "dark"
      ? require("../../../assets/logo/cricktop-white.png")
      : require("../../../assets/logo/cricktop-black.png");

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const goBack = () => {
    router.back();
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background.main,
          paddingTop: insets.top + spacing.sm,
        },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable onPress={goBack} style={styles.backButton}>
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          About us
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: surfaceColor,
              borderColor: surfaceBorderColor,
            },
          ]}
        >
          <Image source={logoSource} style={styles.logo} resizeMode="contain" />

          <Body
            align="center"
            style={[styles.heroText, { color: colors.text.secondary }]}
          >
            A cricket-first social platform designed for modern fans, players
            and creators.
          </Body>
        </View>

        <View style={styles.infoList}>
          {ABOUT_ITEMS.map((item) => (
            <View
              key={item.title}
              style={[
                styles.infoCard,
                {
                  backgroundColor: surfaceColor,
                  borderColor: surfaceBorderColor,
                },
              ]}
            >
              <Body
                weight="medium"
                style={[styles.infoTitle, { color: colors.text.primary }]}
              >
                {item.title}
              </Body>

              <Body
                style={[
                  styles.infoDescription,
                  { color: colors.text.secondary },
                ]}
              >
                {item.description}
              </Body>
            </View>
          ))}
        </View>

        <View
          style={[
            styles.versionCard,
            {
              borderTopColor: colors.border.subtle,
            },
          ]}
        >
          <Body style={[styles.versionText, { color: colors.text.secondary }]}>
            Version {appVersion}
          </Body>

          <Body style={[styles.versionText, { color: colors.text.secondary }]}>
            © CrickTop. All rights reserved.
          </Body>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  content: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    marginBottom: spacing.md,
    alignItems: "center",
  },
  logo: {
    width: 190,
    height: 54,
    marginBottom: spacing.md,
  },
  heroText: {
    maxWidth: "92%",
    fontSize: 13,
    lineHeight: 19,
  },
  infoList: {
    rowGap: spacing.sm,
    marginBottom: spacing.lg,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  infoTitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  infoDescription: {
    fontSize: 12,
    lineHeight: 18,
  },
  versionCard: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
  },
  versionText: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.xs,
  },
});
