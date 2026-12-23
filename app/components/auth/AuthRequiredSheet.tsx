import { Image, Pressable, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { Portal } from "react-native-portalize";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../Button";
import { Body, Caption, Title } from "../typography/Typography";
import { useTheme } from "../../hooks/useTheme";
import {
  componentSize,
  opacity,
  radius,
  spacing,
  zIndex,
} from "../../theme/tokens";

export type AuthRequiredReason =
  | "welcome"
  | "like"
  | "comment"
  | "commentLike"
  | "follow"
  | "createPost"
  | "save"
  | "favorite"
  | "report"
  | "messages"
  | "notifications"
  | "profile"
  | "settings"
  | "default";

type AuthRequiredSheetProps = {
  visible: boolean;
  reason: AuthRequiredReason;
  onClose: () => void;
  onLogin: () => void;
  onCreateAccount: () => void;
};

type AuthCopy = {
  title: string;
  message: string;
  tertiaryAction: string;
};

function getAuthCopy(reason: AuthRequiredReason): AuthCopy {
  switch (reason) {
    case "welcome":
      return {
        title: "Welcome to CrickTop",
        message:
          "Watch cricket videos, discover creators, and share your own cricket moments.",
        tertiaryAction: "Continue as guest",
      };

    case "like":
      return {
        title: "Log in to like this video.",
        message:
          "Create an account or log in to interact with posts, follow profiles, and upload cricket videos.",
        tertiaryAction: "Maybe later",
      };

    case "comment":
      return {
        title: "Log in to comment.",
        message:
          "Join CrickTop to take part in the conversation and support cricket creators.",
        tertiaryAction: "Maybe later",
      };

    case "commentLike":
      return {
        title: "Log in to like comments.",
        message:
          "Create an account or log in to react to comments and join the cricket community.",
        tertiaryAction: "Maybe later",
      };

    case "follow":
      return {
        title: "Log in to follow this profile.",
        message:
          "Follow creators, keep up with their videos, and build your cricket network.",
        tertiaryAction: "Maybe later",
      };

    case "createPost":
      return {
        title: "Log in to upload your own cricket videos.",
        message:
          "Create your profile, post cricket moments, and start building your audience on CrickTop.",
        tertiaryAction: "Continue exploring",
      };

    case "save":
      return {
        title: "Log in to save this video.",
        message:
          "Save your favorite cricket videos and find them again from your profile.",
        tertiaryAction: "Maybe later",
      };

    case "favorite":
      return {
        title: "Log in to add this video to Favorites.",
        message:
          "Create an account or log in to keep your favorite cricket moments in one place.",
        tertiaryAction: "Maybe later",
      };

    case "report":
      return {
        title: "Log in to report content.",
        message:
          "Help keep CrickTop safe by reporting videos, profiles, or comments that break the rules.",
        tertiaryAction: "Maybe later",
      };

    case "messages":
      return {
        title: "Log in to send messages.",
        message:
          "Start conversations, reply to creators, and keep track of your cricket network.",
        tertiaryAction: "Continue exploring",
      };

    case "notifications":
      return {
        title: "Log in to see your activity.",
        message:
          "See likes, comments, follows, mentions, and updates from your cricket community.",
        tertiaryAction: "Continue exploring",
      };

    case "profile":
      return {
        title: "Create your CrickTop profile.",
        message:
          "Upload videos, follow creators, save posts, and build your cricket identity.",
        tertiaryAction: "Continue exploring",
      };

    case "settings":
      return {
        title: "Log in to manage your account.",
        message:
          "Access your profile, privacy settings, account controls, and support options.",
        tertiaryAction: "Maybe later",
      };

    default:
      return {
        title: "Log in to continue.",
        message:
          "Create an account or log in to interact with posts, follow profiles, and upload cricket videos.",
        tertiaryAction: "Maybe later",
      };
  }
}

export function AuthRequiredSheet({
  visible,
  reason,
  onClose,
  onLogin,
  onCreateAccount,
}: AuthRequiredSheetProps) {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();

  if (!visible) {
    return null;
  }

  const copy = getAuthCopy(reason);

  return (
    <Portal>
      <View style={styles.root} pointerEvents="box-none">
        <Pressable style={styles.backdrop} onPress={onClose} />

        <BlurView
          intensity={mode === "dark" ? 70 : 45}
          tint={mode === "dark" ? "dark" : "light"}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background.card,
              borderColor: colors.border.subtle,
              paddingBottom: Math.max(insets.bottom, spacing.lg),
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View
              style={[
                styles.handle,
                {
                  backgroundColor: colors.text.secondary,
                  opacity: opacity.disabled,
                },
              ]}
            />
          </View>

          <View style={styles.logoWrap}>
            <Image
              source={
                mode === "dark"
                  ? require("../../assets/logo/ct-logo-white.png")
                  : require("../../assets/logo/ct-logo-black.png")
              }
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Title align="center" style={styles.title}>
            {copy.title}
          </Title>

          <Body secondary align="center" style={styles.message}>
            {copy.message}
          </Body>

          <View style={styles.actions}>
            <Button
              label="Log in"
              variant="primary"
              height={componentSize.buttonHeight}
              onPress={onLogin}
            />

            <Button
              label="Create account"
              variant="secondary"
              height={componentSize.buttonHeight}
              onPress={onCreateAccount}
            />

            <Pressable onPress={onClose} style={styles.tertiaryButton}>
              <Caption
                align="center"
                style={[
                  styles.tertiaryText,
                  {
                    color: colors.text.secondary,
                  },
                ]}
              >
                {copy.tertiaryAction}
              </Caption>
            </Pressable>
          </View>
        </BlurView>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    zIndex: zIndex.modal,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.52)",
  },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: radius.pill,
  },
  logoWrap: {
    alignItems: "center",
    marginBottom: spacing.md,
  },
  logo: {
    width: 92,
    height: 92,
  },
  title: {
    marginHorizontal: spacing.sm,
  },
  message: {
    marginTop: spacing.sm,
    marginHorizontal: spacing.sm,
  },
  actions: {
    rowGap: spacing.sm,
    marginTop: spacing.lg,
  },
  tertiaryButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  tertiaryText: {
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
