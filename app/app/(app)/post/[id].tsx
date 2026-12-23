import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";

import { CommentsBottomSheet } from "../../../components/comments/CommentsBottomSheet";
import { FeedActionsOverlay } from "../../../components/feed/FeedActions";
import { LikeUsersBottomSheet } from "../../../components/likes/LikeUsersBottomSheet";
import { VideoPlayer } from "../../../components/video/VideoPlayer";
import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { componentSize, radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";
import { useLikeSummary } from "../../../hooks/useLikeSummary";
import { getMuxPlaybackUrl } from "../../../services/mux";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type PlaybackSource = "mux_url" | "mux_id" | "fallback" | "none";

type SafePlayback = {
  url: string | null;
  source: PlaybackSource;
};

type PostRow = {
  id: string;
  user_id: string;
  caption: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  mux_playback_id: string | null;
  mux_playback_url: string | null;
  mux_status: string | null;
  created_at: string | null;
};

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  is_private: boolean | null;
};

type PostDetailData = {
  post: PostRow;
  owner: ProfileRow;
  canView: boolean;
  isOwnPost: boolean;
};

const DEFAULT_AVATAR = require("../../../assets/avatar/default.png");

const POST_COLORS = {
  background: "#050506",
  card: "rgba(255,255,255,0.08)",
  textPrimary: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.76)",
  textMuted: "rgba(255,255,255,0.54)",
  border: "rgba(255,255,255,0.14)",
  lime: "#BDFD00",
  black: "#000000",
};

const PROCESSING_MUX_STATUSES = new Set([
  "uploading",
  "preparing",
  "processing",
]);

function canRenderRemoteVideo(videoUrl: string | null): videoUrl is string {
  if (!videoUrl) return false;

  const trimmedUrl = videoUrl.trim();

  if (!trimmedUrl) return false;

  return trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://");
}

function getSafePlayback(post: PostRow | null | undefined): SafePlayback {
  if (!post) {
    return {
      url: null,
      source: "none",
    };
  }

  const muxPlaybackUrl = post.mux_playback_url?.trim();

  if (canRenderRemoteVideo(muxPlaybackUrl ?? null)) {
    return {
      url: muxPlaybackUrl ?? null,
      source: "mux_url",
    };
  }

  const generatedMuxPlaybackUrl = getMuxPlaybackUrl(post.mux_playback_id);

  if (canRenderRemoteVideo(generatedMuxPlaybackUrl)) {
    return {
      url: generatedMuxPlaybackUrl,
      source: "mux_id",
    };
  }

  const fallbackVideoUrl = post.video_url?.trim();

  if (canRenderRemoteVideo(fallbackVideoUrl ?? null)) {
    return {
      url: fallbackVideoUrl ?? null,
      source: "fallback",
    };
  }

  return {
    url: null,
    source: "none",
  };
}

function isMuxProcessing(muxStatus: string | null | undefined): boolean {
  if (!muxStatus) return false;

  return PROCESSING_MUX_STATUSES.has(muxStatus.trim().toLowerCase());
}

function getDisplayName(profile: ProfileRow) {
  return (
    profile.full_name?.trim() || profile.username?.trim() || "CrickTop user"
  );
}

function getUsername(profile: ProfileRow) {
  return profile.username?.trim() || "user";
}

export default function PostDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const postId = Array.isArray(params.id)
    ? (params.id[0] ?? "").trim()
    : (params.id ?? "").trim();

  const [isScreenFocused, setIsScreenFocused] = useState(false);
  const [data, setData] = useState<PostDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [likeCount, setLikeCount] = useState(0);
  const [activeCommentsPostId, setActiveCommentsPostId] = useState<
    string | null
  >(null);
  const [activeLikesPostId, setActiveLikesPostId] = useState<string | null>(
    null,
  );

  const playback = useMemo(() => getSafePlayback(data?.post), [data?.post]);
  const videoUrl = playback.url;
  const isCommentsOpen = activeCommentsPostId !== null;
  const shouldShowMuxProcessingHint =
    isMuxProcessing(data?.post.mux_status) && playback.source === "fallback";

  const { summaryText, refresh: refreshLikeSummary } = useLikeSummary(
    postId,
    likeCount,
  );

  const canPlayVideo =
    Boolean(data?.canView) && canRenderRemoteVideo(videoUrl) && isScreenFocused;

  const avatarSource = useMemo(() => {
    const avatarUrl = data?.owner.avatar_url?.trim();

    if (avatarUrl) {
      return { uri: avatarUrl };
    }

    return DEFAULT_AVATAR;
  }, [data?.owner.avatar_url]);

  const refreshLikeCount = useCallback(async () => {
    if (!postId) return;

    const { count, error } = await supabase
      .from("likes")
      .select("*", { count: "exact", head: true })
      .eq("video_id", postId);

    if (error) {
      console.error("[post-detail] like count error:", error.message);
      return;
    }

    setLikeCount(count ?? 0);
  }, [postId]);

  const loadPost = useCallback(async () => {
    if (!postId) {
      setData(null);
      setErrorMessage("Post not found");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      setData(null);
      setErrorMessage(userError.message);
      setIsLoading(false);
      return;
    }

    const { data: postRow, error: postError } = await supabase
      .from("posts")
      .select(
        `
        id,
        user_id,
        caption,
        video_url,
        thumbnail_url,
        mux_playback_id,
        mux_playback_url,
        mux_status,
        created_at
        `,
      )
      .eq("id", postId)
      .maybeSingle();

    if (postError || !postRow) {
      setData(null);
      setErrorMessage(postError?.message ?? "Post not found");
      setIsLoading(false);
      return;
    }

    const typedPost = postRow as PostRow;

    const { data: ownerRow, error: ownerError } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url, is_private")
      .eq("id", typedPost.user_id)
      .maybeSingle();

    if (ownerError || !ownerRow) {
      setData(null);
      setErrorMessage(ownerError?.message ?? "Profile not found");
      setIsLoading(false);
      return;
    }

    const typedOwner = ownerRow as ProfileRow;
    const isOwnPost = user?.id === typedOwner.id;
    const isPrivate = Boolean(typedOwner.is_private);

    let isFollowingOwner = false;

    if (user && !isOwnPost && isPrivate) {
      const { data: followRow, error: followError } = await supabase
        .from("follows")
        .select("id")
        .eq("follower_id", user.id)
        .eq("following_id", typedOwner.id)
        .maybeSingle();

      if (followError) {
        setData(null);
        setErrorMessage(followError.message);
        setIsLoading(false);
        return;
      }

      isFollowingOwner = Boolean(followRow);
    }

    const canView = isOwnPost || !isPrivate || isFollowingOwner;

    setData({
      post: typedPost,
      owner: typedOwner,
      canView,
      isOwnPost,
    });

    if (canView) {
      await refreshLikeCount();
    }

    setIsLoading(false);
  }, [postId, refreshLikeCount]);

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      void refreshLikeCount();

      return () => {
        setIsScreenFocused(false);
      };
    }, [refreshLikeCount]),
  );

  const goBack = () => {
    router.back();
  };

  const goToOwnerProfile = () => {
    if (!data) return;

    if (data.isOwnPost) {
      router.push("/(tabs)/profile" as any);
      return;
    }

    router.push(
      `/(app)/profile/${encodeURIComponent(getUsername(data.owner))}` as any,
    );
  };

  const openComments = (targetPostId: string) => {
    setActiveCommentsPostId(targetPostId);
  };

  const closeComments = () => {
    setActiveCommentsPostId(null);
  };

  const openLikesSheet = () => {
    if (!data?.post.id) return;

    setActiveLikesPostId(data.post.id);
  };

  const closeLikesSheet = () => {
    setActiveLikesPostId(null);
  };

  const handleLikeChanged = useCallback(async () => {
    await refreshLikeCount();
    await refreshLikeSummary();
  }, [refreshLikeCount, refreshLikeSummary]);

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="small" color={POST_COLORS.lime} />

        <Body align="center" style={styles.centerText}>
          Loading post...
        </Body>
      </View>
    );
  }

  if (errorMessage || !data) {
    return (
      <View style={styles.centerState}>
        <Body weight="medium" align="center" style={styles.errorTitle}>
          Could not load this post
        </Body>

        <Body align="center" style={styles.centerText}>
          {errorMessage ?? "Please try again."}
        </Body>

        <Pressable onPress={goBack} style={styles.primaryButton}>
          <Body weight="medium" style={styles.primaryButtonText}>
            Go back
          </Body>
        </Pressable>
      </View>
    );
  }

  if (!data.canView) {
    return (
      <View style={styles.centerState}>
        <Pressable onPress={goBack} style={styles.backButtonFloating}>
          <ProfileBackIcon width={28} height={28} color="#FFFFFF" />
        </Pressable>

        <View style={styles.privateCard}>
          <Body weight="medium" align="center" style={styles.errorTitle}>
            Private Account
          </Body>

          <Body align="center" style={styles.centerText}>
            Follow this account and wait for approval to see this post.
          </Body>
        </View>
      </View>
    );
  }

  const ownerName = getDisplayName(data.owner);
  const username = getUsername(data.owner);
  const caption = data.post.caption?.trim();

  return (
    <View style={styles.screen}>
      <View style={styles.videoLayer}>
        {canRenderRemoteVideo(videoUrl) ? (
          <VideoPlayer
            source={{ uri: videoUrl }}
            shouldPlay={canPlayVideo}
            muted={false}
            shouldLoop
          />
        ) : (
          <View style={styles.videoUnavailable}>
            <Body weight="medium" align="center" style={styles.errorTitle}>
              Video unavailable
            </Body>

            <Body align="center" style={styles.centerText}>
              This video is not available right now.
            </Body>
          </View>
        )}
      </View>

      <LinearGradient
        colors={[
          "rgba(0,0,0,0.82)",
          "rgba(0,0,0,0.38)",
          "rgba(0,0,0,0.08)",
          "rgba(0,0,0,0.00)",
        ]}
        locations={[0, 0.34, 0.76, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.topGradient}
        pointerEvents="none"
      />

      <LinearGradient
        colors={[
          "rgba(0,0,0,0.00)",
          "rgba(0,0,0,0.30)",
          "rgba(0,0,0,0.66)",
          "rgba(0,0,0,0.90)",
        ]}
        locations={[0, 0.34, 0.72, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {shouldShowMuxProcessingHint ? (
        <View pointerEvents="none" style={styles.processingBadge}>
          <Caption style={styles.processingBadgeText}>
            Optimizing video quality...
          </Caption>
        </View>
      ) : null}

      <View style={styles.topBar}>
        <Pressable onPress={goBack} style={styles.topIconButton}>
          <ProfileBackIcon width={28} height={28} color="#FFFFFF" />
        </Pressable>

        <Title style={styles.topTitle}>Post</Title>

        <View style={styles.topIconSpacer} />
      </View>

      <View
        pointerEvents={isCommentsOpen ? "none" : "box-none"}
        style={[
          styles.foregroundLayer,
          {
            opacity: isCommentsOpen ? 0 : 1,
          },
        ]}
      >
        <FeedActionsOverlay
          username={username}
          videoId={data.post.id}
          likeCount={likeCount}
          bottomOffset={spacing.xl + 88}
          onOpenComments={openComments}
          onLikeChanged={handleLikeChanged}
        />

        <View style={styles.bottomContent}>
          <Pressable onPress={goToOwnerProfile} style={styles.ownerRow}>
            <Image source={avatarSource} style={styles.avatar} />

            <View style={styles.ownerTextBlock}>
              <Body weight="medium" numberOfLines={1} style={styles.ownerName}>
                {ownerName}
              </Body>

              <Body numberOfLines={1} style={styles.ownerUsername}>
                @{username}
              </Body>
            </View>
          </Pressable>

          {caption ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.captionScroll}
            >
              <Body style={styles.captionText}>{caption}</Body>
            </ScrollView>
          ) : (
            <Body style={styles.captionMuted}>No caption</Body>
          )}

          <Pressable onPress={openLikesSheet} style={styles.likeSummaryButton}>
            <Caption numberOfLines={1} style={styles.likeSummaryText}>
              {summaryText}
            </Caption>
          </Pressable>
        </View>
      </View>

      <CommentsBottomSheet
        videoId={activeCommentsPostId}
        onClose={closeComments}
        sheetHeight="54%"
        minHeight={360}
        maxHeight={510}
        backdropColor="rgba(0,0,0,0.14)"
      />

      <LikeUsersBottomSheet
        visible={activeLikesPostId !== null}
        videoId={activeLikesPostId}
        onClose={closeLikesSheet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: POST_COLORS.background,
  },
  videoLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: POST_COLORS.background,
    overflow: "hidden",
  },
  videoUnavailable: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  topGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 220,
  },
  bottomGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 340,
  },
  processingBadge: {
    position: "absolute",
    top: spacing.xl + spacing.md,
    alignSelf: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.42)",
  },
  processingBadgeText: {
    color: POST_COLORS.textPrimary,
    opacity: 0.9,
  },
  topBar: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    top: spacing.xl,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topIconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.38)",
    alignItems: "center",
    justifyContent: "center",
  },
  topIconSpacer: {
    width: 38,
    height: 38,
  },
  topTitle: {
    color: POST_COLORS.textPrimary,
    fontSize: 18,
    lineHeight: 24,
  },
  foregroundLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  bottomContent: {
    position: "absolute",
    left: spacing.md,
    right: 88,
    bottom: spacing.xl + spacing.sm,
  },
  ownerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    marginRight: spacing.sm,
    backgroundColor: POST_COLORS.card,
  },
  ownerTextBlock: {
    flex: 1,
  },
  ownerName: {
    color: POST_COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 19,
  },
  ownerUsername: {
    color: POST_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  captionScroll: {
    maxHeight: 110,
  },
  captionText: {
    color: POST_COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  captionMuted: {
    color: POST_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  likeSummaryButton: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    marginTop: spacing.xs,
  },
  likeSummaryText: {
    color: "rgba(255,255,255,0.72)",
    opacity: 0.9,
  },
  centerState: {
    flex: 1,
    backgroundColor: POST_COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  centerText: {
    color: POST_COLORS.textSecondary,
    marginTop: spacing.sm,
    fontSize: 13,
    lineHeight: 19,
  },
  errorTitle: {
    color: POST_COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 22,
  },
  primaryButton: {
    minHeight: componentSize.buttonHeight,
    borderRadius: radius.pill,
    backgroundColor: POST_COLORS.lime,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  primaryButtonText: {
    color: POST_COLORS.black,
    fontSize: 14,
    lineHeight: 18,
  },
  privateCard: {
    width: "100%",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: POST_COLORS.border,
    backgroundColor: POST_COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  backButtonFloating: {
    position: "absolute",
    top: spacing.xl,
    left: spacing.md,
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
});
