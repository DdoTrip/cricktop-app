import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { useAdminReports } from "../../../hooks/useAdminReports";
import { useTheme } from "../../../hooks/useTheme";
import { telemetry } from "../../../services/telemetry";
import { componentSize, radius, spacing } from "../../../theme/tokens";

type AdminTab = "reports";

export default function AdminScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<AdminTab>("reports");

  const reports = useAdminReports();

  useEffect(() => {
    telemetry.track("admin_opened", {
      initialTab: "reports",
    });
  }, []);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Title style={[styles.title, { color: colors.text.primary }]}>
          Admin
        </Title>

        <Caption style={[styles.subtitle, { color: colors.text.secondary }]}>
          Review reports and apply moderation actions.
        </Caption>
      </View>

      <View style={styles.tabs}>
        <Pressable
          onPress={() => setTab("reports")}
          style={[
            styles.tab,
            {
              borderColor:
                tab === "reports" ? colors.brand.primary : colors.border.subtle,
              backgroundColor:
                tab === "reports"
                  ? colors.background.card
                  : colors.background.main,
            },
          ]}
        >
          <Body
            weight="medium"
            style={{
              color:
                tab === "reports" ? colors.text.primary : colors.text.secondary,
            }}
          >
            Reports
          </Body>
        </Pressable>
      </View>

      {tab === "reports" ? (
        <View>
          <Title style={[styles.sectionTitle, { color: colors.text.primary }]}>
            Reports
          </Title>

          {reports.loading ? (
            <View
              style={[
                styles.stateCard,
                {
                  backgroundColor: colors.background.card,
                  borderColor: colors.border.subtle,
                },
              ]}
            >
              <Body style={{ color: colors.text.secondary }}>
                Loading reports...
              </Body>
            </View>
          ) : null}

          {!reports.loading && reports.reports.length === 0 ? (
            <View
              style={[
                styles.stateCard,
                {
                  backgroundColor: colors.background.card,
                  borderColor: colors.border.subtle,
                },
              ]}
            >
              <Body
                weight="medium"
                align="center"
                style={{ color: colors.text.primary }}
              >
                No reports to review
              </Body>

              <Caption
                align="center"
                style={[styles.emptyText, { color: colors.text.secondary }]}
              >
                New user reports will appear here.
              </Caption>
            </View>
          ) : null}

          {reports.reports.map((report) => (
            <View
              key={report.id}
              style={[
                styles.reportCard,
                {
                  backgroundColor: colors.background.card,
                  borderColor: colors.border.subtle,
                },
              ]}
            >
              <View style={styles.reportHeader}>
                <Body
                  weight="medium"
                  style={[styles.reportTitle, { color: colors.text.primary }]}
                >
                  {report.targetType}
                </Body>

                <Caption style={{ color: colors.text.secondary }}>
                  {report.status}
                </Caption>
              </View>

              <Caption style={{ color: colors.text.secondary }}>
                Target ID
              </Caption>

              <Body
                style={[styles.reportValue, { color: colors.text.primary }]}
              >
                {report.targetId}
              </Body>

              <Caption style={{ color: colors.text.secondary }}>Reason</Caption>

              <Body
                style={[styles.reportValue, { color: colors.text.primary }]}
              >
                {report.reason}
              </Body>

              {report.message ? (
                <>
                  <Caption style={{ color: colors.text.secondary }}>
                    Details
                  </Caption>

                  <Body
                    style={[styles.reportValue, { color: colors.text.primary }]}
                  >
                    {report.message}
                  </Body>
                </>
              ) : null}

              <View style={styles.actions}>
                <Pressable
                  onPress={() => reports.hide(report.id)}
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: colors.brand.primary,
                    },
                  ]}
                >
                  <Body weight="medium" style={{ color: colors.text.inverse }}>
                    Hide
                  </Body>
                </Pressable>

                <Pressable
                  onPress={() => reports.remove(report.id)}
                  style={[
                    styles.actionButton,
                    styles.deleteButton,
                    {
                      borderColor: colors.border.subtle,
                    },
                  ]}
                >
                  <Body weight="medium" style={styles.deleteText}>
                    Delete
                  </Body>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  tabs: {
    flexDirection: "row",
    marginBottom: spacing.lg,
  },
  tab: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 26,
    marginBottom: spacing.md,
  },
  stateCard: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  emptyText: {
    marginTop: spacing.xs,
  },
  reportCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  reportTitle: {
    textTransform: "capitalize",
  },
  reportValue: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    marginTop: spacing.sm,
  },
  actionButton: {
    minHeight: componentSize.buttonHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.sm,
  },
  deleteButton: {
    backgroundColor: "transparent",
    borderWidth: 1,
  },
  deleteText: {
    color: "#FF3B30",
  },
});
