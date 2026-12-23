import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";

import { telemetry, TelemetryEvent } from "../../services/telemetry";
import { useTheme } from "../../hooks/useTheme";

import { Caption } from "../typography/Typography";
import { spacing, radius, fontSize, fontWeight } from "../../theme/tokens";

type DebugOverlayProps = {
  visible?: boolean;
};

export function DebugOverlay({ visible = true }: DebugOverlayProps) {
  const { colors } = useTheme();
  const [events, setEvents] = useState<TelemetryEvent[]>([]);

  useEffect(() => {
    if (!__DEV__ || !visible) return;

    const interval = setInterval(() => {
      setEvents(telemetry.getBuffer());
    }, 500);

    return () => clearInterval(interval);
  }, [visible]);

  if (!__DEV__ || !visible) return null;

  const lastEvents = events.slice(-6).reverse();

  return (
    <View
      pointerEvents="none"
      style={[
        styles.container,
        {
          backgroundColor: colors.background.overlay,
          borderRadius: radius.sm,
        },
      ]}
    >
      <Caption
        style={{
          color: colors.brand.primary,
          fontWeight: fontWeight.semibold,
          marginBottom: spacing.xs,
        }}
      >
        DEBUG
      </Caption>

      {lastEvents.length === 0 && (
        <Caption style={{ color: colors.text.secondary }}>
          No events yet
        </Caption>
      )}

      {lastEvents.map((event, index) => (
        <Caption
          key={index}
          style={{
            color: colors.text.inverse,
            fontSize: fontSize.xs,
            lineHeight: 14,
          }}
        >
          {formatEvent(event)}
        </Caption>
      ))}
    </View>
  );
}

function formatEvent(event: TelemetryEvent) {
  const time = new Date(event.ts).toLocaleTimeString();
  const payload =
    event.payload && Object.keys(event.payload).length > 0
      ? ` ${JSON.stringify(event.payload)}`
      : "";

  return `${time} · ${event.name}${payload}`;
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 40,
    left: spacing.sm,
    right: spacing.sm,
    padding: spacing.sm,
    zIndex: 9999,
  },
});
