import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useState, useCallback, useEffect } from "react";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing, radius } from "../../theme/tokens";
import { Body } from "../typography/Typography";
import { useTheme } from "../../hooks/useTheme";

import { useReport } from "../../hooks/useReport";
import { useRequireAuth } from "../../hooks/useRequireAuth";
import { ReportSheet } from "../report/ReportSheet";
import type { ReportReason, ReportTargetType } from "../../stores";
import { isPostSaved, savePost, toggleSavedPost } from "../../services/profile";
import { supabase } from "../../lib/supabase";

type Props = {
  visible: boolean;
  onClose: () => void;
  videoId: string;
  username: string;
};

type TargetProfileRow = {
  id: string;
  username: string | null;
};

function normalizeUsername(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

export function PostOptionsSheet({
  visible,
  onClose,
  videoId,
  username,
}: Props) {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { requireAuth } = useRequireAuth();

  const [reportVisible, setReportVisible] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [relationshipLoading, setRelationshipLoading] = useState(false);
  const [unfollowLoading, setUnfollowLoading] = useState(false);
  const [targetProfileId, setTargetProfileId] = useState<string | null>(null);
  const [isOwnTarget, setIsOwnTarget] = useState(false);
  const [isFollowingTarget, setIsFollowingTarget] = useState(false);

  const report = useReport();

  useEffect(() => {
    let cancelled = false;

    async function loadSheetState() {
      if (!visible) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (cancelled) return;

      if (!session?.user) {
        setSaved(false);
        setTargetProfileId(null);
        setIsOwnTarget(false);
        setIsFollowingTarget(false);
        setRelationshipLoading(false);
        return;
      }

      const savedResult = await isPostSaved(videoId);

      if (!cancelled) {
        setSaved(savedResult);
      }

      const safeUsername = normalizeUsername(username);

      if (!safeUsername) {
        if (!cancelled) {
          setTargetProfileId(null);
          setIsOwnTarget(false);
          setIsFollowingTarget(false);
          setRelationshipLoading(false);
        }

        return;
      }

      if (!cancelled) {
        setRelationshipLoading(true);
      }

      const user = session.user;

      const { data: profileRow, error: profileError } = await supabase
        .from("profiles")
        .select("id, username")
        .ilike("username", safeUsername)
        .maybeSingle();

      if (cancelled) return;

      if (profileError || !profileRow) {
        setTargetProfileId(null);
        setIsOwnTarget(false);
        setIsFollowingTarget(false);
        setRelationshipLoading(false);
        return;
      }

      const targetProfile = profileRow as TargetProfileRow;
      const ownTarget = targetProfile.id === user.id;

      setTargetProfileId(targetProfile.id);
      setIsOwnTarget(ownTarget);

      if (ownTarget) {
        setIsFollowingTarget(false);
        setRelationshipLoading(false);
        return;
      }

      const { data: followRow, error: followError } = await supabase
        .from("follows")
        .select("id")
        .eq("follower_id", user.id)
        .eq("following_id", targetProfile.id)
        .maybeSingle();

      if (cancelled) return;

      if (followError) {
        setIsFollowingTarget(false);
        setRelationshipLoading(false);
        return;
      }

      setIsFollowingTarget(Boolean(followRow));
      setRelationshipLoading(false);
    }

    void loadSheetState();

    return () => {
      cancelled = true;
    };
  }, [username, videoId, visible]);

  const handleToggleSave = useCallback(async () => {
    if (saveLoading || favoriteLoading || unfollowLoading) return;

    const canContinue = await requireAuth("save");

    if (!canContinue) {
      return;
    }

    setSaveLoading(true);

    const result = await toggleSavedPost(videoId);

    setSaveLoading(false);

    if (!result.ok) {
      Alert.alert("Save error", result.message);
      return;
    }

    setSaved((prev) => !prev);
    onClose();
  }, [
    favoriteLoading,
    onClose,
    requireAuth,
    saveLoading,
    unfollowLoading,
    videoId,
  ]);

  const handleFavorite = useCallback(async () => {
    if (favoriteLoading || saveLoading || unfollowLoading) return;

    const canContinue = await requireAuth("favorite");

    if (!canContinue) {
      return;
    }

    if (saved) {
      onClose();
      return;
    }

    setFavoriteLoading(true);

    const result = await savePost(videoId);

    setFavoriteLoading(false);

    if (!result.ok) {
      Alert.alert("Favorite error", result.message);
      return;
    }

    setSaved(true);
    onClose();
  }, [
    favoriteLoading,
    onClose,
    requireAuth,
    saveLoading,
    saved,
    unfollowLoading,
    videoId,
  ]);

  const handleUnfollow = useCallback(async () => {
    if (
      unfollowLoading ||
      relationshipLoading ||
      saveLoading ||
      favoriteLoading ||
      !targetProfileId ||
      isOwnTarget ||
      !isFollowingTarget
    ) {
      return;
    }

    const canContinue = await requireAuth("follow");

    if (!canContinue) {
      return;
    }

    setUnfollowLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setUnfollowLoading(false);

      Alert.alert(
        "Unfollow error",
        userError?.message ?? "User not authenticated",
      );
      return;
    }

    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("following_id", targetProfileId);

    setUnfollowLoading(false);

    if (error) {
      Alert.alert("Unfollow error", error.message);
      return;
    }

    setIsFollowingTarget(false);
    onClose();
  }, [
    favoriteLoading,
    isFollowingTarget,
    isOwnTarget,
    onClose,
    relationshipLoading,
    requireAuth,
    saveLoading,
    targetProfileId,
    unfollowLoading,
  ]);

  const openReport = useCallback(async () => {
    const canContinue = await requireAuth("report");

    if (!canContinue) {
      return;
    }

    const targetType: ReportTargetType = "video";

    report.open(targetType, videoId);
    onClose();

    requestAnimationFrame(() => {
      setReportVisible(true);
    });
  }, [onClose, report, requireAuth, videoId]);

  const closeReport = useCallback(() => {
    setReportVisible(false);
  }, []);

  const submitReport = useCallback(
    async ({ reason, message }: { reason: ReportReason; message?: string }) => {
      const created = await report.submit({
        targetType: "video",
        targetId: videoId,
        reason,
        message,
      });

      if (created) {
        setReportVisible(false);
      }
    },
    [report, videoId],
  );

  const shouldShowUnfollow =
    !relationshipLoading && !isOwnTarget && isFollowingTarget;

  return (
    <View style={styles.overlay} pointerEvents={visible ? "auto" : "none"}>
      {visible && (
        <>
          <Pressable style={styles.backdrop} onPress={onClose} />

          <BlurView
            intensity={mode === "dark" ? 60 : 40}
            tint={mode === "dark" ? "dark" : "light"}
            style={[
              styles.menu,
              {
                backgroundColor: colors.background.card,
                borderColor: colors.border.subtle,
                bottom: insets.bottom + 90,
              },
            ]}
          >
            <Pressable
              style={styles.option}
              onPress={() => {
                void handleToggleSave();
              }}
              disabled={saveLoading || favoriteLoading || unfollowLoading}
            >
              {saveLoading ? (
                <ActivityIndicator color={colors.text.primary} />
              ) : (
                <Body>{saved ? "Unsave" : "Save"}</Body>
              )}
            </Pressable>

            {relationshipLoading ? (
              <View style={styles.option}>
                <ActivityIndicator color={colors.text.primary} />
              </View>
            ) : null}

            {shouldShowUnfollow ? (
              <Pressable
                style={styles.option}
                onPress={() => {
                  void handleUnfollow();
                }}
                disabled={unfollowLoading || saveLoading || favoriteLoading}
              >
                {unfollowLoading ? (
                  <ActivityIndicator color={colors.text.primary} />
                ) : (
                  <Body>Unfollow @{username}</Body>
                )}
              </Pressable>
            ) : null}

            <Pressable
              style={styles.option}
              onPress={() => {
                void handleFavorite();
              }}
              disabled={favoriteLoading || saveLoading || unfollowLoading}
            >
              {favoriteLoading ? (
                <ActivityIndicator color={colors.text.primary} />
              ) : (
                <Body>{saved ? "Added to Favorites" : "Favorite"}</Body>
              )}
            </Pressable>

            <View
              style={[
                styles.separator,
                { backgroundColor: colors.border.subtle },
              ]}
            />

            <Pressable
              style={styles.option}
              onPress={() => {
                void openReport();
              }}
            >
              <Body style={{ color: "#ff3b30" }}>Report</Body>
            </Pressable>
          </BlurView>
        </>
      )}

      <ReportSheet
        visible={reportVisible}
        onClose={closeReport}
        targetType="video"
        targetId={videoId}
        loading={report.loading}
        error={report.error}
        onSubmit={submitReport}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: "box-none",
  },

  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  menu: {
    position: "absolute",
    right: spacing.md,
    width: 220,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    overflow: "hidden",
  },

  option: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },

  separator: {
    height: 1,
    marginVertical: spacing.xs,
  },
});
