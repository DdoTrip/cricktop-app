import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { telemetry } from "../services/telemetry";

const DUPLICATE_LIKE_ERROR_CODE = "23505";

function isDuplicateLikeError(error: { code?: string; message?: string }) {
  return (
    error.code === DUPLICATE_LIKE_ERROR_CODE ||
    error.message?.includes("likes_video_id_user_id_key") === true ||
    error.message?.toLowerCase().includes("duplicate key value") === true
  );
}

export function useLikes(videoId: string, initialCount: number) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [isLoading, setIsLoading] = useState(true);

  const checkIfLiked = useCallback(async () => {
    if (!videoId) {
      setLiked(false);
      setCount(0);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { count: totalCount, error: countError } = await supabase
      .from("likes")
      .select("*", { count: "exact", head: true })
      .eq("video_id", videoId);

    if (!countError) {
      setCount(totalCount ?? 0);
    } else {
      setCount(initialCount);
    }

    if (!user) {
      setLiked(false);
      setIsLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("likes")
      .select("id")
      .eq("video_id", videoId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("[likes] checkIfLiked error:", error.message);
      setLiked(false);
      setIsLoading(false);
      return;
    }

    setLiked(Boolean(data));
    setIsLoading(false);
  }, [initialCount, videoId]);

  const toggleLike = useCallback(async (): Promise<boolean> => {
    if (!videoId || isLoading) {
      return false;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return false;
    }

    const previousLiked = liked;
    const previousCount = count;

    setIsLoading(true);
    setLiked(!previousLiked);
    setCount((current) =>
      previousLiked ? Math.max(current - 1, 0) : current + 1,
    );

    if (previousLiked) {
      const { error } = await supabase
        .from("likes")
        .delete()
        .eq("video_id", videoId)
        .eq("user_id", user.id);

      setIsLoading(false);

      if (error) {
        console.error("[likes] remove like error:", error.message);
        setLiked(previousLiked);
        setCount(previousCount);
        return false;
      }

      telemetry.track("like_removed", { videoId });
      return true;
    }

    const { error } = await supabase.from("likes").insert({
      video_id: videoId,
      user_id: user.id,
    });

    setIsLoading(false);

    if (error) {
      if (isDuplicateLikeError(error)) {
        setLiked(true);
        setCount((current) => Math.max(current, previousCount + 1));
        telemetry.track("like_added", { videoId, duplicateRecovered: true });
        return true;
      }

      console.error("[likes] add like error:", error.message);
      setLiked(previousLiked);
      setCount(previousCount);
      return false;
    }

    telemetry.track("like_added", { videoId });
    return true;
  }, [count, isLoading, liked, videoId]);

  useEffect(() => {
    setCount(initialCount);
    void checkIfLiked();
  }, [initialCount, checkIfLiked]);

  return {
    liked,
    count,
    toggleLike,
    isLoading,
    refresh: checkIfLiked,
  };
}
