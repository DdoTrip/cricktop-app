import { useCallback, useState } from "react";

import { supabase } from "../lib/supabase";
import { telemetry } from "../services/telemetry";

type BlockUserResult = {
  ok: boolean;
  error?: string;
};

export function useBlockUser() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blockUser = useCallback(
    async (blockedUserId: string): Promise<BlockUserResult> => {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          throw new Error(userError.message);
        }

        if (!user) {
          throw new Error("User not authenticated");
        }

        if (user.id === blockedUserId) {
          throw new Error("You cannot block yourself");
        }

        const { error: insertError } = await supabase
          .from("user_blocks")
          .upsert(
            {
              blocker_id: user.id,
              blocked_id: blockedUserId,
            },
            {
              onConflict: "blocker_id,blocked_id",
              ignoreDuplicates: true,
            },
          );

        if (insertError) {
          throw new Error(insertError.message);
        }

        telemetry.track("user_blocked", {
          blockedUserId,
        });

        return { ok: true };
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Unable to block user";

        setError(message);

        return {
          ok: false,
          error: message,
        };
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    blockUser,
    clearError,
    loading,
    error,
  };
}
