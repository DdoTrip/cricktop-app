import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export type LikeUserItem = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

type LikeRow = {
  user_id: string;
};

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type UseLikeUsersResult = {
  users: LikeUserItem[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

export function useLikeUsers(
  videoId: string | null,
  enabled: boolean,
): UseLikeUsersResult {
  const [users, setUsers] = useState<LikeUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    const trimmedVideoId = videoId?.trim() ?? "";

    if (!enabled || !trimmedVideoId) {
      setUsers([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    const { data: likeRows, error: likesError } = await supabase
      .from("likes")
      .select("user_id")
      .eq("video_id", trimmedVideoId)
      .limit(100);

    if (likesError) {
      console.error("[likes] users load error:", likesError.message);
      setUsers([]);
      setError(likesError.message);
      setIsLoading(false);
      return;
    }

    const userIds = Array.from(
      new Set(
        ((likeRows ?? []) as LikeRow[])
          .map((row) => row.user_id)
          .filter((userId) => userId.trim().length > 0),
      ),
    );

    if (userIds.length === 0) {
      setUsers([]);
      setIsLoading(false);
      return;
    }

    const { data: profileRows, error: profilesError } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", userIds);

    if (profilesError) {
      console.error("[likes] users profiles error:", profilesError.message);
      setUsers([]);
      setError(profilesError.message);
      setIsLoading(false);
      return;
    }

    const profilesById = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((profile) => [
        profile.id,
        profile,
      ]),
    );

    const nextUsers = userIds
      .map((userId) => profilesById.get(userId))
      .filter((profile): profile is ProfileRow => Boolean(profile))
      .map((profile) => {
        const username = profile.username?.trim() || "user";
        const displayName = profile.full_name?.trim() || username;

        return {
          id: profile.id,
          username,
          displayName,
          avatarUrl: profile.avatar_url ?? null,
        };
      });

    setUsers(nextUsers);
    setIsLoading(false);
  }, [enabled, videoId]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  return {
    users,
    isLoading,
    error,
    refresh: loadUsers,
  };
}
