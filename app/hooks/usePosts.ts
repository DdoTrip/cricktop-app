import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

import { supabase } from "../lib/supabase";
import { getMuxPlaybackUrl } from "../services/mux";

export type FeedMode = "foryou" | "following" | "favorites";

export type MuxStatus =
  | "uploading"
  | "preparing"
  | "processing"
  | "ready"
  | "errored"
  | string
  | null;

export type PlaybackSource = "mux_url" | "mux_id" | "fallback" | "placeholder";

export type FeedPost = {
  id: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  caption: string | null;
  video_url: string;
  like_count: number;
  mux_status: MuxStatus;
  playback_source: PlaybackSource;
};

type UsePostsResult = {
  posts: FeedPost[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type UsePostsOptions = {
  limit?: number;
  mode?: FeedMode;
};

type PostRow = {
  id: string;
  user_id: string;
  caption: string | null;
  video_url: string | null;
  mux_playback_id: string | null;
  mux_playback_url: string | null;
  mux_status: string | null;
  likes?: { count: number | null }[];
};

type ProfileRow = {
  id: string;
  username: string | null;
  avatar_url: string | null;
};

type SavedPostRow = {
  post_id: string;
  created_at: string;
};

type FollowRow = {
  following_id: string;
};

type SafePlayback = {
  url: string;
  source: PlaybackSource;
};

const EMPTY_VIDEO_URL = "";

function isHttpsUrl(value: string | null | undefined): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().startsWith("https")
  );
}

function getSafePlayback(post: PostRow): SafePlayback {
  if (isHttpsUrl(post.mux_playback_url)) {
    return {
      url: post.mux_playback_url.trim(),
      source: "mux_url",
    };
  }

  const muxPlaybackUrl = getMuxPlaybackUrl(post.mux_playback_id);

  if (muxPlaybackUrl) {
    return {
      url: muxPlaybackUrl,
      source: "mux_id",
    };
  }

  if (isHttpsUrl(post.video_url)) {
    return {
      url: post.video_url.trim(),
      source: "fallback",
    };
  }

  return {
    url: EMPTY_VIDEO_URL,
    source: "placeholder",
  };
}

async function getFollowingUserIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as FollowRow[])
    .map((row) => row.following_id)
    .filter(Boolean);
}

async function getSavedPostIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("saved_posts")
    .select("post_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as SavedPostRow[])
    .map((row) => row.post_id)
    .filter(Boolean);
}

async function getPostRows({
  mode,
  limit,
}: {
  mode: FeedMode;
  limit: number;
}): Promise<PostRow[]> {
  if (mode === "foryou") {
    const { data, error } = await supabase
      .from("posts")
      .select(
        `
        id,
        user_id,
        caption,
        video_url,
        mux_playback_id,
        mux_playback_url,
        mux_status,
        likes(count)
        `,
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as PostRow[];
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw new Error(userError.message);
  }

  if (!user) {
    return [];
  }

  if (mode === "following") {
    const followingUserIds = await getFollowingUserIds(user.id);

    if (followingUserIds.length === 0) {
      return [];
    }

    const { data, error } = await supabase
      .from("posts")
      .select(
        `
        id,
        user_id,
        caption,
        video_url,
        mux_playback_id,
        mux_playback_url,
        mux_status,
        likes(count)
        `,
      )
      .in("user_id", followingUserIds)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as PostRow[];
  }

  const savedPostIds = await getSavedPostIds(user.id);

  if (savedPostIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from("posts")
    .select(
      `
      id,
      user_id,
      caption,
      video_url,
      mux_playback_id,
      mux_playback_url,
      mux_status,
      likes(count)
      `,
    )
    .in("id", savedPostIds);

  if (error) {
    throw new Error(error.message);
  }

  const postsById = new Map(
    ((data ?? []) as PostRow[]).map((post) => [post.id, post]),
  );

  return savedPostIds
    .map((postId) => postsById.get(postId))
    .filter((post): post is PostRow => Boolean(post))
    .slice(0, limit);
}

async function getProfileMap(userIds: string[]) {
  if (userIds.length === 0) {
    return new Map<string, { username: string; avatar_url: string | null }>();
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", userIds);

  if (error) {
    throw new Error(error.message);
  }

  const profileMap = new Map<
    string,
    { username: string; avatar_url: string | null }
  >();

  ((data ?? []) as ProfileRow[]).forEach((profile) => {
    profileMap.set(profile.id, {
      username: profile.username ?? "unknown",
      avatar_url: profile.avatar_url ?? null,
    });
  });

  return profileMap;
}

function mapPostRowToFeedPost(
  post: PostRow,
  profileMap: Map<string, { username: string; avatar_url: string | null }>,
): FeedPost {
  const profile = profileMap.get(post.user_id);
  const playback = getSafePlayback(post);

  return {
    id: post.id,
    user_id: post.user_id,
    username: profile?.username ?? "unknown",
    avatar_url: profile?.avatar_url ?? null,
    caption: post.caption,
    video_url: playback.url,
    playback_source: playback.source,
    mux_status: post.mux_status,
    like_count: post.likes?.[0]?.count ?? 0,
  };
}

export function usePosts(options: UsePostsOptions = {}): UsePostsResult {
  const limit = options.limit ?? 20;
  const mode = options.mode ?? "foryou";

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const fetchPosts = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setLoading(true);
    setError(null);

    try {
      const postRows = await getPostRows({ mode, limit });

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      if (postRows.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const userIds = Array.from(new Set(postRows.map((post) => post.user_id)));
      const profileMap = await getProfileMap(userIds);

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      setPosts(
        postRows.map((post) => {
          return mapPostRowToFeedPost(post, profileMap);
        }),
      );
      setLoading(false);
    } catch (fetchError) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      const message =
        fetchError instanceof Error
          ? fetchError.message
          : "Unable to load posts";

      setPosts([]);
      setError(message);
      setLoading(false);
    }
  }, [limit, mode]);

  useEffect(() => {
    mountedRef.current = true;

    void fetchPosts();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchPosts]);

  useFocusEffect(
    useCallback(() => {
      void fetchPosts();
    }, [fetchPosts]),
  );

  return {
    posts,
    loading,
    error,
    refresh: fetchPosts,
  };
}
