import { useState } from "react";
import { Modal, View, Pressable } from "react-native";

import { ReportReason, ReportTargetType } from "../../stores";
import { useTheme } from "../../hooks/useTheme";
import { spacing, radius, componentSize, opacity } from "../../theme/tokens";

import { Title, Body, Caption } from "../typography/Typography";
import { Input } from "../Input";
import { Button } from "../Button";

type ReportSheetProps = {
  visible: boolean;
  onClose: () => void;

  targetType: ReportTargetType;
  targetId: string;

  loading: boolean;
  error: string | null;

  onSubmit: (params: { reason: ReportReason; message?: string }) => void;
};

const REASONS: { key: ReportReason; label: string }[] = [
  { key: "spam", label: "Spam" },
  { key: "harassment", label: "Harassment" },
  { key: "hate", label: "Hate" },
  { key: "sexual", label: "Sexual content" },
  { key: "violence", label: "Violence" },
  { key: "misinformation", label: "Misinformation" },
  { key: "other", label: "Other" },
];

export function ReportSheet({
  visible,
  onClose,
  targetType,
  targetId,
  loading,
  error,
  onSubmit,
}: ReportSheetProps) {
  const { colors } = useTheme();

  const [reason, setReason] = useState<ReportReason>("spam");
  const [message, setMessage] = useState("");

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* Backdrop */}
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: colors.background.overlay,
          justifyContent: "flex-end",
        }}
      >
        {/* Sheet */}
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: colors.background.card,
            padding: spacing.md,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            maxHeight: "85%",
          }}
        >
          <Title>Report {targetType}</Title>

          <Caption style={{ marginTop: spacing.xs, opacity: opacity.muted }}>
            Why are you reporting this?
          </Caption>

          {/* Reasons */}
          <View style={{ marginTop: spacing.md }}>
            {REASONS.map((item) => {
              const selected = item.key === reason;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => setReason(item.key)}
                  style={{
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.sm,
                    borderRadius: radius.sm,
                    borderWidth: 1,
                    borderColor: selected
                      ? colors.brand.primary
                      : colors.border.subtle,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Body weight="medium">{item.label}</Body>
                </Pressable>
              );
            })}
          </View>

          {/* Optional message */}
          <View style={{ marginTop: spacing.sm }}>
            <Caption
              style={{
                marginBottom: spacing.xs,
                opacity: opacity.muted,
              }}
            >
              Optional details
            </Caption>
            <Input
              value={message}
              onChangeText={setMessage}
              placeholder="Add more context (optional)"
              height={componentSize.inputHeight}
            />
          </View>

          {error && (
            <Caption style={{ marginTop: spacing.sm, color: "#ff3b30" }}>
              {error}
            </Caption>
          )}

          {/* Actions */}
          <View
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              marginTop: spacing.lg,
            }}
          >
            <View style={{ flex: 1 }}>
              <Button
                label="Cancel"
                onPress={onClose}
                height={componentSize.buttonHeight}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Button
                label={loading ? "Sending..." : "Send"}
                onPress={() =>
                  onSubmit({
                    reason,
                    message: message.trim() || undefined,
                  })
                }
                disabled={loading}
                height={componentSize.buttonHeight}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
