import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type LikeRow = {
  user_id: string;
};

type ProfileRow = {
  id: string;
  username: string | null;
};

type UseLikeSummaryResult = {
  summaryText: string;
  isLoading: boolean;
  refresh: () => Promise<void>;
};

function formatLikeCount(count: number) {
  if (count >= 1000000) {
    const formatted = count / 1000000;
    return `${Number.isInteger(formatted) ? formatted : formatted.toFixed(1)}M`;
  }

  if (count >= 1000) {
    const formatted = count / 1000;
    return `${Number.isInteger(formatted) ? formatted : formatted.toFixed(1)}K`;
  }

  return String(count);
}

function buildLikeSummary(usernames: string[], totalLikes: number) {
  if (totalLikes <= 0) {
    return "Be the first to like this post";
  }

  if (usernames.length === 0) {
    const formattedCount = formatLikeCount(totalLikes);
    return `${formattedCount} ${totalLikes === 1 ? "like" : "likes"}`;
  }

  if (totalLikes === 1) {
    return `Liked by ${usernames[0]}`;
  }

  if (totalLikes === 2 && usernames.length >= 2) {
    return `Liked by ${usernames[0]} and ${usernames[1]}`;
  }

  if (usernames.length >= 2) {
    const remainingCount = Math.max(totalLikes - 2, 0);

    if (remainingCount > 0) {
      return `Liked by ${usernames[0]}, ${usernames[1]} and ${formatLikeCount(
        remainingCount,
      )} more`;
    }

    return `Liked by ${usernames[0]} and ${usernames[1]}`;
  }

  const remainingCount = Math.max(totalLikes - 1, 0);

  if (remainingCount > 0) {
    return `Liked by ${usernames[0]} and ${formatLikeCount(
      remainingCount,
    )} more`;
  }

  return `Liked by ${usernames[0]}`;
}

export function useLikeSummary(
  videoId: string,
  initialCount: number,
): UseLikeSummaryResult {
  const [summaryText, setSummaryText] = useState(() =>
    buildLikeSummary([], initialCount),
  );
  const [isLoading, setIsLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    const trimmedVideoId = videoId.trim();

    if (!trimmedVideoId) {
      setSummaryText("Be the first to like this post");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const {
      data: likeRows,
      count,
      error: likesError,
    } = await supabase
      .from("likes")
      .select("user_id", { count: "exact" })
      .eq("video_id", trimmedVideoId)
      .limit(2);

    if (likesError) {
      console.error("[likes] summary likes error:", likesError.message);
      setSummaryText(buildLikeSummary([], initialCount));
      setIsLoading(false);
      return;
    }

    const typedLikeRows = (likeRows ?? []) as LikeRow[];
    const totalLikes = count ?? initialCount;

    const userIds = typedLikeRows
      .map((row) => row.user_id)
      .filter((userId) => userId.trim().length > 0);

    if (userIds.length === 0) {
      setSummaryText(buildLikeSummary([], totalLikes));
      setIsLoading(false);
      return;
    }

    const { data: profileRows, error: profilesError } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", userIds);

    if (profilesError) {
      console.error("[likes] summary profiles error:", profilesError.message);
      setSummaryText(buildLikeSummary([], totalLikes));
      setIsLoading(false);
      return;
    }

    const profilesById = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((profile) => [
        profile.id,
        profile,
      ]),
    );

    const usernames = userIds
      .map((userId) => profilesById.get(userId)?.username?.trim())
      .filter((username): username is string => Boolean(username));

    setSummaryText(buildLikeSummary(usernames, totalLikes));
    setIsLoading(false);
  }, [initialCount, videoId]);

  useEffect(() => {
    setSummaryText(buildLikeSummary([], initialCount));
    void loadSummary();
  }, [initialCount, loadSummary]);

  return {
    summaryText,
    isLoading,
    refresh: loadSummary,
  };
}
