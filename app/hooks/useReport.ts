import { useCallback, useState } from "react";
import type { ReportReason, ReportTargetType } from "../stores";
import { telemetry } from "../services/telemetry";
import { supabase } from "../lib/supabase";

type UseReportParams = {
  reporterId?: string;
};

type SubmitReportParams = {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  message?: string;
};

export type CreatedReport = {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  reason: string;
  message: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

export function useReport(_params?: UseReportParams) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback((targetType: ReportTargetType, targetId: string) => {
    telemetry.track("report_opened", {
      targetType,
      targetId,
    });
  }, []);

  const submit = useCallback(
    async (params: SubmitReportParams): Promise<CreatedReport | null> => {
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

        const { data, error: insertError } = await supabase
          .from("reports")
          .insert({
            reporter_id: user.id,
            target_type: params.targetType,
            target_id: params.targetId,
            reason: params.reason,
            message: params.message?.trim() || null,
            status: "pending",
          })
          .select(
            `
            id,
            reporter_id,
            target_type,
            target_id,
            reason,
            message,
            status,
            created_at,
            updated_at
            `,
          )
          .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        const created = data as CreatedReport;

        telemetry.track("report_submitted", {
          reportId: created.id,
          targetType: created.target_type,
          targetId: created.target_id,
          reason: created.reason,
        });

        return created;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Unknown report error";

        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const refresh = useCallback(async () => {
    setError(null);
  }, []);

  return {
    open,
    submit,
    refresh,
    loading,
    error,
  };
}
