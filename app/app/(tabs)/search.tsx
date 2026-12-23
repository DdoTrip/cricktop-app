import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  FlatList,
  Image,
  Pressable,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";

import { useTheme } from "../../hooks/useTheme";
import { Body } from "../../components/typography/Typography";
import { spacing, radius } from "../../theme/tokens";

import SearchIcon from "../../assets/iconsNav/buscar.svg";

import { searchProfiles } from "../../services/profile";
import { supabase } from "../../lib/supabase";

type User = {
  id: string;
  username: string;
  avatar: string | null;
  isFollowing: boolean;
};

export default function SearchScreen() {
  const router = useRouter();
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const logoSource =
    mode === "dark"
      ? require("../../assets/logo/cricktop-white.png")
      : require("../../assets/logo/cricktop-black.png");

  const defaultAvatar = require("../../assets/avatar/default.png");

  const loadUser = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    setCurrentUserId(user?.id ?? null);
  }, []);

  const loadSearchResults = useCallback(async (rawQuery: string) => {
    const cleanQuery = rawQuery.trim().toLowerCase();

    if (cleanQuery.length < 2) {
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const results = await searchProfiles(rawQuery);

    const mapped = results.map((u) => ({
      id: u.id,
      username: u.username,
      avatar: u.avatar_url,
      isFollowing: u.is_following,
    }));

    mapped.sort((a, b) => {
      const aExact = a.username.toLowerCase() === cleanQuery;
      const bExact = b.username.toLowerCase() === cleanQuery;

      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      return a.username.localeCompare(b.username);
    });

    setUsers(mapped);
    setLoading(false);
  }, []);

  const updateFollowStateInResults = useCallback(
    (userId: string, nextIsFollowing: boolean) => {
      setUsers((previousUsers) =>
        previousUsers.map((user) =>
          user.id === userId
            ? {
                ...user,
                isFollowing: nextIsFollowing,
              }
            : user,
        ),
      );
    },
    [],
  );

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      void loadSearchResults(query);
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [query, loadSearchResults]);

  useFocusEffect(
    useCallback(() => {
      void loadUser();
      void loadSearchResults(query);
    }, [loadSearchResults, loadUser, query]),
  );

  const UserRow = ({
    item,
    viewerId,
    onFollowStateChange,
  }: {
    item: User;
    viewerId: string | null;
    onFollowStateChange: (userId: string, nextIsFollowing: boolean) => void;
  }) => {
    const [localIsFollowing, setLocalIsFollowing] = useState(item.isFollowing);
    const [isMutatingFollow, setIsMutatingFollow] = useState(false);

    useEffect(() => {
      setLocalIsFollowing(item.isFollowing);
    }, [item.isFollowing]);

    const isMe = item.id === viewerId;

    const goToProfile = () => {
      if (isMe) {
        router.push("/(tabs)/profile");
        return;
      }

      router.push(`/(app)/profile/${encodeURIComponent(item.username)}`);
    };

    const handleToggleFollow = async () => {
      if (!viewerId || isMe || isMutatingFollow) {
        return;
      }

      const nextIsFollowing = !localIsFollowing;

      setIsMutatingFollow(true);
      setLocalIsFollowing(nextIsFollowing);
      onFollowStateChange(item.id, nextIsFollowing);

      let mutationError: { message: string } | null = null;

      if (nextIsFollowing) {
        const { error } = await supabase.from("follows").insert({
          follower_id: viewerId,
          following_id: item.id,
        });

        mutationError = error;
      } else {
        const { error } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", viewerId)
          .eq("following_id", item.id);

        mutationError = error;
      }

      if (mutationError) {
        console.error("[search] toggle follow error:", mutationError.message);

        setLocalIsFollowing(!nextIsFollowing);
        onFollowStateChange(item.id, !nextIsFollowing);
      }

      setIsMutatingFollow(false);
    };

    return (
      <View style={styles.row}>
        <Pressable onPress={goToProfile} style={styles.userPressable}>
          <Image
            source={item.avatar ? { uri: item.avatar } : defaultAvatar}
            style={styles.avatar}
          />

          <Body style={[styles.username, { color: colors.text.primary }]}>
            {item.username}
          </Body>
        </Pressable>

        {!isMe && viewerId !== null ? (
          <Pressable
            onPress={handleToggleFollow}
            disabled={isMutatingFollow}
            style={[
              styles.button,
              isMutatingFollow && styles.buttonDisabled,
              localIsFollowing
                ? {
                    backgroundColor:
                      mode === "dark" ? colors.brand.primary : "#BDFD00",
                  }
                : {
                    backgroundColor:
                      mode === "dark" ? "rgba(255,255,255,0.06)" : "#F2F2F2",
                    borderWidth: 1,
                    borderColor:
                      mode === "dark" ? "rgba(255,255,255,0.08)" : "#E5E5E5",
                  },
            ]}
          >
            <Body
              weight="medium"
              style={{
                color: localIsFollowing
                  ? "#000000"
                  : mode === "dark"
                    ? colors.text.primary
                    : "#444444",
              }}
            >
              {localIsFollowing ? "Following" : "Follow"}
            </Body>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.main,
          paddingTop: insets.top + spacing.lg,
        },
      ]}
    >
      <View style={styles.headerBlock}>
        <Image source={logoSource} style={styles.logo} resizeMode="contain" />

        <View
          style={[
            styles.searchWrapper,
            {
              backgroundColor: colors.background.card,
              borderColor:
                mode === "dark" ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)",
            },
          ]}
        >
          <SearchIcon
            width={18}
            height={18}
            color={
              mode === "dark" ? "rgba(255,255,255,0.8)" : "rgba(0,0,0,0.6)"
            }
          />

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={colors.text.secondary}
            style={[styles.input, { color: colors.text.primary }]}
          />
        </View>

        <Body secondary style={styles.resultText}>
          {loading
            ? "Searching..."
            : `${users.length} results of your search “${query || "name"}“`}
        </Body>
      </View>

      {!loading && users.length === 0 && query.trim().length >= 2 && (
        <Body
          style={{
            marginTop: spacing.lg,
            color: colors.text.secondary,
            textAlign: "center",
          }}
        >
          No results found
        </Body>
      )}

      <FlatList
        data={users}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: spacing.md }}
        renderItem={({ item }) => (
          <UserRow
            item={item}
            viewerId={currentUserId}
            onFollowStateChange={updateFollowStateInResults}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },

  headerBlock: {
    alignItems: "center",
  },

  logo: {
    width: 120,
    height: 32,
    alignSelf: "center",
    marginBottom: spacing.md,
    marginTop: -4,
  },

  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    width: "100%",
  },

  input: {
    flex: 1,
    paddingVertical: spacing.sm,
  },

  resultText: {
    alignSelf: "flex-start",
    marginBottom: spacing.sm,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },

  userPressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    marginRight: spacing.md,
  },

  username: {
    flex: 1,
  },

  button: {
    minWidth: 104,
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },

  buttonDisabled: {
    opacity: 0.7,
  },
});
