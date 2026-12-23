import { type ReactNode, useCallback, useMemo, useState } from "react";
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
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";

import {
  deleteMyPost,
  getMyProfileData,
  type MyProfileData,
} from "../../services/profile";
import { supabase } from "../../lib/supabase";
import { Body, Caption, TitleXL } from "../../components/typography/Typography";
import { Button } from "../../components/Button";
import { componentSize, opacity, radius, spacing } from "../../theme/tokens";

import ProfileBackIcon from "../../assets/profile/profile-back.svg";
import ProfileGridIcon from "../../assets/profile/profile-grid.svg";
import ProfileEditButtonIcon from "../../assets/profile/profile-edit.svg";
import ProfilePillUserIcon from "../../assets/profile/profile-pill-user.svg";
import ProfilePillMediaIcon from "../../assets/profile/profile-pill-media.svg";
import ProfilePillPlusIcon from "../../assets/profile/profile-pill-plus.svg";
import ProfilePillFollowIcon from "../../assets/profile/profile-pill-follow.svg";
import ProfilePillBookmarkIcon from "../../assets/profile/profile-pill-bookmark.svg";

const PROFILE_BACKGROUND = require("../../assets/profile/profile-bg.png");
const DEFAULT_AVATAR = require("../../assets/avatar/default.png");
const CRICKTOP_LOGO = require("../../assets/logo/ct-logo-white.png");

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

type ContentMode = "posts" | "saved";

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

function canRenderImagePreview(imageUrl: string | null): imageUrl is string {
  if (!imageUrl) return false;

  const trimmedUrl = imageUrl.trim();

  if (!trimmedUrl) return false;

  return trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://");
}

function StatPill({
  label,
  icon,
  onPress,
  disabled = false,
  active = false,
}: {
  label: string;
  icon: "user" | "media";
  onPress?: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : (onPress ?? (() => {}))}
      disabled={disabled}
      style={[styles.statPill, active && styles.statPillActive]}
    >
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
    </Pressable>
  );
}

function ActionCircle({
  icon,
  onPress,
  active = false,
}: {
  icon: "plus" | "follow" | "bookmark";
  onPress?: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress ?? (() => {})}
      style={[styles.actionCircle, active && styles.actionCircleActive]}
    >
      {icon === "plus" ? <ProfilePillPlusIcon width={16} height={16} /> : null}
      {icon === "follow" ? (
        <ProfilePillFollowIcon width={16} height={16} />
      ) : null}
      {icon === "bookmark" ? (
        <ProfilePillBookmarkIcon width={16} height={16} />
      ) : null}
    </Pressable>
  );
}

function TileShell({ size, children }: { size: number; children?: ReactNode }) {
  return (
    <View style={[styles.tile, { width: size, height: size }]}>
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

function CreatePostTile({
  size,
  onPress,
}: {
  size: number;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress ?? (() => {})}>
      <TileShell size={size}>
        <View style={styles.tileCenteredContent}>
          <View style={styles.createPlusWrap}>
            <ProfilePillPlusIcon width={24} height={24} />
          </View>

          <Body weight="medium" align="center" style={styles.tileCreateText}>
            Create new{"\n"}post!
          </Body>
        </View>
      </TileShell>
    </Pressable>
  );
}

function PostTile({
  caption,
  index,
  size,
  thumbnailUrl,
  onPress,
  onLongPress,
  deleting = false,
}: {
  caption: string | null;
  index: number;
  size: number;
  thumbnailUrl: string | null;
  onPress?: () => void;
  onLongPress?: () => void;
  deleting?: boolean;
}) {
  const previewUrl = canRenderImagePreview(thumbnailUrl) ? thumbnailUrl : null;

  if (previewUrl) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={deleting}
        delayLongPress={450}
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

        {deleting ? (
          <View style={styles.deletingOverlay}>
            <ActivityIndicator color={PROFILE_COLORS.lime} />
          </View>
        ) : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={deleting}
      delayLongPress={450}
    >
      <TileShell size={size}>
        <View style={styles.postTileContent}>
          <Caption style={styles.postTileCaption}>Post {index + 1}</Caption>

          <Body weight="medium" numberOfLines={3} style={styles.postTileText}>
            {caption?.trim() ? caption : "Video post"}
          </Body>
        </View>

        {deleting ? (
          <View style={styles.deletingOverlay}>
            <ActivityIndicator color={PROFILE_COLORS.lime} />
          </View>
        ) : null}
      </TileShell>
    </Pressable>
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
            <SkeletonBlock style={styles.loadingCircle} />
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

function GuestProfileState({
  onLogin,
  onCreateAccount,
  onExplore,
}: {
  onLogin: () => void;
  onCreateAccount: () => void;
  onExplore: () => void;
}) {
  return (
    <View style={styles.screen}>
      <ProfileBrandBackground />

      <ScrollView
        contentContainerStyle={styles.guestContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.guestLogoCard}>
          <RNImage source={CRICKTOP_LOGO} style={styles.guestLogo} />

          <TitleXL align="center" style={styles.guestTitle}>
            Join CrickTop
          </TitleXL>

          <Body align="center" style={styles.guestText}>
            Create your profile to upload cricket videos, follow creators, save
            posts, and build your cricket identity.
          </Body>

          <View style={styles.guestActions}>
            <Button label="Log in" variant="primary" onPress={onLogin} />

            <Button
              label="Create account"
              variant="secondary"
              onPress={onCreateAccount}
            />

            <Pressable onPress={onExplore} style={styles.guestTertiaryButton}>
              <Caption align="center" style={styles.guestTertiaryText}>
                Continue exploring
              </Caption>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();

  const [data, setData] = useState<MyProfileData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [contentMode, setContentMode] = useState<ContentMode>("posts");
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  const { width } = useWindowDimensions();

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setData(null);
      setIsGuest(true);
      setError(null);
      setLoading(false);
      return;
    }

    setIsGuest(false);

    const result = await getMyProfileData();

    if (!result) {
      setData(null);
      setError("Failed to load profile");
      setLoading(false);
      return;
    }

    setData(result);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setContentMode("posts");
      void loadProfile();
    }, [loadProfile]),
  );

  const goBack = () => {
    router.back();
  };

  const goToSettings = () => {
    router.push("/(app)/profile/settings");
  };

  const goToCreatePost = () => {
    router.push("/(app)/profile/create-post");
  };

  const goToFollowers = () => {
    router.push("/(app)/profile/followers");
  };

  const goToFollowing = () => {
    router.push("/(app)/profile/following");
  };

  const goToPost = (postId: string) => {
    router.push(`/(app)/profile-posts/${postId}?source=me` as any);
  };

  const goToLogin = () => {
    router.push("/auth/login" as never);
  };

  const goToCreateAccount = () => {
    router.push("/auth/sign-in" as never);
  };

  const goExplore = () => {
    router.replace("/(tabs)" as never);
  };

  const showPosts = () => {
    setContentMode("posts");
  };

  const showSavedPosts = () => {
    setContentMode("saved");
  };

  const deletePost = useCallback(
    async (postId: string) => {
      if (deletingPostId) return;

      setDeletingPostId(postId);

      const result = await deleteMyPost(postId);

      if (!result.ok) {
        setDeletingPostId(null);

        Alert.alert(
          "Could not delete post",
          result.message || "Please try again.",
        );
        return;
      }

      await loadProfile();
      setDeletingPostId(null);
    },
    [deletingPostId, loadProfile],
  );

  const confirmDeletePost = useCallback(
    (postId: string) => {
      if (contentMode !== "posts") return;
      if (deletingPostId) return;

      Alert.alert(
        "Delete post?",
        "This post will be removed from your profile.",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              void deletePost(postId);
            },
          },
        ],
      );
    },
    [contentMode, deletePost, deletingPostId],
  );

  const visiblePosts = useMemo(() => {
    const currentPosts = data?.posts ?? [];
    const currentSavedPosts = data?.saved_posts ?? [];

    return contentMode === "saved" ? currentSavedPosts : currentPosts;
  }, [contentMode, data]);

  if (loading) {
    return <ProfileLoadingState width={width} />;
  }

  if (isGuest) {
    return (
      <GuestProfileState
        onLogin={goToLogin}
        onCreateAccount={goToCreateAccount}
        onExplore={goExplore}
      />
    );
  }

  if (error || !data) {
    return (
      <View style={styles.centerState}>
        <Body weight="medium" align="center" style={styles.errorText}>
          Failed to load profile
        </Body>

        <Pressable
          onPress={() => void loadProfile()}
          style={styles.retryButton}
        >
          <Body weight="medium" style={styles.retryButtonText}>
            Retry
          </Body>
        </Pressable>
      </View>
    );
  }

  const { profile, stats, posts } = data;

  const contentWidth = width - SCREEN_PADDING * 2;
  const avatarHeroSize = Math.min(220, contentWidth * 0.58);
  const avatarHeroRadius = avatarHeroSize / 2;
  const tileSize = Math.floor((contentWidth - spacing.sm * 2) / 3);

  const profileTitle =
    profile.full_name && profile.full_name.trim().length > 0
      ? profile.full_name
      : profile.username;

  const profileUsername =
    profile.username && profile.username.trim().length > 0
      ? `@${profile.username.trim()}`
      : "@user";

  const profileBio =
    profile.bio && profile.bio.trim().length > 0 ? profile.bio : "No bio yet";

  const avatarSource =
    profile.avatar_url && profile.avatar_url.trim() !== ""
      ? { uri: profile.avatar_url }
      : DEFAULT_AVATAR;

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

          <Pressable onPress={goToSettings} style={styles.topIconButton}>
            <ProfileGridIcon width={22} height={22} />
          </Pressable>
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

            <Pressable
              onPress={() => router.push("/(app)/profile/edit")}
              style={styles.editButtonWrap}
            >
              <ProfileEditButtonIcon width={40} height={40} />
            </Pressable>
          </View>

          <TitleXL style={styles.title}>{profileTitle}</TitleXL>
          <Body style={styles.usernameText}>{profileUsername}</Body>

          <View style={styles.actionsRow}>
            <StatPill
              icon="user"
              label={formatCount(stats.followers)}
              onPress={goToFollowers}
            />
            <StatPill
              icon="media"
              label={formatCount(stats.posts)}
              onPress={showPosts}
              active={contentMode === "posts"}
            />
            <ActionCircle icon="plus" onPress={goToCreatePost} />
            <ActionCircle icon="follow" onPress={goToFollowing} />
            <ActionCircle
              icon="bookmark"
              onPress={showSavedPosts}
              active={contentMode === "saved"}
            />
          </View>

          <Body style={styles.bioText}>{profileBio}</Body>
        </View>

        {contentMode === "posts" && posts.length === 0 ? (
          <View style={styles.gridRow}>
            <CreatePostTile size={tileSize} onPress={goToCreatePost} />
          </View>
        ) : visiblePosts.length === 0 ? (
          <View style={styles.gridRow}>
            <TileShell size={tileSize}>
              <View style={styles.tileCenteredContent}>
                <Body
                  weight="medium"
                  align="center"
                  style={styles.tileCreateText}
                >
                  No saved{"\n"}posts yet
                </Body>
              </View>
            </TileShell>
          </View>
        ) : (
          <View style={styles.gridRow}>
            {visiblePosts.map((post, index) => (
              <PostTile
                key={`${contentMode}-${post.id}`}
                index={index}
                caption={post.caption}
                thumbnailUrl={post.thumbnail_url}
                size={tileSize}
                deleting={deletingPostId === post.id}
                onPress={() => goToPost(post.id)}
                onLongPress={
                  contentMode === "posts"
                    ? () => confirmDeletePost(post.id)
                    : undefined
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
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
    paddingBottom: componentSize.navBarHeight + spacing.xl,
  },
  guestContent: {
    flexGrow: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl * 2,
    paddingBottom: componentSize.navBarHeight + spacing.xl * 2,
    justifyContent: "center",
  },
  guestLogoCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
    overflow: "hidden",
  },
  guestLogo: {
    width: 112,
    height: 112,
    resizeMode: "contain",
    marginBottom: spacing.md,
  },
  guestTitle: {
    color: PROFILE_COLORS.textPrimary,
    fontSize: 36,
    lineHeight: 42,
    marginBottom: spacing.sm,
  },
  guestText: {
    color: PROFILE_COLORS.textSecondary,
    maxWidth: 300,
    marginBottom: spacing.lg,
  },
  guestActions: {
    width: "100%",
    rowGap: spacing.sm,
  },
  guestTertiaryButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  guestTertiaryText: {
    color: PROFILE_COLORS.textSecondary,
    fontWeight: "600",
    textDecorationLine: "underline",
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
  editButtonWrap: {
    position: "absolute",
    right: -4,
    bottom: 10,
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
  statPillActive: {
    borderColor: PROFILE_COLORS.chipBorderActive,
    backgroundColor: PROFILE_COLORS.chipBackgroundActive,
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
  createPlusWrap: {
    marginBottom: spacing.xs,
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
  deletingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.48)",
    alignItems: "center",
    justifyContent: "center",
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
