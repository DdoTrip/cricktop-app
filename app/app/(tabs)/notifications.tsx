import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Caption, Title } from "../../components/typography/Typography";
import { Button } from "../../components/Button";
import { useTheme } from "../../hooks/useTheme";
import { componentSize, radius, spacing } from "../../theme/tokens";
import { supabase } from "../../lib/supabase";
import {
  getMyActivityReadStates,
  isActivityNewerThanLastSeen,
  listMyPostCommentsActivity,
  listMyPostLikesActivity,
  markActivityTabAsRead,
  type ActivityItem,
  type ActivityReadStates,
} from "../../services/activity";

type ActivityTab = "likes" | "comments" | "tags" | "follow_requests";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

type RequesterProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type FollowRequestRow = {
  id: string;
  requester_id: string;
  status: string;
  created_at: string;
  requester: RequesterProfileRow | RequesterProfileRow[] | null;
};

type FollowRequestItem = {
  id: string;
  requesterId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
};

type ActivityUi = {
  background: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  danger: string;
};

const DEFAULT_AVATAR = require("../../assets/avatar/default.png");
const CRICKTOP_LOGO_WHITE = require("../../assets/logo/ct-logo-white.png");
const CRICKTOP_LOGO_BLACK = require("../../assets/logo/ct-logo-black.png");

const FALLBACK_BRAND_ACCENT = "#BDFD00";
const ON_BRAND_ACCENT = "#000000";

const EMPTY_READ_STATES: ActivityReadStates = {
  likes: null,
  comments: null,
  tags: null,
  follow_requests: null,
};

const ACTIVITY_TABS: {
  key: ActivityTab;
  label: string;
  emptyTitle: string;
  emptyText: string;
}[] = [
  {
    key: "likes",
    label: "Likes",
    emptyTitle: "No likes yet",
    emptyText: "Likes on your posts and content will appear here.",
  },
  {
    key: "comments",
    label: "Comments",
    emptyTitle: "No comments yet",
    emptyText: "Comments on your posts will appear here.",
  },
  {
    key: "tags",
    label: "Tags",
    emptyTitle: "No tags yet",
    emptyText: "Mentions and tags related to your profile will appear here.",
  },
  {
    key: "follow_requests",
    label: "Follow Requests",
    emptyTitle: "No follow requests",
    emptyText:
      "When someone asks to follow your private account, the request will appear here.",
  },
];

function formatRelativeTime(dateValue: string) {
  const createdTime = new Date(dateValue).getTime();

  if (Number.isNaN(createdTime)) {
    return "";
  }

  const diffMs = Date.now() - createdTime;
  const diffMinutes = Math.max(1, Math.floor(diffMs / 60000));

  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours}h`;
  }

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays < 7) {
    return `${diffDays}d`;
  }

  const diffWeeks = Math.floor(diffDays / 7);

  return `${diffWeeks}w`;
}

function getRequesterProfile(
  requester: RequesterProfileRow | RequesterProfileRow[] | null,
) {
  if (Array.isArray(requester)) {
    return requester[0] ?? null;
  }

  return requester;
}

function getActivityEmptyMeta(activeTab: ActivityTab) {
  return (
    ACTIVITY_TABS.find((item) => item.key === activeTab) ?? ACTIVITY_TABS[0]
  );
}

function getUnreadBadgeCount(
  tab: ActivityTab,
  likes: ActivityItem[],
  comments: ActivityItem[],
  followRequests: FollowRequestItem[],
  readStates: ActivityReadStates,
) {
  if (tab === "likes") {
    return likes.filter((item) =>
      isActivityNewerThanLastSeen(item.created_at, readStates.likes),
    ).length;
  }

  if (tab === "comments") {
    return comments.filter((item) =>
      isActivityNewerThanLastSeen(item.created_at, readStates.comments),
    ).length;
  }

  if (tab === "follow_requests") {
    return followRequests.filter((item) =>
      isActivityNewerThanLastSeen(item.createdAt, readStates.follow_requests),
    ).length;
  }

  return 0;
}

function hasReadableActivityInTab(
  tab: ActivityTab,
  likes: ActivityItem[],
  comments: ActivityItem[],
  followRequests: FollowRequestItem[],
) {
  if (tab === "likes") {
    return likes.length > 0;
  }

  if (tab === "comments") {
    return comments.length > 0;
  }

  if (tab === "follow_requests") {
    return followRequests.length > 0;
  }

  return false;
}

function GuestNotificationsState({
  ui,
  logoSource,
  onLogin,
  onCreateAccount,
  onExplore,
}: {
  ui: ActivityUi;
  logoSource: number;
  onLogin: () => void;
  onCreateAccount: () => void;
  onExplore: () => void;
}) {
  return (
    <View style={styles.guestWrap}>
      <View
        style={[
          styles.guestCard,
          {
            backgroundColor: ui.surface,
            borderColor: ui.borderStrong,
          },
        ]}
      >
        <Image source={logoSource} style={styles.guestLogo} />

        <Title
          align="center"
          style={[styles.guestTitle, { color: ui.textPrimary }]}
        >
          Stay updated on CrickTop
        </Title>

        <Body
          align="center"
          style={[styles.guestText, { color: ui.textSecondary }]}
        >
          Log in to see likes, comments, follow requests, and updates from your
          cricket community.
        </Body>

        <View style={styles.guestActions}>
          <Button label="Log in" variant="primary" onPress={onLogin} />

          <Button
            label="Create account"
            variant="secondary"
            onPress={onCreateAccount}
          />

          <Pressable onPress={onExplore} style={styles.guestTertiaryButton}>
            <Caption
              align="center"
              style={[
                styles.guestTertiaryText,
                {
                  color: ui.textSecondary,
                },
              ]}
            >
              Continue exploring
            </Caption>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const realtimeRefreshTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);

  const [activeTab, setActiveTab] = useState<ActivityTab>("likes");
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [likesActivity, setLikesActivity] = useState<ActivityItem[]>([]);
  const [commentsActivity, setCommentsActivity] = useState<ActivityItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [readStates, setReadStates] =
    useState<ActivityReadStates>(EMPTY_READ_STATES);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mutatingRequestId, setMutatingRequestId] = useState<string | null>(
    null,
  );

  const isDark = mode === "dark";

  const brandAccent = useMemo(() => {
    return (
      (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT
    );
  }, [colors.brand]);

  const ui: ActivityUi = {
    background: colors.background.main,
    surface: colors.background.card,
    surfaceSoft: isDark ? "rgba(255,255,255,0.06)" : "#EEF0F3",
    border: isDark ? "rgba(255,255,255,0.10)" : colors.border.subtle,
    borderStrong: isDark ? "rgba(255,255,255,0.18)" : colors.border.strong,
    textPrimary: colors.text.primary,
    textSecondary: colors.text.secondary,
    textMuted: colors.text.disabled,
    accent: brandAccent,
    accentText: ON_BRAND_ACCENT,
    danger: colors.status.danger,
  };

  const inactivePillColor = isDark
    ? "rgba(255,255,255,0.08)"
    : colors.background.card;

  const logoSource = isDark ? CRICKTOP_LOGO_WHITE : CRICKTOP_LOGO_BLACK;

  const loadFollowRequests = useCallback(async () => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setViewerId(null);
      setFollowRequests([]);
      return;
    }

    setViewerId(user.id);

    const { data, error } = await supabase
      .from("follow_requests")
      .select(
        `
        id,
        requester_id,
        status,
        created_at,
        requester:profiles!follow_requests_requester_id_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
        `,
      )
      .eq("target_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[activity] follow requests error:", error.message);
      Alert.alert("Activity error", error.message);
      return;
    }

    const rows = (data ?? []) as unknown as FollowRequestRow[];

    setFollowRequests(
      rows.map((row) => {
        const requester = getRequesterProfile(row.requester);

        const username = requester?.username?.trim() || "user";
        const displayName =
          requester?.full_name?.trim() || requester?.username || "User";

        return {
          id: row.id,
          requesterId: row.requester_id,
          username,
          displayName,
          avatarUrl: requester?.avatar_url ?? null,
          createdAt: row.created_at,
        };
      }),
    );
  }, []);

  const loadActivity = useCallback(
    async ({ showLoading = true }: { showLoading?: boolean } = {}) => {
      if (showLoading) {
        setIsLoading(true);
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setIsGuest(true);
        setViewerId(null);
        setLikesActivity([]);
        setCommentsActivity([]);
        setFollowRequests([]);
        setReadStates(EMPTY_READ_STATES);

        if (showLoading) {
          setIsLoading(false);
        }

        return;
      }

      setIsGuest(false);

      const [nextLikes, nextComments, nextReadStates] = await Promise.all([
        listMyPostLikesActivity(),
        listMyPostCommentsActivity(),
        getMyActivityReadStates(),
        loadFollowRequests(),
      ]);

      setLikesActivity(nextLikes);
      setCommentsActivity(nextComments);
      setReadStates(nextReadStates);

      if (showLoading) {
        setIsLoading(false);
      }
    },
    [loadFollowRequests],
  );

  const markTabAsSeen = useCallback(
    async (tab: ActivityTab) => {
      if (isGuest) {
        return;
      }

      const now = new Date().toISOString();

      setReadStates((previousStates) => ({
        ...previousStates,
        [tab]: now,
      }));

      await markActivityTabAsRead(tab);
    },
    [isGuest],
  );

  const scheduleRealtimeRefresh = useCallback(() => {
    if (realtimeRefreshTimeoutRef.current) {
      clearTimeout(realtimeRefreshTimeoutRef.current);
    }

    realtimeRefreshTimeoutRef.current = setTimeout(() => {
      void loadActivity({ showLoading: false });
    }, 250);
  }, [loadActivity]);

  useFocusEffect(
    useCallback(() => {
      void loadActivity({ showLoading: true });
    }, [loadActivity]),
  );

  useEffect(() => {
    const channel = supabase
      .channel("activity-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "likes",
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comments",
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "follow_requests",
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .subscribe();

    return () => {
      if (realtimeRefreshTimeoutRef.current) {
        clearTimeout(realtimeRefreshTimeoutRef.current);
      }

      void supabase.removeChannel(channel);
    };
  }, [scheduleRealtimeRefresh]);

  useEffect(() => {
    if (isGuest || isLoading) {
      return;
    }

    const shouldMarkAsRead = hasReadableActivityInTab(
      activeTab,
      likesActivity,
      commentsActivity,
      followRequests,
    );

    if (!shouldMarkAsRead) {
      return;
    }

    void markTabAsSeen(activeTab);
  }, [
    activeTab,
    commentsActivity,
    followRequests,
    isGuest,
    isLoading,
    likesActivity,
    markTabAsSeen,
  ]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadActivity({ showLoading: false });
    setIsRefreshing(false);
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

  const goToProfile = (username: string) => {
    router.push(`/(app)/profile/${encodeURIComponent(username)}` as never);
  };

  const goToPost = (postId: string) => {
    router.push(`/(app)/post/${postId}` as never);
  };

  const acceptFollowRequest = async (request: FollowRequestItem) => {
    if (!viewerId || mutatingRequestId) return;

    setMutatingRequestId(request.id);

    const { error } = await supabase.rpc("accept_follow_request", {
      p_request_id: request.id,
    });

    setMutatingRequestId(null);

    if (error) {
      console.error("[activity] accept follow request error:", error.message);
      Alert.alert("Follow request error", error.message);
      return;
    }

    setFollowRequests((previousRequests) =>
      previousRequests.filter((item) => item.id !== request.id),
    );
  };

  const declineFollowRequest = async (request: FollowRequestItem) => {
    if (!viewerId || mutatingRequestId) return;

    setMutatingRequestId(request.id);

    const { error } = await supabase
      .from("follow_requests")
      .update({
        status: "rejected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", request.id)
      .eq("target_id", viewerId);

    setMutatingRequestId(null);

    if (error) {
      console.error("[activity] reject follow request error:", error.message);
      Alert.alert("Follow request error", error.message);
      return;
    }

    setFollowRequests((previousRequests) =>
      previousRequests.filter((item) => item.id !== request.id),
    );
  };

  const renderEmptyState = () => {
    const currentTab = getActivityEmptyMeta(activeTab);

    return (
      <View
        style={[
          styles.emptyCard,
          {
            backgroundColor: ui.surface,
            borderColor: ui.borderStrong,
          },
        ]}
      >
        <Body
          weight="medium"
          align="center"
          style={[styles.emptyTitle, { color: ui.textPrimary }]}
        >
          {currentTab.emptyTitle}
        </Body>

        <Body
          align="center"
          style={[styles.emptyText, { color: ui.textSecondary }]}
        >
          {currentTab.emptyText}
        </Body>
      </View>
    );
  };

  const renderActivityList = (items: ActivityItem[], tab: ActivityTab) => {
    if (items.length === 0) {
      return renderEmptyState();
    }

    return (
      <View style={styles.activityList}>
        {items.map((item) => {
          const isUnread = isActivityNewerThanLastSeen(
            item.created_at,
            readStates[tab],
          );

          return (
            <ActivityRow
              key={item.id}
              item={item}
              ui={ui}
              isUnread={isUnread}
              onProfilePress={goToProfile}
              onPostPress={goToPost}
            />
          );
        })}
      </View>
    );
  };

  const renderFollowRequests = () => {
    if (followRequests.length === 0) {
      return renderEmptyState();
    }

    return (
      <View style={styles.requestsList}>
        {followRequests.map((request) => {
          const isMutating = mutatingRequestId === request.id;
          const isUnread = isActivityNewerThanLastSeen(
            request.createdAt,
            readStates.follow_requests,
          );

          return (
            <View
              key={request.id}
              style={[
                styles.requestRow,
                {
                  borderBottomColor: ui.border,
                },
              ]}
            >
              <View
                style={[
                  styles.activityDot,
                  {
                    backgroundColor: isUnread ? ui.accent : ui.borderStrong,
                  },
                ]}
              />

              <Pressable
                onPress={() => goToProfile(request.username)}
                style={styles.requestProfile}
              >
                <Image
                  source={
                    request.avatarUrl
                      ? { uri: request.avatarUrl }
                      : DEFAULT_AVATAR
                  }
                  style={styles.avatar}
                />

                <View style={styles.requestTextBlock}>
                  <View style={styles.requestTitleRow}>
                    <Body
                      weight="medium"
                      numberOfLines={1}
                      style={[
                        styles.requestName,
                        {
                          color: ui.textPrimary,
                        },
                      ]}
                    >
                      {request.displayName}
                    </Body>

                    <Body
                      numberOfLines={1}
                      style={[
                        styles.requestTime,
                        {
                          color: ui.textSecondary,
                        },
                      ]}
                    >
                      {formatRelativeTime(request.createdAt)}
                    </Body>
                  </View>

                  <Body
                    numberOfLines={2}
                    style={[
                      styles.requestUsername,
                      {
                        color: ui.textSecondary,
                      },
                    ]}
                  >
                    @{request.username} requested to follow you
                  </Body>
                </View>
              </Pressable>

              <View style={styles.requestActions}>
                <Pressable
                  onPress={() => {
                    void acceptFollowRequest(request);
                  }}
                  disabled={isMutating}
                  style={[
                    styles.acceptButton,
                    {
                      backgroundColor: ui.accent,
                    },
                    isMutating && styles.disabledButton,
                  ]}
                >
                  {isMutating ? (
                    <ActivityIndicator size="small" color={ui.accentText} />
                  ) : (
                    <Body weight="medium" style={styles.acceptButtonText}>
                      Accept
                    </Body>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => {
                    void declineFollowRequest(request);
                  }}
                  disabled={isMutating}
                  style={[
                    styles.declineButton,
                    {
                      backgroundColor: ui.surface,
                      borderColor: ui.borderStrong,
                    },
                    isMutating && styles.disabledButton,
                  ]}
                >
                  <Body
                    weight="medium"
                    style={[
                      styles.declineButtonText,
                      {
                        color: ui.textPrimary,
                      },
                    ]}
                  >
                    Decline
                  </Body>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderActiveContent = () => {
    if (isGuest) {
      return (
        <GuestNotificationsState
          ui={ui}
          logoSource={logoSource}
          onLogin={goToLogin}
          onCreateAccount={goToCreateAccount}
          onExplore={goExplore}
        />
      );
    }

    if (isLoading) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={ui.accent} />

          <Body
            align="center"
            style={[styles.loadingText, { color: ui.textSecondary }]}
          >
            Loading activity...
          </Body>
        </View>
      );
    }

    if (activeTab === "likes") {
      return renderActivityList(likesActivity, "likes");
    }

    if (activeTab === "comments") {
      return renderActivityList(commentsActivity, "comments");
    }

    if (activeTab === "follow_requests") {
      return renderFollowRequests();
    }

    return renderEmptyState();
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: ui.background,
          paddingTop: insets.top + spacing.md,
        },
      ]}
    >
      <Title style={[styles.title, { color: ui.textPrimary }]}>Activity</Title>

      {!isGuest ? (
        <View style={styles.tabsWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContent}
          >
            {ACTIVITY_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const badgeCount = getUnreadBadgeCount(
                tab.key,
                likesActivity,
                commentsActivity,
                followRequests,
                readStates,
              );

              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tabPill,
                    {
                      backgroundColor: isActive ? ui.accent : inactivePillColor,
                      borderColor: isActive ? ui.accent : ui.border,
                    },
                  ]}
                >
                  <Body
                    weight="medium"
                    numberOfLines={1}
                    style={[
                      styles.tabText,
                      {
                        color: isActive ? ui.accentText : ui.textPrimary,
                      },
                    ]}
                  >
                    {tab.label}
                  </Body>

                  {badgeCount > 0 ? (
                    <View
                      style={[
                        styles.tabBadge,
                        {
                          backgroundColor: isActive ? ui.accentText : ui.accent,
                        },
                      ]}
                    >
                      <Body
                        weight="medium"
                        style={[
                          styles.tabBadgeText,
                          {
                            color: isActive ? ui.accent : ui.accentText,
                          },
                        ]}
                      >
                        {badgeCount}
                      </Body>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            tintColor={ui.accent}
            colors={[ui.accent]}
            onRefresh={handleRefresh}
          />
        }
        contentContainerStyle={styles.content}
      >
        {renderActiveContent()}
      </ScrollView>
    </View>
  );
}

type ActivityRowProps = {
  item: ActivityItem;
  ui: ActivityUi;
  isUnread: boolean;
  onProfilePress: (username: string) => void;
  onPostPress: (postId: string) => void;
};

function ActivityRow({
  item,
  ui,
  isUnread,
  onProfilePress,
  onPostPress,
}: ActivityRowProps) {
  const actor = item.actor;
  const post = item.post;
  const username = actor?.username ?? "user";
  const avatarSource = actor?.avatar_url
    ? { uri: actor.avatar_url }
    : DEFAULT_AVATAR;

  return (
    <View
      style={[
        styles.activityRow,
        {
          borderBottomColor: ui.border,
        },
      ]}
    >
      <View
        style={[
          styles.activityDot,
          {
            backgroundColor: isUnread ? ui.accent : ui.borderStrong,
          },
        ]}
      />

      <Pressable
        onPress={() => onProfilePress(username)}
        style={styles.activityAvatarButton}
      >
        <Image source={avatarSource} style={styles.avatar} />
      </Pressable>

      <Pressable
        onPress={() => onProfilePress(username)}
        style={styles.activityTextBlock}
      >
        <View style={styles.activityTitleRow}>
          <Body
            weight="medium"
            numberOfLines={1}
            style={[styles.activityText, { color: ui.textPrimary }]}
          >
            {item.text}
          </Body>

          <Caption
            numberOfLines={1}
            style={[styles.activityTime, { color: ui.textMuted }]}
          >
            {formatRelativeTime(item.created_at)}
          </Caption>
        </View>

        {post?.caption ? (
          <Caption
            numberOfLines={2}
            style={[styles.activityCaption, { color: ui.textSecondary }]}
          >
            {post.caption}
          </Caption>
        ) : (
          <Caption
            numberOfLines={1}
            style={[styles.activityCaption, { color: ui.textSecondary }]}
          >
            Cricket post
          </Caption>
        )}
      </Pressable>

      {post ? (
        <Pressable
          onPress={() => onPostPress(post.id)}
          style={styles.postThumb}
        >
          {post.thumbnail_url ? (
            <Image source={{ uri: post.thumbnail_url }} style={styles.thumb} />
          ) : (
            <View
              style={[
                styles.thumbFallback,
                {
                  backgroundColor: ui.surfaceSoft,
                  borderColor: ui.border,
                },
              ]}
            >
              <Caption
                style={[styles.thumbFallbackText, { color: ui.textMuted }]}
              >
                Post
              </Caption>
            </View>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    marginBottom: spacing.md,
  },
  tabsWrap: {
    marginHorizontal: -spacing.md,
    marginBottom: spacing.lg,
  },
  tabsContent: {
    paddingHorizontal: spacing.md,
    paddingRight: spacing.xl,
    columnGap: spacing.sm,
  },
  tabPill: {
    minHeight: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  tabText: {
    fontSize: 13,
    lineHeight: 17,
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.xs,
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
  content: {
    paddingBottom: spacing.xl * 4,
  },
  guestWrap: {
    flex: 1,
    minHeight: 420,
    justifyContent: "center",
  },
  guestCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  guestLogo: {
    width: 96,
    height: 96,
    resizeMode: "contain",
    marginBottom: spacing.md,
  },
  guestTitle: {
    marginBottom: spacing.sm,
  },
  guestText: {
    maxWidth: 310,
    marginBottom: spacing.lg,
  },
  guestActions: {
    width: "100%",
    rowGap: spacing.sm,
  },
  guestTertiaryButton: {
    minHeight: componentSize.buttonHeight - spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  guestTertiaryText: {
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  loadingState: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 13,
    lineHeight: 18,
  },
  activityList: {
    width: "100%",
  },
  activityRow: {
    position: "relative",
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingLeft: spacing.md,
    paddingVertical: spacing.md,
    columnGap: spacing.sm,
  },
  activityDot: {
    position: "absolute",
    left: 0,
    top: spacing.md + 22,
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  activityAvatarButton: {
    width: 48,
    height: 48,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
  },
  activityTextBlock: {
    flex: 1,
  },
  activityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: spacing.xs,
    marginBottom: 2,
  },
  activityText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  activityTime: {
    fontSize: 11,
    lineHeight: 15,
  },
  activityCaption: {
    fontSize: 12,
    lineHeight: 17,
  },
  postThumb: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  thumb: {
    width: "100%",
    height: "100%",
  },
  thumbFallback: {
    width: "100%",
    height: "100%",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  thumbFallbackText: {
    fontSize: 10,
    fontWeight: "700",
  },
  requestsList: {
    width: "100%",
  },
  requestRow: {
    position: "relative",
    paddingLeft: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  requestProfile: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  requestTextBlock: {
    flex: 1,
  },
  requestTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  requestName: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 19,
    marginRight: spacing.xs,
  },
  requestTime: {
    fontSize: 12,
    lineHeight: 16,
  },
  requestUsername: {
    fontSize: 12,
    lineHeight: 17,
  },
  requestActions: {
    flexDirection: "row",
    columnGap: spacing.sm,
    paddingLeft: 48 + spacing.md,
  },
  acceptButton: {
    minHeight: 34,
    minWidth: 92,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  acceptButtonText: {
    color: ON_BRAND_ACCENT,
    fontSize: 13,
    lineHeight: 17,
  },
  declineButton: {
    minHeight: 34,
    minWidth: 92,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  declineButtonText: {
    fontSize: 13,
    lineHeight: 17,
  },
  disabledButton: {
    opacity: 0.7,
  },
  emptyCard: {
    minHeight: 180,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  emptyTitle: {
    fontSize: 15,
    lineHeight: 21,
    marginBottom: spacing.xs,
  },
  emptyText: {
    maxWidth: "90%",
    fontSize: 12,
    lineHeight: 18,
  },
});
