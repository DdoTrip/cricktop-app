import {
  View,
  FlatList,
  Dimensions,
  StyleSheet,
  Pressable,
} from "react-native";
import { useState, useCallback, useRef, useEffect } from "react";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";

import { useTheme } from "../../hooks/useTheme";
import { useFeed } from "../../hooks/useFeed";
import { usePosts } from "../../hooks/usePosts";
import type { FeedPost } from "../../hooks/usePosts";
import { usePlaybackVisibility } from "../../hooks/usePlaybackVisibility";

import { Body, Caption } from "../../components/typography/Typography";
import { FeedItem } from "../../components/feed/FeedItem";
import { FeedHeader } from "../../components/feed/FeedHeader";
import type { Tab } from "../../components/feed/FeedHeader";
import { FeedTopGradientOverlay } from "../../components/feed/FeedTopGradientOverlay";
import { FeedBottomGradientOverlay } from "../../components/feed/FeedBottomGradientOverlay";
import { FeedModerationState } from "../../components/feed/FeedModerationState";
import { FeedLoadingState } from "../../components/feed/FeedLoadingState";
import { CommentsBottomSheet } from "../../components/comments/CommentsBottomSheet";

import { telemetry } from "../../services/telemetry";
import { radius, spacing } from "../../theme/tokens";

const { height: FALLBACK_HEIGHT } = Dimensions.get("window");
const COMMENTS_CLOSE_ANIMATION_MS = 180;

function getEmptyStateCopy(tab: Tab) {
  if (tab === "following") {
    return {
      title: "No posts from people you follow yet.",
      message: "Follow creators to see their videos here.",
      action: "Explore feed",
    };
  }

  if (tab === "favorites") {
    return {
      title: "No saved videos yet.",
      message: "Save videos you like and they will appear here.",
      action: "Explore feed",
    };
  }

  return {
    title: "No videos available right now.",
    message: "Pull to refresh or try again later.",
    action: null,
  };
}

export default function FeedScreen() {
  const { colors } = useTheme();

  const [tab, setTab] = useState<Tab>("foryou");

  const isScreenFocused = useIsFocused();
  const { shouldPlay } = usePlaybackVisibility(isScreenFocused);

  const [showInitialLoading, setShowInitialLoading] = useState(true);
  const [showTabLoading, setShowTabLoading] = useState(false);
  const [showModerationOverlay, setShowModerationOverlay] = useState(false);
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);

  const [commentsTransitionLocked, setCommentsTransitionLocked] =
    useState(false);

  const [viewportHeight, setViewportHeight] = useState(FALLBACK_HEIGHT);

  const { posts, loading, error, refresh } = usePosts({ mode: tab });

  const didMountRef = useRef(false);
  const prevTabRef = useRef<Tab>(tab);
  const screenFocusedRef = useRef(false);

  const initialLoadStartedRef = useRef(false);
  const tabLoadStartedRef = useRef(false);
  const lastLoadReasonRef = useRef<"initial" | "tab_switch">("initial");

  const feedReadyEmittedRef = useRef(false);
  const emptyStateEmittedRef = useRef(false);
  const moderationEmittedRef = useRef(false);

  const commentsClosingRef = useRef(false);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    feedData,
    activeIndex,
    onViewableItemsChanged,
    viewabilityConfig,
    justModeratedVideoId,
  } = useFeed(posts);

  const emptyStateCopy = getEmptyStateCopy(tab);
  const showEmptyState =
    !showInitialLoading && !showTabLoading && !loading && feedData.length === 0;

  const showErrorState =
    !showInitialLoading &&
    !showTabLoading &&
    !loading &&
    Boolean(error) &&
    feedData.length === 0;

  const handleOpenComments = useCallback(
    (videoId: string) => {
      if (commentsClosingRef.current || commentsTransitionLocked) return;

      setCommentsTransitionLocked(true);

      setCommentsVideoId((prev) => {
        if (prev !== null) return prev;
        return videoId;
      });

      setTimeout(() => {
        setCommentsTransitionLocked(false);
      }, 250);
    },
    [commentsTransitionLocked],
  );

  const handleCloseComments = useCallback(() => {
    if (commentsClosingRef.current) return;

    commentsClosingRef.current = true;
    setCommentsTransitionLocked(true);

    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }

    closeTimeoutRef.current = setTimeout(() => {
      setCommentsVideoId(null);

      setTimeout(() => {
        commentsClosingRef.current = false;
        setCommentsTransitionLocked(false);
        closeTimeoutRef.current = null;
      }, 120);
    }, COMMENTS_CLOSE_ANIMATION_MS);
  }, []);

  const handleExploreFeed = useCallback(() => {
    setTab("foryou");
  }, []);

  const handleRetry = useCallback(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!screenFocusedRef.current) {
        telemetry.track("feed_screen_focused");
        screenFocusedRef.current = true;
      }

      return () => {
        telemetry.track("feed_screen_blurred");
        screenFocusedRef.current = false;
      };
    }, []),
  );

  const listRef = useRef<FlatList<FeedPost>>(null);
  const onViewableItemsChangedRef = useRef(onViewableItemsChanged);

  const renderItem = useCallback(
    ({ item, index }: { item: FeedPost; index: number }) => (
      <FeedItem
        itemHeight={viewportHeight}
        videoId={item.id}
        username={item.username}
        avatar_url={item.avatar_url ?? null}
        caption={item.caption}
        likeCount={item.like_count}
        video_url={item.video_url}
        muxStatus={item.mux_status}
        playbackSource={item.playback_source}
        shouldPlay={shouldPlay && index === activeIndex}
        onOpenComments={handleOpenComments}
      />
    ),
    [viewportHeight, activeIndex, shouldPlay, handleOpenComments],
  );

  useEffect(() => {
    telemetry.track("feed_load_started", { reason: "initial" });
    initialLoadStartedRef.current = true;
    lastLoadReasonRef.current = "initial";

    const timeout = setTimeout(() => {
      setShowInitialLoading(false);
    }, 600);

    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (initialLoadStartedRef.current && !showInitialLoading) {
      telemetry.track("feed_load_finished", { reason: "initial" });
      initialLoadStartedRef.current = false;
    }
  }, [showInitialLoading]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }

    telemetry.track("feed_tab_changed", {
      from: prevTabRef.current,
      to: tab,
    });

    prevTabRef.current = tab;

    telemetry.track("feed_load_started", { reason: "tab_switch" });
    tabLoadStartedRef.current = true;
    lastLoadReasonRef.current = "tab_switch";

    setShowTabLoading(true);

    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset: 0,
        animated: false,
      });
    });

    const timeout = setTimeout(() => {
      setShowTabLoading(false);
    }, 500);

    return () => clearTimeout(timeout);
  }, [tab]);

  useEffect(() => {
    if (tabLoadStartedRef.current && !showTabLoading) {
      telemetry.track("feed_load_finished", { reason: "tab_switch" });
      tabLoadStartedRef.current = false;
    }
  }, [showTabLoading]);

  useEffect(() => {
    if (showEmptyState && !emptyStateEmittedRef.current) {
      telemetry.track("feed_ux_state_shown", {
        variant: "empty",
      });
      emptyStateEmittedRef.current = true;
    }

    if (feedData.length > 0) {
      emptyStateEmittedRef.current = false;
    }
  }, [showEmptyState, feedData.length, tab]);

  useEffect(() => {
    if (!justModeratedVideoId) return;

    setShowModerationOverlay(true);

    if (!moderationEmittedRef.current) {
      telemetry.track("feed_ux_state_shown", { variant: "deleted" });
      moderationEmittedRef.current = true;
    }

    const nextIndex = Math.min(activeIndex, feedData.length - 1);
    if (nextIndex >= 0) {
      requestAnimationFrame(() => {
        listRef.current?.scrollToIndex({
          index: nextIndex,
          animated: true,
        });
      });
    }

    const timeout = setTimeout(() => {
      setShowModerationOverlay(false);
      moderationEmittedRef.current = false;
    }, 1500);

    return () => clearTimeout(timeout);
  }, [justModeratedVideoId, activeIndex, feedData.length]);

  useEffect(() => {
    const isReady =
      !showInitialLoading &&
      !showTabLoading &&
      !showModerationOverlay &&
      feedData.length > 0;

    if (isReady && !feedReadyEmittedRef.current) {
      telemetry.track("feed_loaded_ready", {
        reason: lastLoadReasonRef.current,
      });
      feedReadyEmittedRef.current = true;
    }

    if (!isReady) {
      feedReadyEmittedRef.current = false;
    }
  }, [
    showInitialLoading,
    showTabLoading,
    showModerationOverlay,
    feedData.length,
    tab,
  ]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
      }}
    >
      {feedData.length > 0 && (
        <View
          style={{ flex: 1 }}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (Math.abs(h - viewportHeight) >= 1) {
              setViewportHeight(h);
            }
          }}
        >
          <FlatList
            ref={listRef}
            data={feedData}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            pagingEnabled
            decelerationRate="fast"
            snapToInterval={viewportHeight}
            snapToAlignment="start"
            disableIntervalMomentum
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            bounces={false}
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={5}
            removeClippedSubviews
            updateCellsBatchingPeriod={50}
            getItemLayout={(_, index) => ({
              length: viewportHeight,
              offset: viewportHeight * index,
              index,
            })}
            onViewableItemsChanged={onViewableItemsChangedRef.current}
            viewabilityConfig={viewabilityConfig.current}
          />
        </View>
      )}

      {showEmptyState && (
        <View style={styles.stateWrapper}>
          <View
            style={[
              styles.stateCard,
              {
                backgroundColor: colors.background.card,
                borderColor: colors.border.subtle,
              },
            ]}
          >
            <Body style={[styles.stateTitle, { color: colors.text.primary }]}>
              {emptyStateCopy.title}
            </Body>

            <Caption
              style={[styles.stateMessage, { color: colors.text.secondary }]}
            >
              {emptyStateCopy.message}
            </Caption>

            {emptyStateCopy.action ? (
              <Pressable
                onPress={handleExploreFeed}
                style={[
                  styles.stateButton,
                  {
                    backgroundColor: colors.brand.accent,
                  },
                ]}
              >
                <Caption
                  style={[
                    styles.stateButtonText,
                    {
                      color: colors.text.inverse,
                    },
                  ]}
                >
                  {emptyStateCopy.action}
                </Caption>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}

      {showErrorState && (
        <View style={styles.stateWrapper}>
          <View
            style={[
              styles.stateCard,
              {
                backgroundColor: colors.background.card,
                borderColor: colors.border.subtle,
              },
            ]}
          >
            <Body style={[styles.stateTitle, { color: colors.text.primary }]}>
              Unable to load videos.
            </Body>

            <Caption
              style={[styles.stateMessage, { color: colors.text.secondary }]}
            >
              Please check your connection and try again.
            </Caption>

            <Pressable
              onPress={handleRetry}
              style={[
                styles.stateButton,
                {
                  backgroundColor: colors.brand.accent,
                },
              ]}
            >
              <Caption
                style={[
                  styles.stateButtonText,
                  {
                    color: colors.text.inverse,
                  },
                ]}
              >
                Retry
              </Caption>
            </Pressable>
          </View>
        </View>
      )}

      <FeedTopGradientOverlay />
      <FeedBottomGradientOverlay />

      <FeedHeader tab={tab} onChange={setTab} />

      {showInitialLoading && <FeedLoadingState reason="initial" />}

      {showTabLoading && <FeedLoadingState reason="tab_switch" />}

      {showModerationOverlay && <FeedModerationState variant="deleted" />}

      {commentsTransitionLocked && (
        <View pointerEvents="auto" style={styles.commentsInteractionBlocker} />
      )}

      {commentsVideoId && (
        <CommentsBottomSheet
          videoId={commentsVideoId}
          onClose={handleCloseComments}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  commentsInteractionBlocker: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 998,
  },
  stateWrapper: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    zIndex: 5,
  },
  stateCard: {
    width: "100%",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  stateMessage: {
    marginTop: spacing.xs,
    fontSize: 13,
    textAlign: "center",
  },
  stateButton: {
    minHeight: 42,
    justifyContent: "center",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  stateButtonText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
