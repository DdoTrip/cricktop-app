export type ModerationStatus =
  | "needs_review"
  | "approved"
  | "hidden"
  | "deleted";

export type ModerationFilter = "all" | "needs_review" | "actioned";

export type ModerationSignal = {
  code:
    | "spam"
    | "hate_speech"
    | "nudity"
    | "harassment"
    | "copyright"
    | "scam"
    | "other";
  weight: number;
  label: string;
};

export type ModerationQueueItem = {
  id: string;
  videoId: string;
  score: number;
  signals: ModerationSignal[];
  status: ModerationStatus;
  createdAt: number;
};

type ListOptions = {
  filter?: ModerationFilter;
  sort?: "score_desc" | "created_desc";
};

let seeded = false;
let items: ModerationQueueItem[] = [];

function hashStringToInt(input: string): number {
  let hash = 0;

  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }

  return hash;
}

function toRange(hash: number, min: number, max: number): number {
  const span = max - min + 1;
  return min + (hash % span);
}

function buildSignals(videoId: string): ModerationSignal[] {
  const base = hashStringToInt(videoId);
  const signalsCount = toRange(base, 1, 3);

  const catalog: ModerationSignal[] = [
    { code: "spam", weight: 30, label: "Spam / misleading" },
    { code: "hate_speech", weight: 50, label: "Hate speech" },
    { code: "nudity", weight: 45, label: "Nudity" },
    { code: "harassment", weight: 40, label: "Harassment" },
    { code: "copyright", weight: 25, label: "Copyright" },
    { code: "scam", weight: 35, label: "Scam" },
    { code: "other", weight: 15, label: "Other" },
  ];

  const chosen: ModerationSignal[] = [];
  const usedIndexes = new Set<number>();

  for (let i = 0; i < signalsCount; i += 1) {
    const pickHash = hashStringToInt(`${videoId}-signal-${i}-${base}`);
    const index = toRange(pickHash, 0, catalog.length - 1);

    if (usedIndexes.has(index)) {
      continue;
    }

    usedIndexes.add(index);
    chosen.push(catalog[index]);
  }

  if (chosen.length === 0) {
    chosen.push(catalog[toRange(base, 0, catalog.length - 1)]);
  }

  return chosen;
}

function computeScore(videoId: string, signals: ModerationSignal[]): number {
  const base = hashStringToInt(`${videoId}-score`);
  const signalsSum = signals.reduce((acc, signal) => acc + signal.weight, 0);
  const noise = toRange(base, 0, 20);
  const raw = signalsSum + noise;

  return Math.max(0, Math.min(100, raw));
}

function createItem(videoId: string): ModerationQueueItem {
  const signals = buildSignals(videoId);
  const score = computeScore(videoId, signals);

  const idHash = hashStringToInt(`${videoId}-moderation-item`);
  const id = `mq_${idHash}`;
  const createdAt = 1700000000000 + toRange(idHash, 0, 7 * 24 * 60 * 60 * 1000);

  return {
    id,
    videoId,
    score,
    signals,
    status: "needs_review",
    createdAt,
  };
}

export function moderationQueueEnsureSeeded(videoIds: string[]) {
  if (seeded) return;

  items = videoIds.map((videoId) => createItem(videoId));
  items.sort((a, b) => b.score - a.score);

  seeded = true;
}

export function moderationQueueList(
  options: ListOptions = {},
): ModerationQueueItem[] {
  const filter: ModerationFilter = options.filter ?? "all";
  const sort = options.sort ?? "score_desc";

  let result = [...items];

  if (filter === "needs_review") {
    result = result.filter((item) => item.status === "needs_review");
  }

  if (filter === "actioned") {
    result = result.filter((item) => item.status !== "needs_review");
  }

  if (sort === "score_desc") {
    result.sort((a, b) => b.score - a.score);
  }

  if (sort === "created_desc") {
    result.sort((a, b) => b.createdAt - a.createdAt);
  }

  return result;
}

export function moderationQueueApprove(
  itemId: string,
): ModerationQueueItem | null {
  const index = items.findIndex((item) => item.id === itemId);
  if (index === -1) return null;

  items[index] = { ...items[index], status: "approved" };
  return items[index];
}

export function moderationQueueHide(
  itemId: string,
): ModerationQueueItem | null {
  const index = items.findIndex((item) => item.id === itemId);
  if (index === -1) return null;

  items[index] = { ...items[index], status: "hidden" };
  return items[index];
}

export function moderationQueueDelete(
  itemId: string,
): ModerationQueueItem | null {
  const index = items.findIndex((item) => item.id === itemId);
  if (index === -1) return null;

  items[index] = { ...items[index], status: "deleted" };
  return items[index];
}

export function moderationQueueResetForDevOnly() {
  seeded = false;
  items = [];
}
