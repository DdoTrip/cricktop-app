import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { telemetry } from "../services/telemetry";

export type Comment = {
  id: string;
  video_id: string;
  user_id: string;
  content: string;
  created_at: string;

  username?: string | null;
  avatar_url?: string | null;

  liked_by_me?: boolean;
  likes_count?: number;
};

const PAGE_SIZE = 20;

export function useComments(videoId: string | null) {
  const [items, setItems] = useState<Comment[]>([]);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const offsetRef = useRef(0);

  const mergeWithoutDuplicates = (prev: Comment[], incoming: Comment[]) => {
    const existingIds = new Set(prev.map((c) => c.id));
    const filtered = incoming.filter((c) => !existingIds.has(c.id));
    return [...prev, ...filtered];
  };

  const attachProfiles = async (comments: Comment[]) => {
    if (!comments.length) return comments;

    const userIds = [...new Set(comments.map((c) => c.user_id))];

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .in("id", userIds);

    const profileMap: Record<string, any> = {};

    profiles?.forEach((p) => {
      profileMap[p.id] = p;
    });

    return comments.map((c) => ({
      ...c,
      username: profileMap[c.user_id]?.username ?? null,
      avatar_url: profileMap[c.user_id]?.avatar_url ?? null,
    }));
  };

  const attachLikes = async (comments: Comment[]) => {
    if (!comments.length) return comments;

    const commentIds = comments.map((c) => c.id);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: likes } = await supabase
      .from("comment_likes")
      .select("comment_id, user_id")
      .in("comment_id", commentIds);

    const likesCountMap: Record<string, number> = {};
    const likedByMeSet = new Set<string>();

    likes?.forEach((like) => {
      likesCountMap[like.comment_id] =
        (likesCountMap[like.comment_id] ?? 0) + 1;

      if (like.user_id === user?.id) {
        likedByMeSet.add(like.comment_id);
      }
    });

    return comments.map((c) => ({
      ...c,
      likes_count: likesCountMap[c.id] ?? 0,
      liked_by_me: likedByMeSet.has(c.id),
    }));
  };

  const loadInitial = useCallback(async () => {
    if (!videoId) return;

    setIsLoadingInitial(true);
    setIsLoadingMore(false);
    offsetRef.current = 0;

    const { data, error } = await supabase
      .from("comments")
      .select("*")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1);

    if (!error && data) {
      let enriched = await attachProfiles(data);
      enriched = await attachLikes(enriched);

      setItems(enriched);

      offsetRef.current = enriched.length;
      setHasMore(enriched.length === PAGE_SIZE);

      telemetry.track("comments_page_loaded", {
        videoId,
        count: enriched.length,
      });
    }

    setIsLoadingInitial(false);
  }, [videoId]);

  const loadMore = useCallback(async () => {
    if (!videoId || isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);

    const from = offsetRef.current;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("comments")
      .select("*")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (!error && data && data.length > 0) {
      let enriched = await attachProfiles(data);
      enriched = await attachLikes(enriched);

      setItems((prev) => {
        const merged = mergeWithoutDuplicates(prev, enriched);
        offsetRef.current = merged.length;
        return merged;
      });

      setHasMore(enriched.length === PAGE_SIZE);

      telemetry.track("comments_page_loaded_more", {
        videoId,
        count: enriched.length,
      });
    }

    setIsLoadingMore(false);
  }, [videoId, isLoadingMore, hasMore]);

  useEffect(() => {
    if (!videoId) return;

    const channel = supabase
      .channel("comment_likes_realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comment_likes",
        },
        (payload: any) => {
          const commentId = payload.new?.comment_id || payload.old?.comment_id;

          if (!commentId) return;

          setItems((prev) =>
            prev.map((c) => {
              if (c.id !== commentId) return c;

              if (payload.eventType === "INSERT") {
                return {
                  ...c,
                  likes_count: (c.likes_count ?? 0) + 1,
                };
              }

              if (payload.eventType === "DELETE") {
                return {
                  ...c,
                  likes_count: Math.max((c.likes_count ?? 1) - 1, 0),
                };
              }

              return c;
            }),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [videoId]);

  const addComment = useCallback(
    async (text: string) => {
      if (!videoId) return;

      const trimmed = text.trim();
      if (!trimmed) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from("comments")
        .insert({
          video_id: videoId,
          user_id: user.id,
          content: trimmed,
        })
        .select()
        .single();

      if (!error && data) {
        let enriched = await attachProfiles([data]);
        enriched = await attachLikes(enriched);

        const newComment = enriched[0];

        setItems((prev) => {
          if (prev.some((c) => c.id === newComment.id)) return prev;

          offsetRef.current = prev.length + 1;

          return [newComment, ...prev];
        });

        telemetry.track("comment_submitted", {
          videoId,
          length: trimmed.length,
        });
      }
    },
    [videoId],
  );

  const toggleLike = useCallback(
    async (commentId: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const current = items.find((c) => c.id === commentId);
      if (!current) return;

      const isLiked = current.liked_by_me;

      setItems((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? {
                ...c,
                liked_by_me: !isLiked,
                likes_count: isLiked
                  ? Math.max((c.likes_count ?? 1) - 1, 0)
                  : (c.likes_count ?? 0) + 1,
              }
            : c,
        ),
      );

      try {
        if (isLiked) {
          await supabase
            .from("comment_likes")
            .delete()
            .eq("comment_id", commentId)
            .eq("user_id", user.id);

          telemetry.track("comment_unliked", { commentId });
        } else {
          await supabase.from("comment_likes").insert({
            comment_id: commentId,
            user_id: user.id,
          });

          telemetry.track("comment_liked", { commentId });
        }

        const updated = await attachLikes(
          items.map((c) => (c.id === commentId ? { ...c } : c)),
        );

        setItems(updated);
      } catch (error) {
        console.error("toggleLike error:", error);
      }
    },
    [items],
  );

  useEffect(() => {
    if (!videoId) {
      setItems([]);
      setIsLoadingInitial(false);
      setIsLoadingMore(false);
      setHasMore(true);
      offsetRef.current = 0;
      return;
    }

    loadInitial();
  }, [videoId, loadInitial]);

  return {
    items,
    isLoadingInitial,
    isLoadingMore,
    hasMore,
    loadMore,
    addComment,
    loadInitial,
    toggleLike,
  };
}
