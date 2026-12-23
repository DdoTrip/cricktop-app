import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { telemetry } from "../services/telemetry";

type FollowRequestStatus =
  | "none"
  | "pending"
  | "accepted"
  | "rejected"
  | "cancelled";

type UseFollowOptions = {
  targetIsPrivate?: boolean;
};

export function useFollow(
  targetUserId?: string | null,
  options: UseFollowOptions = {},
) {
  const { targetIsPrivate = false } = options;

  const [isFollowing, setIsFollowing] = useState(false);
  const [requestStatus, setRequestStatus] =
    useState<FollowRequestStatus>("none");
  const [isLoading, setIsLoading] = useState(false);

  const checkFollowState = useCallback(async () => {
    const trimmedTargetUserId = targetUserId?.trim();

    if (!trimmedTargetUserId) {
      setIsFollowing(false);
      setRequestStatus("none");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.error("[follow] getUser error:", userError.message);
      setIsFollowing(false);
      setRequestStatus("none");
      setIsLoading(false);
      return;
    }

    if (!user || user.id === trimmedTargetUserId) {
      setIsFollowing(false);
      setRequestStatus("none");
      setIsLoading(false);
      return;
    }

    const { data: followRow, error: followError } = await supabase
      .from("follows")
      .select("id")
      .eq("follower_id", user.id)
      .eq("following_id", trimmedTargetUserId)
      .maybeSingle();

    if (followError) {
      console.error("[follow] check follows error:", followError.message);
      setIsFollowing(false);
      setRequestStatus("none");
      setIsLoading(false);
      return;
    }

    const nextIsFollowing = Boolean(followRow);

    setIsFollowing(nextIsFollowing);

    if (nextIsFollowing) {
      setRequestStatus("accepted");
      setIsLoading(false);
      return;
    }

    const { data: requestRow, error: requestError } = await supabase
      .from("follow_requests")
      .select("status")
      .eq("requester_id", user.id)
      .eq("target_id", trimmedTargetUserId)
      .maybeSingle();

    if (requestError) {
      console.error("[follow] check request error:", requestError.message);
      setRequestStatus("none");
      setIsLoading(false);
      return;
    }

    const safeStatus = requestRow?.status;

    if (
      safeStatus === "pending" ||
      safeStatus === "accepted" ||
      safeStatus === "rejected" ||
      safeStatus === "cancelled"
    ) {
      setRequestStatus(safeStatus);
    } else {
      setRequestStatus("none");
    }

    setIsLoading(false);
  }, [targetUserId]);

  const createDirectFollow = useCallback(
    async (requesterId: string, targetId: string): Promise<boolean> => {
      const { error } = await supabase.from("follows").insert({
        follower_id: requesterId,
        following_id: targetId,
      });

      if (error) {
        console.error("[follow] direct follow error:", error.message);
        return false;
      }

      setIsFollowing(true);
      setRequestStatus("accepted");

      telemetry.track("profile_follow_toggled", {
        targetUserId: targetId,
        action: "follow",
      });

      return true;
    },
    [],
  );

  const createFollowRequest = useCallback(
    async (requesterId: string, targetId: string): Promise<boolean> => {
      const { error } = await supabase.from("follow_requests").upsert(
        {
          requester_id: requesterId,
          target_id: targetId,
          status: "pending",
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "requester_id,target_id",
        },
      );

      if (error) {
        console.error("[follow] create request error:", error.message);
        return false;
      }

      setIsFollowing(false);
      setRequestStatus("pending");

      telemetry.track("profile_follow_toggled", {
        targetUserId: targetId,
        action: "request_follow",
      });

      return true;
    },
    [],
  );

  const cancelFollowRequest = useCallback(
    async (requesterId: string, targetId: string): Promise<boolean> => {
      const { error } = await supabase
        .from("follow_requests")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("requester_id", requesterId)
        .eq("target_id", targetId)
        .eq("status", "pending");

      if (error) {
        console.error("[follow] cancel request error:", error.message);
        return false;
      }

      setIsFollowing(false);
      setRequestStatus("cancelled");

      telemetry.track("profile_follow_toggled", {
        targetUserId: targetId,
        action: "cancel_follow_request",
      });

      return true;
    },
    [],
  );

  const unfollow = useCallback(
    async (requesterId: string, targetId: string): Promise<boolean> => {
      const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", requesterId)
        .eq("following_id", targetId);

      if (error) {
        console.error("[follow] unfollow error:", error.message);
        return false;
      }

      setIsFollowing(false);
      setRequestStatus("none");

      telemetry.track("profile_follow_toggled", {
        targetUserId: targetId,
        action: "unfollow",
      });

      return true;
    },
    [],
  );

  const toggleFollow = useCallback(async (): Promise<boolean> => {
    const trimmedTargetUserId = targetUserId?.trim();

    if (!trimmedTargetUserId || isLoading) {
      return false;
    }

    setIsLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.error("[follow] toggle getUser error:", userError.message);
      setIsLoading(false);
      return false;
    }

    if (!user || user.id === trimmedTargetUserId) {
      setIsLoading(false);
      return false;
    }

    let success = false;

    if (isFollowing) {
      success = await unfollow(user.id, trimmedTargetUserId);
      setIsLoading(false);
      return success;
    }

    if (requestStatus === "pending") {
      success = await cancelFollowRequest(user.id, trimmedTargetUserId);
      setIsLoading(false);
      return success;
    }

    if (targetIsPrivate) {
      success = await createFollowRequest(user.id, trimmedTargetUserId);
      setIsLoading(false);
      return success;
    }

    success = await createDirectFollow(user.id, trimmedTargetUserId);

    setIsLoading(false);
    return success;
  }, [
    cancelFollowRequest,
    createDirectFollow,
    createFollowRequest,
    isFollowing,
    isLoading,
    requestStatus,
    targetIsPrivate,
    targetUserId,
    unfollow,
  ]);

  useEffect(() => {
    void checkFollowState();
  }, [checkFollowState]);

  return {
    isFollowing,
    requestStatus,
    isPendingRequest: requestStatus === "pending",
    toggleFollow,
    isLoading,
    refresh: checkFollowState,
  };
}
