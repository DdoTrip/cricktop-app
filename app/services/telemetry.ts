export type TelemetryEventName =
  // App lifecycle (UX)
  | "app_foregrounded"
  | "app_backgrounded"

  // Feed screen lifecycle
  | "feed_screen_focused"
  | "feed_screen_blurred"
  | "feed_active_index_changed"

  // Feed moderation / UX
  | "feed_load_started"
  | "feed_load_finished"
  | "feed_loaded_ready"
  | "feed_tab_changed"
  | "feed_ux_state_shown"
  | "feed_item_auto_skipped_due_to_moderation"

  // Video playback
  | "video_play"
  | "video_pause"
  | "video_end"
  | "video_error"
  | "video_status"

  // Playback UX (visibility / focus)
  | "playback_resumed_due_to_visibility"
  | "playback_paused_due_to_visibility"

  // Feed -> Comments
  | "feed_comments_opened"
  | "feed_comments_closed"

  // Comments
  | "comments_page_loaded"
  | "comments_refreshed"
  | "comments_page_loaded_more"
  | "comment_submitted"
  | "comments_closed"

  // Comment interactions
  | "comment_liked"
  | "comment_unliked"
  | "comments_empty_state_shown"

  // Profile
  | "profile_opened"
  | "profile_follow_toggled"
  | "user_blocked"

  // Reporting
  | "report_opened"
  | "report_submitted"

  // Likes
  | "like_added"
  | "like_removed"

  // Admin / Moderation
  | "admin_opened"
  | "admin_report_action"
  | "admin_moderation_opened"
  | "admin_moderation_action";

export type TelemetryEventPayloads = {
  feed_load_started: {
    reason: "initial" | "tab_switch";
  };

  feed_load_finished: {
    reason: "initial" | "tab_switch";
  };

  feed_loaded_ready: {
    reason: "initial" | "tab_switch";
  };

  feed_tab_changed: {
    from: "foryou" | "following" | "favorites";
    to: "foryou" | "following" | "favorites";
  };

  feed_ux_state_shown: {
    variant: "deleted" | "hidden" | "empty";
  };

  feed_comments_opened: {
    videoId: string;
  };

  feed_comments_closed: {
    videoId: string;
  };

  comments_page_loaded: {
    videoId: string;
    count: number;
  };

  comments_page_loaded_more: {
    videoId: string;
    count: number;
  };

  comments_refreshed: {
    videoId: string;
    count: number;
  };

  comment_submitted: {
    videoId: string;
    length: number;
  };

  comments_closed: {
    videoId: string;
  };

  comment_liked: {
    commentId: string;
  };

  comment_unliked: {
    commentId: string;
  };

  comments_empty_state_shown: {
    videoId: string;
  };

  profile_follow_toggled: {
    targetUserId: string;
    action: "follow" | "unfollow" | "request_follow" | "cancel_follow_request";
  };

  user_blocked: {
    blockedUserId: string;
  };

  [key: string]: Record<string, unknown> | undefined;
};

export type TelemetryEvent<K extends TelemetryEventName = TelemetryEventName> =
  {
    name: K;
    ts: number;
    payload?: TelemetryEventPayloads[K];
  };

type TelemetryConfig = {
  enabled: boolean;
  maxBufferSize: number;
};

const DEFAULT_CONFIG: TelemetryConfig = {
  enabled: __DEV__,
  maxBufferSize: 100,
};

class TelemetryService {
  private config: TelemetryConfig;
  private buffer: TelemetryEvent[] = [];

  constructor(config: TelemetryConfig) {
    this.config = config;
  }

  track<K extends TelemetryEventName>(
    name: K,
    payload?: TelemetryEventPayloads[K],
  ) {
    if (!this.config.enabled) return;

    const event: TelemetryEvent<K> = {
      name,
      ts: Date.now(),
      payload,
    };

    this.buffer.push(event);

    if (this.buffer.length > this.config.maxBufferSize) {
      this.buffer.shift();
    }
  }

  getBuffer(): TelemetryEvent[] {
    return [...this.buffer];
  }

  clear() {
    this.buffer = [];
  }

  setEnabled(enabled: boolean) {
    this.config.enabled = enabled;
  }
}

export const telemetry = new TelemetryService(DEFAULT_CONFIG);
