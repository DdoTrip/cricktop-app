import { useCallback, useMemo, useState } from "react";
import { reportsStore } from "../stores";
import type { ReportItem } from "../stores";
import { telemetry } from "../services/telemetry";

export function useAdminReports() {
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const reports = useMemo<ReportItem[]>(() => {
    void version;
    return reportsStore.list();
  }, [version]);

  const openAdmin = useCallback(() => {
    telemetry.track("admin_opened", {
      area: "reports",
    });
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    setVersion((v) => v + 1);
    setLoading(false);
  }, []);

  const hide = useCallback(
    async (reportId: string): Promise<ReportItem | null> => {
      setLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const updated = reportsStore.hide(reportId);

      telemetry.track("admin_report_action", {
        action: "hide",
        reportId,
        success: Boolean(updated),
      });

      setVersion((v) => v + 1);
      setLoading(false);

      return updated;
    },
    [],
  );

  const remove = useCallback(
    async (reportId: string): Promise<ReportItem | null> => {
      setLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const updated = reportsStore.delete(reportId);

      telemetry.track("admin_report_action", {
        action: "delete",
        reportId,
        success: Boolean(updated),
      });

      setVersion((v) => v + 1);
      setLoading(false);

      return updated;
    },
    [],
  );

  return {
    reports,
    loading,
    openAdmin,
    refresh,
    hide,
    remove,
  };
}
