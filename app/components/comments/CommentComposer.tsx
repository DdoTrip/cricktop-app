import React, { useMemo } from "react";
import { View, TextInput, Pressable, StyleSheet } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing, radius } from "../../theme/tokens";

import SendIcon from "../../assets/icons/send.svg";

type Props = {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  sending: boolean;
};

export function CommentComposer({ value, onChange, onSend, sending }: Props) {
  const insets = useSafeAreaInsets();

  const canSend = useMemo(() => {
    return value.trim().length > 0 && !sending;
  }, [value, sending]);

  const handleSend = () => {
    if (!canSend) return;
    onSend();
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: Math.max(insets.bottom, spacing.sm),
        },
      ]}
    >
      <View style={styles.inputWrapper}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Write your comment"
          placeholderTextColor="rgba(255,255,255,0.72)"
          style={styles.input}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />

        <Pressable
          onPress={handleSend}
          disabled={!canSend}
          hitSlop={10}
          style={{ opacity: canSend ? 1 : 0.4 }}
        >
          <View style={styles.sendWrap}>
            <SendIcon width={22} height={22} color="#FFFFFF" />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    minHeight: 54,
    backgroundColor: "rgba(8,8,10,0.92)",
  },

  input: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    marginRight: spacing.sm,
  },

  sendWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
