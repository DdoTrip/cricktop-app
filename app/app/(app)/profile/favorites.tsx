import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { getMySavedPosts, type MyProfilePost } from "../../../services/profile";
import { useTheme } from "../../../hooks/useTheme";
import { componentSize, radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

function canRenderImagePreview(imageUrl: string | null): imageUrl is string {
  if (!imageUrl) return false;

  const trimmedUrl = imageUrl.trim();

  if (!trimmedUrl) return false;

  return trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://");
}

export default function ProfileFavoritesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();

  const [savedPosts, setSavedPosts] = useState<MyProfilePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const contentWidth = width - spacing.md * 2;
  const tileSize = Math.floor((contentWidth - spacing.sm * 2) / 3);

  const loadSavedPosts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const posts = await getMySavedPosts();
      setSavedPosts(posts);
    } catch {
      setError("Unable to load favorite videos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSavedPosts();
  }, [loadSavedPosts]);

  const goBack = () => {
    router.back();
  };

  const goToFeed = () => {
    router.replace("/(tabs)");
  };

  const goToPost = (postId: string) => {
    router.push(`/(app)/profile-posts/${postId}` as any);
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
          Favorites
        </Title>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.brand.primary} />
          <Body style={[styles.stateText, { color: colors.text.secondary }]}>
            Loading favorites...
          </Body>
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Body
            weight="medium"
            align="center"
            style={[styles.stateTitle, { color: colors.text.primary }]}
          >
            Something went wrong
          </Body>

          <Body
            align="center"
            style={[styles.stateText, { color: colors.text.secondary }]}
          >
            {error}
          </Body>

          <Pressable
            onPress={loadSavedPosts}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.brand.primary,
              },
            ]}
          >
            <Body weight="medium" style={{ color: colors.text.inverse }}>
              Retry
            </Body>
          </Pressable>
        </View>
      ) : savedPosts.length === 0 ? (
        <View style={styles.centerState}>
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.background.card,
                borderColor: colors.border.subtle,
              },
            ]}
          >
            <Body
              weight="medium"
              align="center"
              style={[styles.emptyTitle, { color: colors.text.primary }]}
            >
              No favorite videos yet
            </Body>

            <Body
              align="center"
              style={[styles.emptyText, { color: colors.text.secondary }]}
            >
              Save videos from the feed and they will appear here.
            </Body>

            <Pressable
              onPress={goToFeed}
              style={[
                styles.actionButton,
                {
                  backgroundColor: colors.brand.primary,
                },
              ]}
            >
              <Body weight="medium" style={{ color: colors.text.inverse }}>
                Explore feed
              </Body>
            </Pressable>
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.grid}>
            {savedPosts.map((post, index) => {
              const previewUrl = canRenderImagePreview(post.thumbnail_url)
                ? post.thumbnail_url
                : null;

              return (
                <Pressable
                  key={post.id}
                  onPress={() => goToPost(post.id)}
                  style={[
                    styles.tile,
                    {
                      width: tileSize,
                      height: tileSize,
                      backgroundColor: colors.background.card,
                      borderColor: colors.border.subtle,
                    },
                  ]}
                >
                  {previewUrl ? (
                    <Image
                      source={{ uri: previewUrl }}
                      style={styles.thumbnail}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.fallbackTile}>
                      <Caption
                        align="center"
                        style={{ color: colors.text.secondary }}
                      >
                        Video {index + 1}
                      </Caption>
                    </View>
                  )}

                  <LinearGradient
                    colors={[
                      "rgba(0,0,0,0.00)",
                      "rgba(0,0,0,0.20)",
                      "rgba(0,0,0,0.46)",
                    ]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={styles.tileShade}
                  />

                  <View style={styles.playBadge}>
                    <Body weight="medium" style={styles.playBadgeText}>
                      ▶
                    </Body>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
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
    marginRight: spacing.xs,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: spacing.xl * 2,
  },
  stateTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: spacing.sm,
  },
  stateText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  emptyCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  actionButton: {
    minHeight: componentSize.buttonHeight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  gridContent: {
    paddingBottom: spacing.xl,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.sm,
    rowGap: spacing.sm,
  },
  tile: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  fallbackTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
  },
  tileShade: {
    ...StyleSheet.absoluteFillObject,
  },
  playBadge: {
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
  playBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 14,
    marginLeft: 1,
  },
});
