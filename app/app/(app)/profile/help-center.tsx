import { useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

type HelpCategory = {
  title: string;
  description: string;
};

type HelpQuestion = {
  question: string;
  answer: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";
const SUPPORT_EMAIL = "demo@example.com";

const HELP_CATEGORIES: HelpCategory[] = [
  {
    title: "Account & profile",
    description: "Manage your profile, password, privacy and login options.",
  },
  {
    title: "Posts & videos",
    description: "Learn how to upload, delete and manage your cricket content.",
  },
  {
    title: "Followers & privacy",
    description:
      "Understand followers, following and private account behavior.",
  },
  {
    title: "Notifications",
    description: "Control comments, likes, follows and app notifications.",
  },
];

const HELP_QUESTIONS: HelpQuestion[] = [
  {
    question: "How do I change my password?",
    answer:
      "Go to Settings, open Password and enter your current password with the new one. Google accounts manage passwords through Google.",
  },
  {
    question: "How do I make my account private?",
    answer: "Go to Settings, open Account privacy and turn on Private account.",
  },
  {
    question: "How do I upload a video?",
    answer:
      "Open your profile, tap the plus action and choose a video from your gallery or record one with your camera.",
  },
  {
    question: "How do I delete one of my posts?",
    answer:
      "Open your profile and long press one of your own post thumbnails to delete it.",
  },
  {
    question: "What happens if I deactivate my account?",
    answer:
      "Your account is marked as deactivated and you are logged out. If you log in again, your account is restored automatically.",
  },
];

export default function ProfileHelpCenterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [searchQuery, setSearchQuery] = useState("");

  const surfaceColor =
    mode === "dark" ? "rgba(255,255,255,0.06)" : colors.background.card;

  const surfaceBorderColor =
    mode === "dark" ? "rgba(255,255,255,0.08)" : colors.border.subtle;

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const filteredQuestions = useMemo(() => {
    const cleanQuery = searchQuery.trim().toLowerCase();

    if (!cleanQuery) {
      return HELP_QUESTIONS;
    }

    return HELP_QUESTIONS.filter((item) => {
      const question = item.question.toLowerCase();
      const answer = item.answer.toLowerCase();

      return question.includes(cleanQuery) || answer.includes(cleanQuery);
    });
  }, [searchQuery]);

  const goBack = () => {
    router.back();
  };

  const contactSupport = async () => {
    const subject = encodeURIComponent("CrickTop support request");
    const body = encodeURIComponent(
      `Hi CrickTop team,

I need help with:

Account email:
Issue:

Device:
App version: ${appVersion}

Thank you.`,
    );

    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;

    try {
      await Linking.openURL(mailtoUrl);
    } catch {
      Alert.alert(
        "Could not open email",
        `Please send your support request to ${SUPPORT_EMAIL}.`,
      );
    }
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
          Help center
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Body style={[styles.introText, { color: colors.text.secondary }]}>
          Find answers about your account, profile, privacy, posts and CrickTop
          settings.
        </Body>

        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search help"
          placeholderTextColor={colors.text.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.searchInput,
            {
              color: colors.text.primary,
              backgroundColor: surfaceColor,
              borderColor: surfaceBorderColor,
            },
          ]}
        />

        <Body
          weight="medium"
          style={[styles.sectionTitle, { color: colors.text.primary }]}
        >
          Popular topics
        </Body>

        <View style={styles.categoriesGrid}>
          {HELP_CATEGORIES.map((category) => (
            <View
              key={category.title}
              style={[
                styles.categoryCard,
                {
                  backgroundColor: surfaceColor,
                  borderColor: surfaceBorderColor,
                },
              ]}
            >
              <Body
                weight="medium"
                style={[styles.categoryTitle, { color: colors.text.primary }]}
              >
                {category.title}
              </Body>

              <Body
                style={[
                  styles.categoryDescription,
                  { color: colors.text.secondary },
                ]}
              >
                {category.description}
              </Body>
            </View>
          ))}
        </View>

        <Body
          weight="medium"
          style={[styles.sectionTitle, { color: colors.text.primary }]}
        >
          Frequently asked questions
        </Body>

        <View style={styles.faqList}>
          {filteredQuestions.length === 0 ? (
            <View
              style={[
                styles.emptyState,
                {
                  backgroundColor: surfaceColor,
                  borderColor: surfaceBorderColor,
                },
              ]}
            >
              <Body
                weight="medium"
                align="center"
                style={[styles.emptyTitle, { color: colors.text.primary }]}
              >
                No results found
              </Body>

              <Body
                align="center"
                style={[styles.emptyText, { color: colors.text.secondary }]}
              >
                Try searching for account, password, privacy, posts or
                notifications.
              </Body>
            </View>
          ) : (
            filteredQuestions.map((item) => (
              <View
                key={item.question}
                style={[
                  styles.faqItem,
                  {
                    borderBottomColor: colors.border.subtle,
                  },
                ]}
              >
                <Body
                  weight="medium"
                  style={[styles.questionText, { color: colors.text.primary }]}
                >
                  {item.question}
                </Body>

                <Body
                  style={[styles.answerText, { color: colors.text.secondary }]}
                >
                  {item.answer}
                </Body>
              </View>
            ))
          )}
        </View>

        <View
          style={[
            styles.supportCard,
            {
              backgroundColor: surfaceColor,
              borderColor: surfaceBorderColor,
            },
          ]}
        >
          <Body
            weight="medium"
            style={[styles.supportTitle, { color: colors.text.primary }]}
          >
            Still need help?
          </Body>

          <Body style={[styles.supportText, { color: colors.text.secondary }]}>
            Contact CrickTop support and we will help you with your account.
          </Body>

          <Body style={[styles.supportEmail, { color: colors.text.secondary }]}>
            {SUPPORT_EMAIL}
          </Body>

          <Pressable
            onPress={() => {
              void contactSupport();
            }}
            style={[
              styles.supportButton,
              {
                backgroundColor: brandAccent,
              },
            ]}
          >
            <Body weight="medium" style={styles.supportButtonText}>
              Contact support
            </Body>
          </Pressable>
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
  introText: {
    maxWidth: "94%",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  searchInput: {
    minHeight: 46,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  categoriesGrid: {
    rowGap: spacing.sm,
    marginBottom: spacing.lg,
  },
  categoryCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  categoryTitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  categoryDescription: {
    fontSize: 12,
    lineHeight: 17,
  },
  faqList: {
    marginBottom: spacing.lg,
  },
  faqItem: {
    borderBottomWidth: 1,
    paddingVertical: spacing.md,
  },
  questionText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  answerText: {
    maxWidth: "96%",
    fontSize: 12,
    lineHeight: 18,
  },
  emptyState: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  emptyTitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 18,
  },
  supportCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  supportTitle: {
    fontSize: 15,
    lineHeight: 21,
    marginBottom: spacing.xs,
  },
  supportText: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.xs,
  },
  supportEmail: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  supportButton: {
    alignSelf: "flex-start",
    minHeight: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  supportButtonText: {
    color: "#000000",
    fontSize: 14,
    lineHeight: 18,
  },
});
