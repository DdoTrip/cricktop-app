import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

const DEFAULT_AVATAR = require("../../../assets/avatar/default.png");

type FollowRow = {
  following_id: string;
  created_at: string;
};

type ProfileRow = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  full_name: string | null;
};

type FollowingItem = {
  id: string;
  username: string;
  avatarUrl: string | null;
  fullName: string | null;
};

export default function ProfileFollowingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const [following, setFollowing] = useState<FollowingItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFollowing = useCallback(async () => {
    setLoading(true);
    setError(null);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setFollowing([]);
      setCurrentUserId(null);
      setError(userError?.message ?? "You need to be logged in.");
      setLoading(false);
      return;
    }

    setCurrentUserId(user.id);

    const { data: followRows, error: followError } = await supabase
      .from("follows")
      .select("following_id, created_at")
      .eq("follower_id", user.id)
      .order("created_at", { ascending: false });

    if (followError) {
      console.error("[following] follows error:", followError.message);

      setFollowing([]);
      setError(followError.message);
      setLoading(false);
      return;
    }

    const typedFollowRows = (followRows ?? []) as FollowRow[];

    if (typedFollowRows.length === 0) {
      setFollowing([]);
      setLoading(false);
      return;
    }

    const followingIds = typedFollowRows.map((row) => row.following_id);

    const { data: profileRows, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, avatar_url, full_name")
      .in("id", followingIds);

    if (profileError) {
      console.error("[following] profiles error:", profileError.message);

      setFollowing([]);
      setError(profileError.message);
      setLoading(false);
      return;
    }

    const profilesById = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((profile) => [
        profile.id,
        profile,
      ]),
    );

    const nextFollowing = followingIds
      .map((followingId) => profilesById.get(followingId))
      .filter((profile): profile is ProfileRow => Boolean(profile))
      .map((profile) => ({
        id: profile.id,
        username: profile.username ?? "user",
        avatarUrl: profile.avatar_url ?? null,
        fullName: profile.full_name ?? null,
      }));

    setFollowing(nextFollowing);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFollowing();
    }, [loadFollowing]),
  );

  const goBack = () => {
    router.back();
  };

  const goToProfile = (item: FollowingItem) => {
    if (item.id === currentUserId) {
      router.push("/(tabs)/profile");
      return;
    }

    router.push(`/(app)/profile/${encodeURIComponent(item.username)}`);
  };

  const renderFollowing = ({ item }: { item: FollowingItem }) => {
    const avatarSource = item.avatarUrl
      ? { uri: item.avatarUrl }
      : DEFAULT_AVATAR;
    const displayName =
      item.fullName && item.fullName.trim().length > 0
        ? item.fullName.trim()
        : item.username;

    return (
      <Pressable
        onPress={() => goToProfile(item)}
        style={[
          styles.row,
          {
            backgroundColor:
              mode === "dark"
                ? "rgba(255,255,255,0.04)"
                : colors.background.card,
            borderColor:
              mode === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
          },
        ]}
      >
        <Image source={avatarSource} style={styles.avatar} />

        <View style={styles.userInfo}>
          <Body weight="medium" style={{ color: colors.text.primary }}>
            {displayName}
          </Body>

          <Body style={[styles.username, { color: colors.text.secondary }]}>
            @{item.username}
          </Body>
        </View>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background.main,
          paddingTop: insets.top + spacing.sm,
        },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable onPress={goBack} style={styles.backButton}>
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Following
        </Title>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.brand.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Body align="center" style={{ color: colors.text.secondary }}>
            {error}
          </Body>

          <Pressable
            onPress={() => void loadFollowing()}
            style={[
              styles.retryButton,
              { backgroundColor: colors.brand.primary },
            ]}
          >
            <Body weight="medium" style={styles.retryButtonText}>
              Retry
            </Body>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={following}
          keyExtractor={(item) => item.id}
          renderItem={renderFollowing}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            following.length === 0 && styles.emptyListContent,
          ]}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Body
                weight="medium"
                align="center"
                style={{ color: colors.text.primary }}
              >
                Not following anyone yet
              </Body>

              <Body
                align="center"
                style={[styles.emptyText, { color: colors.text.secondary }]}
              >
                Accounts you follow will appear here.
              </Body>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    marginRight: spacing.md,
  },
  userInfo: {
    flex: 1,
  },
  username: {
    marginTop: 2,
  },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  emptyText: {
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  retryButton: {
    minHeight: 44,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
  },
  retryButtonText: {
    color: "#000000",
  },
});
