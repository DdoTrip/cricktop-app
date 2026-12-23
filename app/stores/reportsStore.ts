export type ReportTargetType = "video" | "comment" | "profile";

export type ReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "sexual"
  | "violence"
  | "misinformation"
  | "other";

export type ReportStatus = "open" | "resolved";
export type ModerationState = "active" | "hidden" | "deleted";

export type ReportItem = {
  id: string;
  createdAt: number;

  targetType: ReportTargetType;
  targetId: string;

  reason: ReportReason;
  message?: string;

  reporterId: string;

  status: ReportStatus;
  moderationState: ModerationState;

  resolvedAt?: number;
};

export type CreateReportInput = {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  message?: string;
  reporterId: string;
};

type ReportsListener = () => void;

class ReportsStore {
  private reports: ReportItem[] = [];
  private sequence = 1;

  private listeners = new Set<ReportsListener>();

  private notify() {
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: ReportsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  list(): ReportItem[] {
    return [...this.reports].sort((a, b) => b.createdAt - a.createdAt);
  }

  listResolvedModerations(): Record<string, ModerationState> {
    const map: Record<string, ModerationState> = {};

    for (const r of this.reports) {
      if (r.targetType !== "video") continue;
      if (r.status !== "resolved") continue;

      const prev = map[r.targetId];

      if (
        !prev ||
        r.moderationState === "deleted" ||
        (r.moderationState === "hidden" && prev !== "deleted")
      ) {
        map[r.targetId] = r.moderationState;
      }
    }

    return map;
  }

  getModerationStateForVideo(videoId: string): ModerationState {
    return this.listResolvedModerations()[videoId] ?? "active";
  }

  applyModerationForVideo(
    videoId: string,
    moderationState: Exclude<ModerationState, "active">,
  ): ReportItem {
    const now = Date.now();

    this.reports = this.reports.filter(
      (r) =>
        !(
          r.targetType === "video" &&
          r.targetId === videoId &&
          r.reporterId === "system"
        ),
    );

    const report: ReportItem = {
      id: `auto_moderation_${this.sequence++}`,
      createdAt: now,
      targetType: "video",
      targetId: videoId,
      reason: "other",
      reporterId: "system",
      status: "resolved",
      moderationState,
      resolvedAt: now,
    };

    this.reports.unshift(report);
    this.notify();

    return report;
  }

  create(input: CreateReportInput): ReportItem {
    const now = Date.now();
    const id = `report_${this.sequence++}`;

    const report: ReportItem = {
      id,
      createdAt: now,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      message: input.message,
      reporterId: input.reporterId,
      status: "open",
      moderationState: "active",
    };

    this.reports.unshift(report);
    this.notify();

    return report;
  }

  hide(reportId: string): ReportItem | null {
    const index = this.reports.findIndex((r) => r.id === reportId);
    if (index === -1) return null;

    const updated: ReportItem = {
      ...this.reports[index],
      status: "resolved",
      moderationState: "hidden",
      resolvedAt: Date.now(),
    };

    this.reports[index] = updated;
    this.notify();

    return updated;
  }

  delete(reportId: string): ReportItem | null {
    const index = this.reports.findIndex((r) => r.id === reportId);
    if (index === -1) return null;

    const updated: ReportItem = {
      ...this.reports[index],
      status: "resolved",
      moderationState: "deleted",
      resolvedAt: Date.now(),
    };

    this.reports[index] = updated;
    this.notify();

    return updated;
  }

  clear() {
    this.reports = [];
    this.sequence = 1;
    this.notify();
  }
}

export const reportsStore = new ReportsStore();
