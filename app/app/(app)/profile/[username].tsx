import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image as RNImage,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useProfile } from "../../../hooks/useProfile";
import { useFollow } from "../../../hooks/useFollow";
import { useReport } from "../../../hooks/useReport";
import { useBlockUser } from "../../../hooks/useBlockUser";
import { useRequireAuth } from "../../../hooks/useRequireAuth";
import { telemetry } from "../../../services/telemetry";
import { supabase } from "../../../lib/supabase";

import {
  Body,
  Caption,
  TitleXL,
} from "../../../components/typography/Typography";

import { PillTabBarOverlay } from "../../../components/navigation/PillTabBar";
import { ReportSheet } from "../../../components/report/ReportSheet";

import { componentSize, opacity, radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";
import ProfileGridIcon from "../../../assets/profile/profile-grid.svg";
import ProfilePillUserIcon from "../../../assets/profile/profile-pill-user.svg";
import ProfilePillMediaIcon from "../../../assets/profile/profile-pill-media.svg";
import ProfilePillFollowIcon from "../../../assets/profile/profile-pill-follow.svg";

const PROFILE_BACKGROUND = require("../../../assets/profile/profile-bg.png");
const DEFAULT_AVATAR = require("../../../assets/avatar/default.png");

const PROFILE_COLORS = {
  background: "#07080D",
  textPrimary: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.82)",
  chipBackground: "rgba(255,255,255,0.06)",
  chipBorder: "rgba(255,255,255,0.16)",
  chipBackgroundActive: "rgba(189,253,0,0.18)",
  chipBorderActive: "rgba(189,253,0,0.70)",
  tileBackground: "rgba(255,255,255,0.05)",
  tileBorder: "rgba(255,255,255,0.12)",
  tileHighlight: "rgba(255,255,255,0.12)",
  tileSoft: "rgba(255,255,255,0.03)",
  lime: "#BDFD00",
  black: "#000000",
};

const SCREEN_PADDING = spacing.md + spacing.xs;

type UnknownPostWithPreview = {
  thumbnailUrl?: string | null;
  thumbnail_url?: string | null;
};

function formatCount(value: number) {
  if (value >= 1000000) {
    const formatted = value / 1000000;
    return `${Number.isInteger(formatted) ? formatted : formatted.toFixed(1)}M`;
  }

  if (value >= 1000) {
    const formatted = value / 1000;
    return `${Number.isInteger(formatted) ? formatted : formatted.toFixed(1)}K`;
  }

  return String(value);
}

function getPostThumbnailUrl(post: unknown): string | null {
  const safePost = post as UnknownPostWithPreview;

  if (typeof safePost.thumbnailUrl === "string") {
    return safePost.thumbnailUrl;
  }

  if (typeof safePost.thumbnail_url === "string") {
    return safePost.thumbnail_url;
  }

  return null;
}

function canRenderImagePreview(imageUrl: string | null): imageUrl is string {
  if (!imageUrl) return false;

  const trimmedUrl = imageUrl.trim();

  if (!trimmedUrl) return false;

  return trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://");
}

function StatPill({ label, icon }: { label: string; icon: "user" | "media" }) {
  return (
    <View style={styles.statPill}>
      <View style={styles.statIconWrap}>
        {icon === "user" ? (
          <ProfilePillUserIcon width={16} height={16} />
        ) : (
          <ProfilePillMediaIcon width={16} height={16} />
        )}
      </View>

      <Body weight="medium" style={styles.statPillText}>
        {label}
      </Body>
    </View>
  );
}

function ActionCircle({
  onPress,
  active = false,
  loading = false,
}: {
  onPress?: () => void;
  active?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress ?? (() => {})}
      disabled={loading}
      style={[styles.actionCircle, active && styles.actionCircleActive]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={PROFILE_COLORS.textPrimary} />
      ) : (
        <ProfilePillFollowIcon width={16} height={16} />
      )}
    </Pressable>
  );
}

function TileShell({ size, children }: { size: number; children?: ReactNode }) {
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
        },
      ]}
    >
      <LinearGradient
        colors={[
          "rgba(255,255,255,0.10)",
          "rgba(255,255,255,0.03)",
          "rgba(255,255,255,0.00)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.tileBaseGradient}
      />

      <LinearGradient
        colors={[
          "rgba(255,255,255,0.22)",
          "rgba(255,255,255,0.05)",
          "rgba(255,255,255,0.00)",
        ]}
        start={{ x: 0.05, y: 0.05 }}
        end={{ x: 0.95, y: 0.95 }}
        style={styles.tileShine}
      />

      <View style={styles.tileOrbTop} />
      <View style={styles.tileOrbBottom} />

      {children}
    </View>
  );
}

function PostTile({
  caption,
  index,
  size,
  thumbnailUrl,
  onPress,
}: {
  caption: string | null;
  index: number;
  size: number;
  thumbnailUrl: string | null;
  onPress?: () => void;
}) {
  const previewUrl = canRenderImagePreview(thumbnailUrl) ? thumbnailUrl : null;

  if (previewUrl) {
    return (
      <Pressable
        onPress={onPress}
        style={[styles.videoTile, { width: size, height: size }]}
      >
        <RNImage
          source={{ uri: previewUrl }}
          style={styles.thumbnailImage}
          resizeMode="cover"
        />

        <LinearGradient
          colors={["rgba(0,0,0,0.00)", "rgba(0,0,0,0.20)", "rgba(0,0,0,0.42)"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.videoTileShade}
        />

        <View style={styles.videoPlayBadge}>
          <Body weight="medium" style={styles.videoPlayBadgeText}>
            ▶
          </Body>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress}>
      <TileShell size={size}>
        <View style={styles.postTileContent}>
          <Caption style={styles.postTileCaption}>Post {index + 1}</Caption>

          <Body weight="medium" numberOfLines={3} style={styles.postTileText}>
            {caption?.trim() ? caption : "Video post"}
          </Body>
        </View>
      </TileShell>
    </Pressable>
  );
}

function EmptyTile({ size, text }: { size: number; text: string }) {
  return (
    <TileShell size={size}>
      <View style={styles.tileCenteredContent}>
        <Body weight="medium" align="center" style={styles.tileCreateText}>
          {text}
        </Body>
      </View>
    </TileShell>
  );
}

function PrivateProfileState({
  isPendingRequest,
}: {
  isPendingRequest: boolean;
}) {
  return (
    <View style={styles.privateCard}>
      <View style={styles.privateIconCircle}>
        <Feather name="lock" size={30} color={PROFILE_COLORS.textPrimary} />
      </View>

      <Body weight="medium" align="center" style={styles.privateTitle}>
        Private Account
      </Body>

      <Body align="center" style={styles.privateText}>
        {isPendingRequest
          ? "Your follow request is pending. You will see this account’s content once it is accepted."
          : "This account is private. Follow this account to see their content."}
      </Body>
    </View>
  );
}

function ProfileBrandBackground() {
  return (
    <>
      <RNImage
        source={PROFILE_BACKGROUND}
        resizeMode="cover"
        style={styles.backgroundImage}
      />

      <LinearGradient
        colors={[
          "rgba(7,8,13,0)",
          "rgba(7,8,13,0.04)",
          "rgba(7,8,13,0.12)",
          PROFILE_COLORS.background,
        ]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.backgroundFade}
      />
    </>
  );
}

function SkeletonBlock({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.loadingBlock, style]}>
      <LinearGradient
        colors={[
          "rgba(255,255,255,0.16)",
          "rgba(255,255,255,0.08)",
          "rgba(255,255,255,0.04)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.loadingBlockGradient}
      />
    </View>
  );
}

function ProfileLoadingState({ width }: { width: number }) {
  const contentWidth = width - SCREEN_PADDING * 2;
  const avatarHeroSize = Math.min(220, contentWidth * 0.58);
  const tileSize = Math.floor((contentWidth - spacing.sm * 2) / 3);

  return (
    <View style={styles.screen}>
      <ProfileBrandBackground />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        pointerEvents="none"
      >
        <View style={styles.topBar}>
          <SkeletonBlock style={styles.loadingTopIcon} />
          <SkeletonBlock style={styles.loadingTopIcon} />
        </View>

        <View style={styles.headerBlock}>
          <SkeletonBlock
            style={[
              styles.loadingAvatar,
              {
                width: avatarHeroSize,
                height: avatarHeroSize,
                borderRadius: avatarHeroSize / 2,
              },
            ]}
          />

          <SkeletonBlock style={styles.loadingTitle} />
          <SkeletonBlock style={styles.loadingUsername} />

          <View style={styles.actionsRow}>
            <SkeletonBlock style={styles.loadingPill} />
            <SkeletonBlock style={styles.loadingPill} />
            <SkeletonBlock style={styles.loadingCircle} />
          </View>

          <SkeletonBlock style={styles.loadingBio} />
          <SkeletonBlock style={[styles.loadingBio, { width: "70%" }]} />
        </View>

        <View style={styles.gridRow}>
          <SkeletonBlock
            style={[styles.loadingTile, { width: tileSize, height: tileSize }]}
          />
          <SkeletonBlock
            style={[styles.loadingTile, { width: tileSize, height: tileSize }]}
          />
          <SkeletonBlock
            style={[styles.loadingTile, { width: tileSize, height: tileSize }]}
          />
        </View>

        <View style={styles.loadingBrandHint} />
      </ScrollView>
    </View>
  );
}

export default function ProfileUserScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { requireAuth } = useRequireAuth();

  const params = useLocalSearchParams<{ username?: string | string[] }>();
  const usernameParam = Array.isArray(params.username)
    ? (params.username[0] ?? "").trim()
    : (params.username ?? "").trim();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [localFollowersCount, setLocalFollowersCount] = useState(0);
  const [reportSheetVisible, setReportSheetVisible] = useState(false);

  const {
    user,
    stats,
    relationship,
    content,
    isLoading: isProfileLoading,
    error,
    refresh,
  } = useProfile(usernameParam);

  const {
    isFollowing,
    isPendingRequest,
    isLoading: isFollowLoading,
    toggleFollow,
  } = useFollow(user?.id ?? null, {
    targetIsPrivate: user?.isPrivate ?? false,
  });

  const {
    open: openReport,
    submit: submitReport,
    refresh: clearReportError,
    loading: isReportLoading,
    error: reportError,
  } = useReport();

  const {
    blockUser,
    loading: isBlockLoading,
    error: blockError,
  } = useBlockUser();

  useEffect(() => {
    if (!user || !relationship.isOwnProfile) return;

    router.replace("/(tabs)/profile");
  }, [relationship.isOwnProfile, router, user]);

  useEffect(() => {
    async function loadViewer() {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      setCurrentUserId(authUser?.id ?? null);
    }

    void loadViewer();
  }, []);

  useEffect(() => {
    if (!usernameParam) return;

    telemetry.track("profile_opened", {
      username: usernameParam,
    });
  }, [usernameParam]);

  useEffect(() => {
    if (!stats) return;

    setLocalFollowersCount(stats.followers);
  }, [stats]);

  const goBack = () => {
    router.back();
  };

  const goToPost = (postId: string) => {
    router.push(
      `/(app)/profile-posts/${postId}?username=${encodeURIComponent(usernameParam)}` as any,
    );
  };

  const openUserReport = useCallback(async () => {
    if (!user) return;

    const canContinue = await requireAuth("report");

    if (!canContinue) {
      return;
    }

    clearReportError();
    openReport("profile", user.id);
    setReportSheetVisible(true);
  }, [clearReportError, openReport, requireAuth, user]);

  const closeUserReport = useCallback(() => {
    setReportSheetVisible(false);
    clearReportError();
  }, [clearReportError]);

  const submitUserReport = useCallback(
    async (params: {
      reason: Parameters<typeof submitReport>[0]["reason"];
      message?: string;
    }) => {
      if (!user) return;

      const created = await submitReport({
        targetType: "profile",
        targetId: user.id,
        reason: params.reason,
        message: params.message,
      });

      if (!created) return;

      setReportSheetVisible(false);

      Alert.alert(
        "Report sent",
        "Thanks. Our moderation team will review this profile.",
      );
    },
    [submitReport, user],
  );

  const confirmBlockUser = useCallback(async () => {
    if (!user || isBlockLoading) return;

    const canContinue = await requireAuth("default");

    if (!canContinue) {
      return;
    }

    Alert.alert(
      "Block user",
      `Block @${user.username}? You will no longer want to interact with this profile.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Block",
          style: "destructive",
          onPress: async () => {
            const result = await blockUser(user.id);

            if (!result.ok) {
              Alert.alert(
                "Unable to block user",
                result.error ?? blockError ?? "Please try again.",
              );
              return;
            }

            Alert.alert("User blocked", `@${user.username} has been blocked.`, [
              {
                text: "OK",
                onPress: () => router.back(),
              },
            ]);
          },
        },
      ],
    );
  }, [blockError, blockUser, isBlockLoading, requireAuth, router, user]);

  const showProfileOptions = useCallback(async () => {
    if (!user || isBlockLoading) return;

    const canContinue = await requireAuth("report");

    if (!canContinue) {
      return;
    }

    Alert.alert(`@${user.username}`, "Choose an option", [
      {
        text: "Report user",
        style: "destructive",
        onPress: () => {
          void openUserReport();
        },
      },
      {
        text: isBlockLoading ? "Blocking..." : "Block user",
        style: "destructive",
        onPress: () => {
          void confirmBlockUser();
        },
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  }, [confirmBlockUser, isBlockLoading, openUserReport, requireAuth, user]);

  const handleToggleFollow = useCallback(async () => {
    if (isFollowLoading) return;

    const canContinue = await requireAuth("follow");

    if (!canContinue) {
      return;
    }

    const wasFollowing = isFollowing;
    const wasPendingRequest = isPendingRequest;
    const targetWasPrivate = user?.isPrivate ?? false;

    const ok = await toggleFollow();

    if (!ok) {
      return;
    }

    if (!targetWasPrivate) {
      setLocalFollowersCount((prev) =>
        Math.max(0, prev + (wasFollowing ? -1 : 1)),
      );
    }

    if (targetWasPrivate && wasFollowing) {
      setLocalFollowersCount((prev) => Math.max(0, prev - 1));
    }

    if (targetWasPrivate || wasPendingRequest) {
      refresh();
    }
  }, [
    isFollowLoading,
    isFollowing,
    isPendingRequest,
    refresh,
    requireAuth,
    toggleFollow,
    user?.isPrivate,
  ]);

  if (isProfileLoading) {
    return <ProfileLoadingState width={width} />;
  }

  if (relationship.isOwnProfile) {
    return <ProfileLoadingState width={width} />;
  }

  if (error || !user || !stats) {
    return (
      <View style={styles.centerState}>
        <Body weight="medium" align="center" style={styles.errorText}>
          Failed to load profile
        </Body>

        <Pressable onPress={refresh} style={styles.retryButton}>
          <Body weight="medium" style={styles.retryButtonText}>
            Retry
          </Body>
        </Pressable>
      </View>
    );
  }

  const isOwnProfile = currentUserId === user.id || relationship.isOwnProfile;
  const shouldShowPrivateState =
    user.isPrivate && !relationship.canViewPosts && !isOwnProfile;

  const followActionIsActive = isFollowing || isPendingRequest;

  const contentWidth = width - SCREEN_PADDING * 2;
  const avatarHeroSize = Math.min(220, contentWidth * 0.58);
  const avatarHeroRadius = avatarHeroSize / 2;
  const tileSize = Math.floor((contentWidth - spacing.sm * 2) / 3);

  const avatarSource =
    user.avatarUrl && user.avatarUrl.trim() !== ""
      ? { uri: user.avatarUrl }
      : DEFAULT_AVATAR;

  const profileBio =
    user.bio && user.bio.trim().length > 0 ? user.bio : "No bio yet";

  return (
    <View style={styles.screen}>
      <ProfileBrandBackground />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable onPress={goBack} style={styles.topIconButton}>
            <ProfileBackIcon width={28} height={28} color="#FFFFFF" />
          </Pressable>

          {!isOwnProfile ? (
            <Pressable
              onPress={() => {
                void showProfileOptions();
              }}
              disabled={isBlockLoading}
              style={styles.topIconButton}
            >
              <ProfileGridIcon width={22} height={22} />
            </Pressable>
          ) : (
            <View style={styles.topIconButton} />
          )}
        </View>

        <View style={styles.headerBlock}>
          <View style={styles.avatarWrap}>
            <View
              style={[
                styles.avatarFrame,
                {
                  width: avatarHeroSize,
                  height: avatarHeroSize,
                  borderRadius: avatarHeroRadius,
                },
              ]}
            >
              <RNImage
                source={avatarSource}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            </View>
          </View>

          <TitleXL style={styles.title}>{user.displayName}</TitleXL>
          <Body style={styles.usernameText}>@{user.username}</Body>

          <View style={styles.actionsRow}>
            <StatPill icon="user" label={formatCount(localFollowersCount)} />
            <StatPill icon="media" label={formatCount(stats.posts)} />

            {!isOwnProfile ? (
              <ActionCircle
                onPress={() => {
                  void handleToggleFollow();
                }}
                active={followActionIsActive}
                loading={isFollowLoading}
              />
            ) : null}
          </View>

          <Body style={styles.bioText}>{profileBio}</Body>
        </View>

        {shouldShowPrivateState ? (
          <PrivateProfileState isPendingRequest={isPendingRequest} />
        ) : content.length === 0 ? (
          <View style={styles.gridRow}>
            <EmptyTile size={tileSize} text="No posts yet" />
          </View>
        ) : (
          <View style={styles.gridRow}>
            {content.map((item, index) => (
              <PostTile
                key={item.id}
                index={index}
                caption={item.caption}
                thumbnailUrl={getPostThumbnailUrl(item)}
                size={tileSize}
                onPress={() => goToPost(item.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ReportSheet
        visible={reportSheetVisible}
        onClose={closeUserReport}
        targetType="profile"
        targetId={user.id}
        loading={isReportLoading}
        error={reportError}
        onSubmit={submitUserReport}
      />

      <PillTabBarOverlay activeRouteName="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PROFILE_COLORS.background,
  },
  centerState: {
    flex: 1,
    backgroundColor: PROFILE_COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  errorText: {
    color: PROFILE_COLORS.textPrimary,
    marginBottom: spacing.md,
  },
  retryButton: {
    minHeight: componentSize.buttonHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: PROFILE_COLORS.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  retryButtonText: {
    color: PROFILE_COLORS.black,
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  backgroundFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 220,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl + spacing.sm,
    paddingBottom: componentSize.navBarHeight + spacing.xl * 2,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  topIconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBlock: {
    marginBottom: spacing.md + spacing.sm,
  },
  avatarWrap: {
    alignSelf: "flex-start",
    marginBottom: spacing.md,
  },
  avatarFrame: {
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  title: {
    color: PROFILE_COLORS.textPrimary,
    width: "82%",
    fontSize: 34,
    lineHeight: 38,
    marginBottom: 4,
  },
  usernameText: {
    color: PROFILE_COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: spacing.xs,
  },
  statPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: PROFILE_COLORS.chipBorder,
    backgroundColor: PROFILE_COLORS.chipBackground,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
    flexDirection: "row",
  },
  statIconWrap: {
    marginRight: spacing.sm,
  },
  statPillText: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 18,
  },
  actionCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: PROFILE_COLORS.chipBorder,
    backgroundColor: PROFILE_COLORS.chipBackground,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  actionCircleActive: {
    borderColor: PROFILE_COLORS.chipBorderActive,
    backgroundColor: PROFILE_COLORS.chipBackgroundActive,
  },
  bioText: {
    color: PROFILE_COLORS.textPrimary,
    maxWidth: "94%",
    fontSize: 14,
    lineHeight: 19,
    opacity: 0.96,
  },
  gridRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    columnGap: spacing.sm,
    rowGap: spacing.sm,
  },
  tile: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: PROFILE_COLORS.tileBorder,
    backgroundColor: PROFILE_COLORS.tileBackground,
  },
  tileBaseGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  tileShine: {
    position: "absolute",
    top: 8,
    left: 10,
    width: "58%",
    height: "28%",
    borderRadius: radius.md,
    opacity: 0.65,
  },
  tileOrbTop: {
    position: "absolute",
    top: -20,
    left: -12,
    width: "68%",
    height: "68%",
    borderRadius: 999,
    backgroundColor: PROFILE_COLORS.tileHighlight,
    opacity: 0.18,
  },
  tileOrbBottom: {
    position: "absolute",
    right: -20,
    bottom: -20,
    width: "76%",
    height: "76%",
    borderRadius: 999,
    backgroundColor: PROFILE_COLORS.tileSoft,
    opacity: 0.28,
  },
  tileCenteredContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
  },
  tileCreateText: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  postTileContent: {
    flex: 1,
    justifyContent: "flex-end",
    padding: spacing.sm,
  },
  postTileCaption: {
    color: PROFILE_COLORS.textSecondary,
    marginBottom: spacing.xs,
    opacity: opacity.muted,
  },
  postTileText: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 18,
  },
  videoTile: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: PROFILE_COLORS.tileBorder,
    backgroundColor: PROFILE_COLORS.black,
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },
  videoTileShade: {
    ...StyleSheet.absoluteFillObject,
  },
  videoPlayBadge: {
    position: "absolute",
    left: spacing.sm,
    bottom: spacing.sm,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  videoPlayBadgeText: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 11,
    lineHeight: 14,
    marginLeft: 1,
  },
  privateCard: {
    minHeight: 150,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    overflow: "hidden",
  },
  privateIconCircle: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: PROFILE_COLORS.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  privateTitle: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: spacing.xs,
  },
  privateText: {
    color: PROFILE_COLORS.textPrimary,
    maxWidth: "92%",
    fontSize: 13,
    lineHeight: 18,
    opacity: 0.96,
  },

  loadingBlock: {
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  loadingBlockGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingTopIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
  },
  loadingAvatar: {
    alignSelf: "flex-start",
    marginBottom: spacing.md,
  },
  loadingTitle: {
    width: "72%",
    height: 38,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  loadingUsername: {
    width: "32%",
    height: 18,
    borderRadius: radius.sm,
    marginBottom: spacing.sm,
  },
  loadingPill: {
    width: 76,
    height: 40,
    borderRadius: radius.pill,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  loadingCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  loadingBio: {
    width: "90%",
    height: 16,
    borderRadius: radius.sm,
    marginBottom: spacing.xs,
  },
  loadingTile: {
    borderRadius: radius.lg,
  },
  loadingBrandHint: {
    width: 72,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: PROFILE_COLORS.lime,
    opacity: 0.8,
    marginTop: spacing.lg,
  },
});
