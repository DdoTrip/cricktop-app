import { supabase } from "../lib/supabase";

export type ActivityKind = "like" | "comment" | "comment_like";

export type ActivityReadStateTab =
  | "likes"
  | "comments"
  | "tags"
  | "follow_requests";

export type ActivityReadStates = Record<ActivityReadStateTab, string | null>;

export type ActivityActor = {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
};

export type ActivityPost = {
  id: string;
  caption: string | null;
  thumbnail_url: string | null;
  video_url: string | null;
};

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  actor: ActivityActor | null;
  post: ActivityPost | null;
  created_at: string;
  text: string;
};

type PostRow = {
  id: string;
  caption: string | null;
  thumbnail_url: string | null;
  video_url: string | null;
};

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type LikeRow = {
  id: string;
  video_id: string;
  user_id: string;
  created_at: string;
};

type CommentRow = {
  id: string;
  video_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type CommentLikeRow = {
  id: string;
  comment_id: string;
  user_id: string;
  created_at: string | null;
};

type ActivityReadStateRow = {
  tab: ActivityReadStateTab;
  last_seen_at: string;
};

const EMPTY_READ_STATES: ActivityReadStates = {
  likes: null,
  comments: null,
  tags: null,
  follow_requests: null,
};

function mapProfile(profile: ProfileRow | undefined): ActivityActor | null {
  if (!profile) {
    return null;
  }

  return {
    id: profile.id,
    username: profile.username ?? "user",
    full_name: profile.full_name ?? null,
    avatar_url: profile.avatar_url ?? null,
  };
}

function mapPost(post: PostRow | undefined): ActivityPost | null {
  if (!post) {
    return null;
  }

  return {
    id: post.id,
    caption: post.caption ?? null,
    thumbnail_url: post.thumbnail_url ?? null,
    video_url: post.video_url ?? null,
  };
}

function sortActivityByDate(items: ActivityItem[]): ActivityItem[] {
  return [...items].sort((left, right) => {
    const leftTime = new Date(left.created_at).getTime();
    const rightTime = new Date(right.created_at).getTime();

    return rightTime - leftTime;
  });
}

export function isActivityNewerThanLastSeen(
  createdAt: string,
  lastSeenAt: string | null,
): boolean {
  if (!lastSeenAt) {
    return true;
  }

  const createdTime = new Date(createdAt).getTime();
  const lastSeenTime = new Date(lastSeenAt).getTime();

  if (Number.isNaN(createdTime) || Number.isNaN(lastSeenTime)) {
    return false;
  }

  return createdTime > lastSeenTime;
}

export async function getMyActivityReadStates(): Promise<ActivityReadStates> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[activity] getMyActivityReadStates getUser error:",
      userError.message,
    );
    return EMPTY_READ_STATES;
  }

  if (!user) {
    return EMPTY_READ_STATES;
  }

  const { data, error } = await supabase
    .from("activity_read_states")
    .select("tab, last_seen_at")
    .eq("user_id", user.id);

  if (error) {
    console.error("[activity] read states error:", error.message);
    return EMPTY_READ_STATES;
  }

  const nextReadStates: ActivityReadStates = {
    ...EMPTY_READ_STATES,
  };

  ((data ?? []) as ActivityReadStateRow[]).forEach((row) => {
    nextReadStates[row.tab] = row.last_seen_at;
  });

  return nextReadStates;
}

export async function markActivityTabAsRead(
  tab: ActivityReadStateTab,
): Promise<void> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[activity] markActivityTabAsRead getUser error:",
      userError.message,
    );
    return;
  }

  if (!user) {
    return;
  }

  const now = new Date().toISOString();

  const { error } = await supabase.from("activity_read_states").upsert(
    {
      user_id: user.id,
      tab,
      last_seen_at: now,
      updated_at: now,
    },
    {
      onConflict: "user_id,tab",
    },
  );

  if (error) {
    console.error("[activity] mark tab read error:", error.message);
  }
}

async function listMyPostLikesActivityItems(userId: string) {
  const { data: postRows, error: postsError } = await supabase
    .from("posts")
    .select("id, caption, thumbnail_url, video_url")
    .eq("user_id", userId);

  if (postsError) {
    console.error("[activity] likes posts error:", postsError.message);
    return [];
  }

  const posts = (postRows ?? []) as PostRow[];
  const postIds = posts.map((post) => post.id);

  if (postIds.length === 0) {
    return [];
  }

  const { data: likeRows, error: likesError } = await supabase
    .from("likes")
    .select("id, video_id, user_id, created_at")
    .in("video_id", postIds)
    .neq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (likesError) {
    console.error("[activity] likes error:", likesError.message);
    return [];
  }

  const likes = (likeRows ?? []) as LikeRow[];

  if (likes.length === 0) {
    return [];
  }

  const actorIds = [...new Set(likes.map((like) => like.user_id))];

  const { data: profileRows, error: profilesError } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url")
    .in("id", actorIds);

  if (profilesError) {
    console.error("[activity] likes profiles error:", profilesError.message);
  }

  const profilesById = new Map(
    ((profileRows ?? []) as ProfileRow[]).map((profile) => [
      profile.id,
      profile,
    ]),
  );

  const postsById = new Map(posts.map((post) => [post.id, post]));

  return likes.map((like): ActivityItem => {
    const actor = mapProfile(profilesById.get(like.user_id));
    const post = mapPost(postsById.get(like.video_id));
    const actorName = actor?.full_name || actor?.username || "Someone";

    return {
      id: `like-${like.id}`,
      kind: "like",
      actor,
      post,
      created_at: like.created_at,
      text: `${actorName} liked your post`,
    };
  });
}

async function listMyCommentLikesActivityItems(userId: string) {
  const { data: commentRows, error: commentsError } = await supabase
    .from("comments")
    .select("id, video_id, user_id, content, created_at")
    .eq("user_id", userId);

  if (commentsError) {
    console.error(
      "[activity] own comments for comment likes error:",
      commentsError.message,
    );
    return [];
  }

  const comments = (commentRows ?? []) as CommentRow[];
  const commentIds = comments.map((comment) => comment.id);

  if (commentIds.length === 0) {
    return [];
  }

  const { data: commentLikeRows, error: commentLikesError } = await supabase
    .from("comment_likes")
    .select("id, comment_id, user_id, created_at")
    .in("comment_id", commentIds)
    .neq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (commentLikesError) {
    console.error("[activity] comment likes error:", commentLikesError.message);
    return [];
  }

  const commentLikes = (commentLikeRows ?? []) as CommentLikeRow[];

  if (commentLikes.length === 0) {
    return [];
  }

  const actorIds = [...new Set(commentLikes.map((like) => like.user_id))];
  const postIds = [...new Set(comments.map((comment) => comment.video_id))];

  const [{ data: profileRows, error: profilesError }, { data: postRows }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .in("id", actorIds),
      supabase
        .from("posts")
        .select("id, caption, thumbnail_url, video_url")
        .in("id", postIds),
    ]);

  if (profilesError) {
    console.error(
      "[activity] comment likes profiles error:",
      profilesError.message,
    );
  }

  const profilesById = new Map(
    ((profileRows ?? []) as ProfileRow[]).map((profile) => [
      profile.id,
      profile,
    ]),
  );

  const postsById = new Map(
    ((postRows ?? []) as PostRow[]).map((post) => [post.id, post]),
  );

  const commentsById = new Map(
    comments.map((comment) => [comment.id, comment]),
  );

  return commentLikes.map((like): ActivityItem => {
    const actor = mapProfile(profilesById.get(like.user_id));
    const comment = commentsById.get(like.comment_id);
    const post = comment ? mapPost(postsById.get(comment.video_id)) : null;
    const actorName = actor?.full_name || actor?.username || "Someone";
    const commentPreview = comment?.content?.trim() || "your comment";

    return {
      id: `comment-like-${like.id}`,
      kind: "comment_like",
      actor,
      post,
      created_at:
        like.created_at ?? comment?.created_at ?? new Date().toISOString(),
      text: `${actorName} liked your comment: ${commentPreview}`,
    };
  });
}

export async function listMyPostLikesActivity(): Promise<ActivityItem[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[activity] listMyPostLikesActivity getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) {
    return [];
  }

  const [postLikes, commentLikes] = await Promise.all([
    listMyPostLikesActivityItems(user.id),
    listMyCommentLikesActivityItems(user.id),
  ]);

  return sortActivityByDate([...postLikes, ...commentLikes]).slice(0, 50);
}

export async function listMyPostCommentsActivity(): Promise<ActivityItem[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[activity] listMyPostCommentsActivity getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) {
    return [];
  }

  const { data: postRows, error: postsError } = await supabase
    .from("posts")
    .select("id, caption, thumbnail_url, video_url")
    .eq("user_id", user.id);

  if (postsError) {
    console.error("[activity] comments posts error:", postsError.message);
    return [];
  }

  const posts = (postRows ?? []) as PostRow[];
  const postIds = posts.map((post) => post.id);

  if (postIds.length === 0) {
    return [];
  }

  const { data: commentRows, error: commentsError } = await supabase
    .from("comments")
    .select("id, video_id, user_id, content, created_at")
    .in("video_id", postIds)
    .neq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (commentsError) {
    console.error("[activity] comments error:", commentsError.message);
    return [];
  }

  const comments = (commentRows ?? []) as CommentRow[];

  if (comments.length === 0) {
    return [];
  }

  const actorIds = [...new Set(comments.map((comment) => comment.user_id))];

  const { data: profileRows, error: profilesError } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url")
    .in("id", actorIds);

  if (profilesError) {
    console.error("[activity] comments profiles error:", profilesError.message);
  }

  const profilesById = new Map(
    ((profileRows ?? []) as ProfileRow[]).map((profile) => [
      profile.id,
      profile,
    ]),
  );

  const postsById = new Map(posts.map((post) => [post.id, post]));

  return comments.map((comment) => {
    const actor = mapProfile(profilesById.get(comment.user_id));
    const post = mapPost(postsById.get(comment.video_id));
    const actorName = actor?.full_name || actor?.username || "Someone";

    return {
      id: `comment-${comment.id}`,
      kind: "comment",
      actor,
      post,
      created_at: comment.created_at,
      text: `${actorName} commented: ${comment.content}`,
    };
  });
}
