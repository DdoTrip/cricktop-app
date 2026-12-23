import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type ViewToken,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { CommentsBottomSheet } from "../../../components/comments/CommentsBottomSheet";
import { FeedItem } from "../../../components/feed/FeedItem";
import { Body, Title } from "../../../components/typography/Typography";
import { usePlaybackVisibility } from "../../../hooks/usePlaybackVisibility";
import type { FeedPost } from "../../../hooks/usePosts";
import {
  getMyProfileData,
  getProfileByUsername,
  type MyProfilePost,
} from "../../../services/profile";
import { componentSize, radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

const { height: FALLBACK_HEIGHT } = Dimensions.get("window");

type ProfilePostsSource = "me" | "username";

type ProfilePostsViewerData = {
  source: ProfilePostsSource;
  username: string;
  avatarUrl: string | null;
  posts: FeedPost[];
};

const VIEWER_COLORS = {
  background: "#050506",
  textPrimary: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.72)",
  lime: "#BDFD00",
  black: "#000000",
};

function getParamValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return (value[0] ?? "").trim();
  }

  return (value ?? "").trim();
}

function mapProfilePostToFeedPost({
  post,
  username,
  avatarUrl,
}: {
  post: MyProfilePost;
  username: string;
  avatarUrl: string | null;
}): FeedPost {
  return {
    id: post.id,
    user_id: "",
    username,
    avatar_url: avatarUrl,
    caption: post.caption,
    video_url: post.video_url,
    like_count: post.like_count,
    mux_status: post.mux_status,
    playback_source: post.playback_source,
  };
}

function getInitialIndex(posts: FeedPost[], postId: string): number {
  const foundIndex = posts.findIndex((post) => post.id === postId);

  if (foundIndex < 0) {
    return 0;
  }

  return foundIndex;
}

export default function ProfilePostsViewerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string | string[];
    source?: string | string[];
    username?: string | string[];
  }>();

  const postId = getParamValue(params.id);
  const sourceParam = getParamValue(params.source);
  const usernameParam = getParamValue(params.username);

  const isScreenFocused = useIsFocused();
  const { shouldPlay } = usePlaybackVisibility(isScreenFocused);

  const listRef = useRef<FlatList<FeedPost>>(null);
  const initialScrollDoneRef = useRef(false);

  const [viewerData, setViewerData] = useState<ProfilePostsViewerData | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewportHeight, setViewportHeight] = useState(FALLBACK_HEIGHT);
  const [activeIndex, setActiveIndex] = useState(0);
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);

  const initialIndex = useMemo(() => {
    return getInitialIndex(viewerData?.posts ?? [], postId);
  }, [postId, viewerData?.posts]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80,
  });

  const loadViewerData = useCallback(async () => {
    if (!postId) {
      setViewerData(null);
      setErrorMessage("Post not found");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    initialScrollDoneRef.current = false;

    if (sourceParam === "me" || !usernameParam) {
      const result = await getMyProfileData();

      if (!result) {
        setViewerData(null);
        setErrorMessage("Could not load profile posts");
        setIsLoading(false);
        return;
      }

      const username = result.profile.username;
      const avatarUrl = result.profile.avatar_url ?? null;

      setViewerData({
        source: "me",
        username,
        avatarUrl,
        posts: result.posts.map((post) =>
          mapProfilePostToFeedPost({
            post,
            username,
            avatarUrl,
          }),
        ),
      });

      setIsLoading(false);
      return;
    }

    const result = await getProfileByUsername(usernameParam);

    if (!result) {
      setViewerData(null);
      setErrorMessage("Could not load profile posts");
      setIsLoading(false);
      return;
    }

    if (!result.relationship.can_view_posts) {
      setViewerData(null);
      setErrorMessage("This account is private");
      setIsLoading(false);
      return;
    }

    const username = result.profile.username;
    const avatarUrl = result.profile.avatar_url ?? null;

    setViewerData({
      source: "username",
      username,
      avatarUrl,
      posts: result.posts.map((post) =>
        mapProfilePostToFeedPost({
          post,
          username,
          avatarUrl,
        }),
      ),
    });

    setIsLoading(false);
  }, [postId, sourceParam, usernameParam]);

  useEffect(() => {
    void loadViewerData();
  }, [loadViewerData]);

  useEffect(() => {
    if (!viewerData?.posts.length) return;

    setActiveIndex(initialIndex);
  }, [initialIndex, viewerData?.posts.length]);

  useEffect(() => {
    if (!viewerData?.posts.length) return;
    if (initialScrollDoneRef.current) return;
    if (viewportHeight <= 0) return;

    initialScrollDoneRef.current = true;

    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({
        index: initialIndex,
        animated: false,
      });
    });
  }, [initialIndex, viewportHeight, viewerData?.posts.length]);

  const goBack = () => {
    router.back();
  };

  const openComments = useCallback((videoId: string) => {
    setCommentsVideoId(videoId);
  }, []);

  const closeComments = useCallback(() => {
    setCommentsVideoId(null);
  }, []);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (!viewableItems.length) return;

      const nextIndex = viewableItems[0]?.index;

      if (typeof nextIndex !== "number") return;

      setActiveIndex(nextIndex);
    },
  );

  const renderItem = useCallback(
    ({ item, index }: { item: FeedPost; index: number }) => {
      return (
        <FeedItem
          itemHeight={viewportHeight}
          videoId={item.id}
          username={item.username}
          avatar_url={item.avatar_url}
          caption={item.caption}
          likeCount={item.like_count}
          video_url={item.video_url}
          muxStatus={item.mux_status}
          playbackSource={item.playback_source}
          shouldPlay={shouldPlay && index === activeIndex}
          showProcessingHint={false}
          onOpenComments={openComments}
        />
      );
    },
    [activeIndex, openComments, shouldPlay, viewportHeight],
  );

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="small" color={VIEWER_COLORS.lime} />

        <Body align="center" style={styles.centerText}>
          Loading videos...
        </Body>
      </View>
    );
  }

  if (errorMessage || !viewerData) {
    return (
      <View style={styles.centerState}>
        <Body weight="medium" align="center" style={styles.errorTitle}>
          Could not load videos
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

  if (viewerData.posts.length === 0) {
    return (
      <View style={styles.centerState}>
        <Body weight="medium" align="center" style={styles.errorTitle}>
          No videos yet
        </Body>

        <Body align="center" style={styles.centerText}>
          This profile does not have posts to show.
        </Body>

        <Pressable onPress={goBack} style={styles.primaryButton}>
          <Body weight="medium" style={styles.primaryButtonText}>
            Go back
          </Body>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={styles.screen}
      onLayout={(event) => {
        const nextHeight = event.nativeEvent.layout.height;

        if (Math.abs(nextHeight - viewportHeight) >= 1) {
          setViewportHeight(nextHeight);
          initialScrollDoneRef.current = false;
        }
      }}
    >
      <FlatList
        ref={listRef}
        data={viewerData.posts}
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
        initialScrollIndex={initialIndex}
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
        onViewableItemsChanged={onViewableItemsChanged.current}
        viewabilityConfig={viewabilityConfig.current}
        onScrollToIndexFailed={(info) => {
          requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: false,
            });
          });
        }}
      />

      <View pointerEvents="box-none" style={styles.topBar}>
        <Pressable onPress={goBack} style={styles.topIconButton}>
          <ProfileBackIcon width={28} height={28} color="#FFFFFF" />
        </Pressable>

        <Title numberOfLines={1} style={styles.topTitle}>
          @{viewerData.username}
        </Title>

        <View style={styles.topIconSpacer} />
      </View>

      <CommentsBottomSheet
        videoId={commentsVideoId}
        onClose={closeComments}
        sheetHeight="54%"
        minHeight={360}
        maxHeight={510}
        backdropColor="rgba(0,0,0,0.14)"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: VIEWER_COLORS.background,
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
    maxWidth: "72%",
    color: VIEWER_COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 22,
  },
  centerState: {
    flex: 1,
    backgroundColor: VIEWER_COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  centerText: {
    color: VIEWER_COLORS.textSecondary,
    marginTop: spacing.sm,
    fontSize: 13,
    lineHeight: 19,
  },
  errorTitle: {
    color: VIEWER_COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 22,
  },
  primaryButton: {
    minHeight: componentSize.buttonHeight,
    borderRadius: radius.pill,
    backgroundColor: VIEWER_COLORS.lime,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  primaryButtonText: {
    color: VIEWER_COLORS.black,
    fontSize: 14,
    lineHeight: 18,
  },
});
