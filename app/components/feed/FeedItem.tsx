import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { View, Image, StyleSheet, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import { FeedActionsOverlay, type FeedActionsHandle } from "./FeedActions";
import { VideoPlayer } from "../video/VideoPlayer";
import { LikeUsersBottomSheet } from "../likes/LikeUsersBottomSheet";

import { componentSize, spacing } from "../../theme/tokens";

import { Body, Caption } from "../typography/Typography";
import { TextPrimitive } from "../ui/TextPrimitive";
import { useLikeSummary } from "../../hooks/useLikeSummary";
import { supabase } from "../../lib/supabase";
import type { MuxStatus, PlaybackSource } from "../../hooks/usePosts";

type FeedItemProps = {
  itemHeight: number;
  videoId: string;
  video_url: string;
  muxStatus: MuxStatus;
  playbackSource: PlaybackSource;
  username: string;
  avatar_url: string | null;
  caption: string | null;
  likeCount: number;
  shouldPlay: boolean;
  bottomOffset?: number;
  showProcessingHint?: boolean;
  onOpenComments?: (videoId: string) => void;
};

type ViewerProfileRow = {
  username: string | null;
};

const DEFAULT_AVATAR = require("../../assets/avatar/default.png");

const PROCESSING_MUX_STATUSES = new Set([
  "uploading",
  "preparing",
  "processing",
]);

const DOUBLE_TAP_DELAY_MS = 280;
const DEFAULT_BOTTOM_OFFSET = componentSize.navBarHeight + spacing.lg;

function normalizeUsername(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function FeedItemComponent({
  itemHeight,
  videoId,
  video_url,
  muxStatus,
  playbackSource,
  username,
  avatar_url,
  caption,
  likeCount,
  shouldPlay,
  bottomOffset = DEFAULT_BOTTOM_OFFSET,
  showProcessingHint = false,
  onOpenComments,
}: FeedItemProps) {
  const router = useRouter();

  const feedActionsRef = useRef<FeedActionsHandle | null>(null);
  const lastTapRef = useRef<number | null>(null);
  const tapResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [likesSheetVisible, setLikesSheetVisible] = useState(false);

  const { summaryText, refresh: refreshLikeSummary } = useLikeSummary(
    videoId,
    likeCount,
  );

  const avatarSource =
    avatar_url && avatar_url.trim() !== ""
      ? { uri: avatar_url }
      : DEFAULT_AVATAR;

  const isMuxProcessing = useMemo(() => {
    if (!muxStatus) return false;

    return PROCESSING_MUX_STATUSES.has(muxStatus.trim().toLowerCase());
  }, [muxStatus]);

  const shouldShowMuxProcessingHint =
    showProcessingHint && isMuxProcessing && playbackSource === "fallback";

  const handleLikeChanged = useCallback(async () => {
    await refreshLikeSummary();
  }, [refreshLikeSummary]);

  const handleVideoSurfacePress = useCallback(() => {
    const now = Date.now();
    const previousTap = lastTapRef.current;

    if (previousTap && now - previousTap <= DOUBLE_TAP_DELAY_MS) {
      if (tapResetTimeoutRef.current) {
        clearTimeout(tapResetTimeoutRef.current);
        tapResetTimeoutRef.current = null;
      }

      lastTapRef.current = null;

      void feedActionsRef.current?.toggleLike();
      return;
    }

    lastTapRef.current = now;

    if (tapResetTimeoutRef.current) {
      clearTimeout(tapResetTimeoutRef.current);
    }

    tapResetTimeoutRef.current = setTimeout(() => {
      lastTapRef.current = null;
      tapResetTimeoutRef.current = null;
    }, DOUBLE_TAP_DELAY_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (tapResetTimeoutRef.current) {
        clearTimeout(tapResetTimeoutRef.current);
      }
    };
  }, []);

  const openLikesSheet = useCallback(() => {
    setLikesSheetVisible(true);
  }, []);

  const closeLikesSheet = useCallback(() => {
    setLikesSheetVisible(false);
  }, []);

  const goToProfile = useCallback(async () => {
    const safeUsername = username.trim();

    if (!safeUsername) return;

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      router.push(`/(app)/profile/${encodeURIComponent(safeUsername)}` as any);
      return;
    }

    const { data: viewerProfile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle<ViewerProfileRow>();

    if (profileError) {
      router.push(`/(app)/profile/${encodeURIComponent(safeUsername)}` as any);
      return;
    }

    const viewerUsername = normalizeUsername(viewerProfile?.username);
    const targetUsername = normalizeUsername(safeUsername);

    if (viewerUsername && viewerUsername === targetUsername) {
      router.push("/(tabs)/profile" as any);
      return;
    }

    router.push(`/(app)/profile/${encodeURIComponent(safeUsername)}` as any);
  }, [router, username]);

  return (
    <View style={[styles.container, { height: itemHeight }]}>
      <VideoPlayer
        source={{ uri: video_url }}
        shouldPlay={shouldPlay}
        muted={false}
      />

      <Pressable
        onPress={handleVideoSurfacePress}
        style={styles.doubleTapSurface}
      />

      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(0,0,0,0)",
          "rgba(0,0,0,0.15)",
          "rgba(0,0,0,0.35)",
          "rgba(0,0,0,0.65)",
        ]}
        locations={[0, 0.45, 0.75, 1]}
        style={[styles.bottomGradient, { height: itemHeight * 0.35 }]}
      />

      {shouldShowMuxProcessingHint ? (
        <View pointerEvents="none" style={styles.processingBadge}>
          <Caption style={styles.processingBadgeText}>
            Optimizing video quality...
          </Caption>
        </View>
      ) : null}

      <View
        style={[
          styles.contentContainer,
          {
            bottom: bottomOffset + spacing.md,
            left: spacing.md,
            right: spacing.md + 72,
          },
        ]}
      >
        <View style={styles.userRow}>
          <Pressable
            onPress={() => {
              void goToProfile();
            }}
            style={styles.userInfo}
          >
            <View style={styles.avatarContainer}>
              <Image source={avatarSource} style={styles.avatar} />
            </View>

            <Body weight="medium" style={styles.usernameText}>
              @{username}
            </Body>
          </Pressable>
        </View>

        {caption ? (
          <TextPrimitive numberOfLines={2} style={styles.captionText}>
            {caption}
          </TextPrimitive>
        ) : null}

        <Pressable onPress={openLikesSheet} style={styles.likeSummaryButton}>
          <Caption numberOfLines={1} style={styles.likeSummaryText}>
            {summaryText}
          </Caption>
        </Pressable>
      </View>

      <FeedActionsOverlay
        ref={feedActionsRef}
        username={username}
        videoId={videoId}
        likeCount={likeCount}
        bottomOffset={bottomOffset}
        onOpenComments={onOpenComments}
        onLikeChanged={handleLikeChanged}
      />

      <LikeUsersBottomSheet
        visible={likesSheetVisible}
        videoId={videoId}
        onClose={closeLikesSheet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },

  doubleTapSurface: {
    ...StyleSheet.absoluteFillObject,
  },

  bottomGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },

  processingBadge: {
    position: "absolute",
    top: spacing.xl + spacing.md,
    alignSelf: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.42)",
  },

  processingBadgeText: {
    color: "#FFFFFF",
    opacity: 0.9,
  },

  contentContainer: {
    position: "absolute",
  },

  userRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.xs,
  },

  userInfo: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatarContainer: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    marginRight: spacing.sm,
    overflow: "hidden",
  },

  avatar: {
    width: "100%",
    height: "100%",
  },

  usernameText: {
    color: "#FFFFFF",
  },

  captionText: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    color: "#FFFFFF",
  },

  likeSummaryButton: {
    alignSelf: "flex-start",
    maxWidth: "100%",
  },

  likeSummaryText: {
    color: "rgba(255,255,255,0.72)",
    opacity: 0.9,
  },
});

export const FeedItem = memo(FeedItemComponent);
