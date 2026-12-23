import { useCallback, useEffect, useState } from "react";
import { getProfileByUsername } from "../services/profile";

type ProfileUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  isPrivate: boolean;
};

type ProfileStats = {
  posts: number;
  followers: number;
  following: number;
  likes: number;
};

type ProfileRelationship = {
  isOwnProfile: boolean;
  isFollowing: boolean;
  canViewPosts: boolean;
};

type ProfilePostWithThumbnail = {
  thumbnailUrl?: string | null;
  thumbnail_url?: string | null;
};

type ProfileContentItem = {
  id: string;
  caption: string | null;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  thumbnail_url: string | null;
};

type UseProfileResult = {
  user: ProfileUser | null;
  stats: ProfileStats | null;
  relationship: ProfileRelationship;
  content: ProfileContentItem[];
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
};

const DEFAULT_RELATIONSHIP: ProfileRelationship = {
  isOwnProfile: false,
  isFollowing: false,
  canViewPosts: true,
};

function getThumbnailUrlFromPost(post: unknown): string | null {
  const safePost = post as ProfilePostWithThumbnail;

  if (typeof safePost.thumbnailUrl === "string") {
    return safePost.thumbnailUrl;
  }

  if (typeof safePost.thumbnail_url === "string") {
    return safePost.thumbnail_url;
  }

  return null;
}

export function useProfile(username: string): UseProfileResult {
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [relationship, setRelationship] =
    useState<ProfileRelationship>(DEFAULT_RELATIONSHIP);
  const [content, setContent] = useState<ProfileContentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      const safeUsername = username.trim();

      if (!safeUsername) {
        if (!cancelled) {
          setUser(null);
          setStats(null);
          setRelationship(DEFAULT_RELATIONSHIP);
          setContent([]);
          setError("Failed to load profile");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);
      setError(null);

      const result = await getProfileByUsername(safeUsername);

      if (cancelled) return;

      if (!result) {
        setUser(null);
        setStats(null);
        setRelationship(DEFAULT_RELATIONSHIP);
        setContent([]);
        setError("Failed to load profile");
        setIsLoading(false);
        return;
      }

      setUser({
        id: result.profile.id,
        username: result.profile.username,
        displayName:
          result.profile.full_name?.trim() || result.profile.username,
        avatarUrl: result.profile.avatar_url ?? null,
        bio: result.profile.bio ?? "",
        isPrivate: result.profile.is_private,
      });

      setStats(result.stats);

      setRelationship({
        isOwnProfile: result.relationship.is_own_profile,
        isFollowing: result.relationship.is_following,
        canViewPosts: result.relationship.can_view_posts,
      });

      setContent(
        result.posts.map((post) => {
          const thumbnailUrl = getThumbnailUrlFromPost(post);

          return {
            id: post.id,
            caption: post.caption ?? null,
            videoUrl: post.video_url ?? null,
            thumbnailUrl,
            thumbnail_url: thumbnailUrl,
          };
        }),
      );

      setIsLoading(false);
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [reloadKey, username]);

  return {
    user,
    stats,
    relationship,
    content,
    isLoading,
    error,
    refresh,
  };
}
