import { forwardRef, useCallback, useImperativeHandle, useState } from "react";
import { View, Pressable, Share } from "react-native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";

import { spacing, iconSize } from "../../theme/tokens";

import { Caption } from "../typography/Typography";

import { useCommentCount } from "../../hooks/useCommentCount";
import { useLikes } from "../../hooks/useLikes";
import { useRequireAuth } from "../../hooks/useRequireAuth";

import HeartIcon from "../../assets/iconsFeed/heart.svg";
import CommentIcon from "../../assets/iconsFeed/comments.svg";
import ShareIcon from "../../assets/iconsFeed/share.svg";
import MoreIcon from "../../assets/iconsFeed/more.svg";

import { PostOptionsSheet } from "../post/PostOptionsSheet";

export type FeedActionsHandle = {
  toggleLike: () => Promise<boolean>;
};

type FeedActionsProps = {
  username: string;
  videoId: string;
  likeCount: number;
  onOpenComments?: (videoId: string) => void;
  onLikeChanged?: () => void | Promise<void>;
};

type FeedActionsOverlayProps = FeedActionsProps & {
  bottomOffset: number;
};

const FEED_ICON_COLOR = "#FFFFFF";
const FEED_COUNT_COLOR = "rgba(255,255,255,0.88)";
const FEED_LIKE_ACTIVE_COLOR = "#ff2d55";

export const FeedActionsOverlay = forwardRef<
  FeedActionsHandle,
  FeedActionsOverlayProps
>(function FeedActionsOverlay(
  { username, videoId, likeCount, bottomOffset, onOpenComments, onLikeChanged },
  ref,
) {
  const [optionsVisible, setOptionsVisible] = useState(false);

  const { requireAuth } = useRequireAuth();
  const { liked, count, toggleLike, isLoading } = useLikes(videoId, likeCount);
  const commentCount = useCommentCount(videoId);

  const openOptions = useCallback(() => {
    setOptionsVisible(true);
  }, []);

  const closeOptions = useCallback(() => {
    setOptionsVisible(false);
  }, []);

  const handleToggleLike = useCallback(async () => {
    const canContinue = await requireAuth("like");

    if (!canContinue) {
      return false;
    }

    const changed = await toggleLike();

    if (!changed) {
      return false;
    }

    await onLikeChanged?.();
    return true;
  }, [onLikeChanged, requireAuth, toggleLike]);

  useImperativeHandle(
    ref,
    () => ({
      toggleLike: handleToggleLike,
    }),
    [handleToggleLike],
  );

  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        message: `Check this CrickTop post by @${username}.`,
      });
    } catch (error) {
      console.error("[feed-actions] share error:", error);
    }
  }, [username]);

  return (
    <>
      <View
        style={{
          position: "absolute",
          right: spacing.sm,
          bottom: bottomOffset,
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => {
            void handleToggleLike();
          }}
          disabled={isLoading}
          style={{ alignItems: "center", marginBottom: spacing.lg }}
        >
          <HeartIcon
            width={iconSize.lg}
            height={iconSize.lg}
            color={liked ? FEED_LIKE_ACTIVE_COLOR : FEED_ICON_COLOR}
          />

          <Caption style={{ color: FEED_COUNT_COLOR }}>{count}</Caption>
        </Pressable>

        <Pressable
          onPress={() => onOpenComments?.(videoId)}
          style={{ alignItems: "center", marginBottom: spacing.lg }}
        >
          <CommentIcon
            width={iconSize.lg}
            height={iconSize.lg}
            color={FEED_ICON_COLOR}
          />

          <Caption style={{ color: FEED_COUNT_COLOR }}>{commentCount}</Caption>
        </Pressable>

        <Pressable
          onPress={() => {
            void handleShare();
          }}
          style={{ alignItems: "center", marginBottom: spacing.lg }}
        >
          <ShareIcon
            width={iconSize.lg}
            height={iconSize.lg}
            color={FEED_ICON_COLOR}
          />
        </Pressable>

        <Pressable onPress={openOptions} style={{ alignItems: "center" }}>
          <MoreIcon
            width={iconSize.lg}
            height={iconSize.lg}
            color={FEED_ICON_COLOR}
          />
        </Pressable>
      </View>

      <PostOptionsSheet
        visible={optionsVisible}
        onClose={closeOptions}
        videoId={videoId}
        username={username}
      />
    </>
  );
});

export const FeedActions = forwardRef<FeedActionsHandle, FeedActionsProps>(
  function FeedActions(
    { username, videoId, likeCount, onOpenComments, onLikeChanged },
    ref,
  ) {
    const tabBarHeight = useBottomTabBarHeight();
    const bottomOffset = tabBarHeight + spacing.lg;

    return (
      <FeedActionsOverlay
        ref={ref}
        username={username}
        videoId={videoId}
        likeCount={likeCount}
        bottomOffset={bottomOffset}
        onOpenComments={onOpenComments}
        onLikeChanged={onLikeChanged}
      />
    );
  },
);
