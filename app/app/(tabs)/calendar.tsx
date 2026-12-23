import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Caption, Title } from "../../components/typography/Typography";
import { useTheme } from "../../hooks/useTheme";
import { radius, spacing } from "../../theme/tokens";

type CalendarTab = "latest" | "following" | "live" | "finals" | "odi";

const CALENDAR_TABS: { label: string; value: CalendarTab }[] = [
  { label: "Latest", value: "latest" },
  { label: "Following", value: "following" },
  { label: "Live", value: "live" },
  { label: "Finals", value: "finals" },
  { label: "ODI", value: "odi" },
];

function getEmptyStateCopy(activeTab: CalendarTab) {
  if (activeTab === "following") {
    return {
      title: "No followed matches right now.",
      message: "Follow teams and creators to personalize your match calendar.",
    };
  }

  if (activeTab === "live") {
    return {
      title: "No live matches available right now.",
      message: "Live cricket updates will appear here when they are available.",
    };
  }

  if (activeTab === "finals") {
    return {
      title: "No finals available right now.",
      message: "Finals and key fixtures will appear here when available.",
    };
  }

  if (activeTab === "odi") {
    return {
      title: "No ODI matches available right now.",
      message: "ODI fixtures will appear here when available.",
    };
  }

  return {
    title: "No matches available right now.",
    message: "Cricket fixtures and updates will appear here when available.",
  };
}

export default function CalendarScreen() {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<CalendarTab>("latest");

  const isDark = mode === "dark";
  const emptyStateCopy = getEmptyStateCopy(activeTab);

  const ui = {
    background: colors.background.main,
    surfaceRaised: isDark ? "#18181D" : "#FFFFFF",
    surfaceMuted: isDark ? colors.brand.secondary : "#EEF0F3",
    border: colors.border.subtle,
    textPrimary: colors.text.primary,
    textSecondary: colors.text.secondary,
    textMuted: colors.text.disabled,
    accent: colors.brand.accent,
    accentText: "#000000",
  };

  return (
    <View style={[styles.screen, { backgroundColor: ui.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + 136,
          },
        ]}
      >
        <View style={styles.header}>
          <Title style={[styles.title, { color: ui.textPrimary }]}>
            Calendar
          </Title>

          <Caption style={[styles.subtitle, { color: ui.textSecondary }]}>
            Match updates will appear here once cricket data is available.
          </Caption>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}
        >
          {CALENDAR_TABS.map((tab) => {
            const isActive = tab.value === activeTab;

            return (
              <Pressable
                key={tab.value}
                onPress={() => setActiveTab(tab.value)}
                style={[
                  styles.tab,
                  {
                    backgroundColor: isActive ? ui.accent : ui.surfaceMuted,
                  },
                ]}
              >
                <Caption
                  style={[
                    styles.tabText,
                    {
                      color: isActive ? ui.accentText : ui.textPrimary,
                    },
                  ]}
                >
                  {tab.label}
                </Caption>
              </Pressable>
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.emptyState,
            {
              backgroundColor: ui.surfaceRaised,
              borderColor: ui.border,
            },
          ]}
        >
          <Text style={styles.emptyIcon}>🏏</Text>

          <Body style={[styles.emptyTitle, { color: ui.textPrimary }]}>
            {emptyStateCopy.title}
          </Body>

          <Caption style={[styles.emptyText, { color: ui.textSecondary }]}>
            {emptyStateCopy.message}
          </Caption>
        </View>

        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: ui.surfaceRaised,
              borderColor: ui.border,
            },
          ]}
        >
          <Caption style={[styles.infoLabel, { color: ui.textMuted }]}>
            RELEASE STATUS
          </Caption>

          <Body style={[styles.infoTitle, { color: ui.textPrimary }]}>
            Cricket data is not connected yet
          </Body>

          <Caption style={[styles.infoText, { color: ui.textSecondary }]}>
            This screen is ready for production and will display real match data
            once the provider integration is enabled.
          </Caption>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    rowGap: spacing.md,
  },
  header: {
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 18,
  },
  tabsContent: {
    columnGap: spacing.sm,
    paddingRight: spacing.md,
    paddingBottom: spacing.xs,
  },
  tab: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "700",
  },
  emptyState: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    fontSize: 38,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyText: {
    maxWidth: 280,
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
  infoTitle: {
    marginTop: spacing.sm,
    fontSize: 16,
    fontWeight: "800",
  },
  infoText: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
  },
});
