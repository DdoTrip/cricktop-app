import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { getMuxPlaybackUrl } from "./mux";

export type SearchProfileItem = {
  id: string;
  username: string;
  avatar_url: string | null;
  is_following: boolean;
};

export type MyProfile = {
  id: string;
  email: string | null;
  username: string;
  avatar_url: string | null;
  full_name: string | null;
  bio: string | null;
  phone_country_code: string | null;
  phone_number: string | null;
  pronouns: string | null;
  updated_at: string | null;
};

export type MyProfileStats = {
  posts: number;
  followers: number;
  following: number;
  likes: number;
};

export type ProfilePlaybackSource =
  | "mux_url"
  | "mux_id"
  | "fallback"
  | "placeholder";

export type MyProfilePost = {
  id: string;
  caption: string | null;
  video_url: string;
  thumbnail_url: string | null;
  mux_playback_id: string | null;
  mux_playback_url: string | null;
  mux_status: string | null;
  like_count: number;
  playback_source: ProfilePlaybackSource;
};

export type MyProfileData = {
  profile: MyProfile;
  stats: MyProfileStats;
  posts: MyProfilePost[];
  saved_posts: MyProfilePost[];
};

export type PublicProfile = {
  id: string;
  username: string;
  avatar_url: string | null;
  full_name: string | null;
  bio: string | null;
  is_private: boolean;
};

export type PublicProfileData = {
  profile: PublicProfile;
  stats: MyProfileStats;
  posts: MyProfilePost[];
  relationship: {
    is_own_profile: boolean;
    is_following: boolean;
    can_view_posts: boolean;
  };
};

export type EditableProfileData = {
  id: string;
  email: string;
  username: string;
  avatar_url: string | null;
  full_name: string;
  bio: string;
  phone_country_code: string;
  phone_number: string;
  pronouns: string;
};

export type UpdateMyProfileInput = {
  email: string;
  username: string;
  full_name: string;
  bio: string;
  phone_country_code: string;
  phone_number: string;
  pronouns: string;
  avatar_url?: string | null;
};

export type UpdateMyProfileResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      field?: "username" | "email" | "general";
      message: string;
    };

export type UploadMyAvatarResult =
  | {
      ok: true;
      publicUrl: string;
      storagePath: string;
    }
  | {
      ok: false;
      message: string;
    };

export type SavePostResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      message: string;
    };

export type DeletePostResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      message: string;
    };

type ProfileRow = {
  id: string;
  email: string | null;
  username: string | null;
  avatar_url: string | null;
  full_name: string | null;
  bio: string | null;
  phone_country_code: string | null;
  phone_number: string | null;
  pronouns: string | null;
  is_private: boolean | null;
  updated_at: string | null;
};

type PostRow = {
  id: string;
  caption: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  mux_playback_id: string | null;
  mux_playback_url: string | null;
  mux_status: string | null;
  likes?: { count: number | null }[];
};

type SafePlayback = {
  url: string;
  source: ProfilePlaybackSource;
};

type SavedPostRow = {
  post_id: string;
  created_at: string;
};

const EMPTY_VIDEO_URL = "";

function buildFallbackUsername(user: User): string {
  const fullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "";

  const normalizedFullName = fullName.replace(/\s+/g, "").toLowerCase().trim();

  if (normalizedFullName.length > 0) {
    return normalizedFullName;
  }

  const emailPrefix = user.email?.split("@")[0]?.trim().toLowerCase();

  if (emailPrefix) {
    return emailPrefix;
  }

  return `user_${user.id.slice(0, 6)}`;
}

function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function normalizeUsernameLookup(value: string): string {
  return normalizeUsername(value.replace(/^@+/, ""));
}

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  const cleaned = value?.trim() ?? "";
  return cleaned.length > 0 ? cleaned : null;
}

function mapProfileRowToEditableProfile(
  user: User,
  profileRow: ProfileRow,
): EditableProfileData {
  return {
    id: profileRow.id,
    email: (user.email ?? profileRow.email ?? "").trim(),
    username: profileRow.username ?? buildFallbackUsername(user),
    avatar_url: profileRow.avatar_url ?? null,
    full_name: profileRow.full_name ?? "",
    bio: profileRow.bio ?? "",
    phone_country_code: profileRow.phone_country_code ?? "+00",
    phone_number: profileRow.phone_number ?? "",
    pronouns: profileRow.pronouns ?? "",
  };
}

function getFileExtensionFromUri(uri: string): string {
  const cleanedUri = uri.split("?")[0] ?? uri;
  const segments = cleanedUri.split(".");
  const extension = segments[segments.length - 1]?.trim().toLowerCase();

  if (!extension || extension.includes("/")) {
    return "jpg";
  }

  if (extension === "jpeg" || extension === "jpg") {
    return "jpg";
  }

  if (extension === "png") {
    return "png";
  }

  if (extension === "webp") {
    return "webp";
  }

  if (extension === "heic") {
    return "heic";
  }

  return "jpg";
}

function getMimeTypeFromExtension(extension: string): string {
  if (extension === "png") {
    return "image/png";
  }

  if (extension === "webp") {
    return "image/webp";
  }

  if (extension === "heic") {
    return "image/heic";
  }

  return "image/jpeg";
}

function canRenderRemoteVideo(value: string | null | undefined): boolean {
  if (!value) return false;

  const trimmedValue = value.trim();

  if (!trimmedValue) return false;

  return (
    trimmedValue.startsWith("http://") || trimmedValue.startsWith("https://")
  );
}

function getSafePlayback(post: PostRow): SafePlayback {
  const muxPlaybackUrl = post.mux_playback_url?.trim() ?? "";

  if (canRenderRemoteVideo(muxPlaybackUrl)) {
    return {
      url: muxPlaybackUrl,
      source: "mux_url",
    };
  }

  const generatedMuxPlaybackUrl = getMuxPlaybackUrl(post.mux_playback_id) ?? "";

  if (canRenderRemoteVideo(generatedMuxPlaybackUrl)) {
    return {
      url: generatedMuxPlaybackUrl,
      source: "mux_id",
    };
  }

  const fallbackVideoUrl = post.video_url?.trim() ?? "";

  if (canRenderRemoteVideo(fallbackVideoUrl)) {
    return {
      url: fallbackVideoUrl,
      source: "fallback",
    };
  }

  return {
    url: EMPTY_VIDEO_URL,
    source: "placeholder",
  };
}

function mapPostRowToProfilePost(post: PostRow): MyProfilePost {
  const playback = getSafePlayback(post);

  return {
    id: post.id,
    caption: post.caption ?? null,
    video_url: playback.url,
    thumbnail_url: post.thumbnail_url ?? null,
    mux_playback_id: post.mux_playback_id ?? null,
    mux_playback_url: post.mux_playback_url ?? null,
    mux_status: post.mux_status ?? null,
    like_count: post.likes?.[0]?.count ?? 0,
    playback_source: playback.source,
  };
}

/**
 * Garantiza que el perfil del usuario autenticado exista.
 * Idempotente: si ya existe, no hace nada.
 */
export async function ensureProfileExists() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] getUser error:", userError.message);
    return;
  }

  if (!user) return;

  const { data: existingProfile, error: selectError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (selectError) {
    console.error("[profile] select error:", selectError.message);
    return;
  }

  if (!existingProfile) {
    const username = buildFallbackUsername(user);

    const { error: insertError } = await supabase.from("profiles").insert({
      id: user.id,
      email: user.email,
      username,
      avatar_url: null,
      full_name:
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim() || null
          : null,
      bio: null,
      phone_country_code: null,
      phone_number: null,
      pronouns: null,
    });

    if (insertError) {
      console.error("[profile] insert error:", insertError.message);
    }
  }
}

/**
 * Sube un avatar al bucket "avatars" y devuelve la URL pública.
 * Recibe una URI local del dispositivo (file://...) y la convierte a ArrayBuffer.
 */
export async function uploadMyAvatar(
  localUri: string,
): Promise<UploadMyAvatarResult> {
  const trimmedUri = localUri.trim();

  if (!trimmedUri) {
    return {
      ok: false,
      message: "Avatar image URI is required",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] uploadMyAvatar getUser error:", userError.message);

    return {
      ok: false,
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      message: "User not authenticated",
    };
  }

  await ensureProfileExists();

  const extension = getFileExtensionFromUri(trimmedUri);
  const mimeType = getMimeTypeFromExtension(extension);
  const storagePath = `${user.id}/${Date.now()}.${extension}`;

  const response = await fetch(trimmedUri);
  const arrayBuffer = await response.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(storagePath, arrayBuffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    console.error(
      "[profile] uploadMyAvatar upload error:",
      uploadError.message,
    );

    return {
      ok: false,
      message: uploadError.message,
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("avatars").getPublicUrl(storagePath);

  if (!publicUrl) {
    return {
      ok: false,
      message: "Failed to generate public avatar URL",
    };
  }

  return {
    ok: true,
    publicUrl,
    storagePath,
  };
}

/**
 * Busca perfiles por username o full_name.
 * También devuelve si el usuario autenticado ya sigue cada perfil.
 */
export async function searchProfiles(
  query: string,
): Promise<SearchProfileItem[]> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) return [];

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .or(`username.ilike.%${trimmedQuery}%,full_name.ilike.%${trimmedQuery}%`)
    .limit(20);

  if (error) {
    console.error("[profile] searchProfiles error:", error.message);
    return [];
  }

  const profiles = (
    (data ?? []) as {
      id: string;
      username: string | null;
      avatar_url: string | null;
    }[]
  ).map((profile) => ({
    id: profile.id,
    username: profile.username ?? "user",
    avatar_url: profile.avatar_url ?? null,
    is_following: false,
  }));

  if (profiles.length === 0) {
    return [];
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] searchProfiles getUser error:", userError.message);
    return profiles;
  }

  if (!user) {
    return profiles;
  }

  const profileIds = profiles
    .filter((profile) => profile.id !== user.id)
    .map((profile) => profile.id);

  if (profileIds.length === 0) {
    return profiles;
  }

  const { data: followRows, error: followError } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", user.id)
    .in("following_id", profileIds);

  if (followError) {
    console.error(
      "[profile] searchProfiles follows error:",
      followError.message,
    );
    return profiles;
  }

  const followedIds = new Set(
    ((followRows ?? []) as { following_id: string }[]).map(
      (row) => row.following_id,
    ),
  );

  return profiles.map((profile) => ({
    ...profile,
    is_following: followedIds.has(profile.id),
  }));
}

/**
 * Devuelve los posts guardados del usuario autenticado.
 */
export async function getMySavedPosts(): Promise<MyProfilePost[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[profile] getMySavedPosts getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) return [];

  const { data: savedRows, error: savedError } = await supabase
    .from("saved_posts")
    .select("post_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (savedError) {
    console.error(
      "[profile] getMySavedPosts saved rows error:",
      savedError.message,
    );
    return [];
  }

  const typedSavedRows = (savedRows ?? []) as SavedPostRow[];

  if (typedSavedRows.length === 0) {
    return [];
  }

  const savedPostIds = typedSavedRows.map((row) => row.post_id);

  const { data: postsRows, error: postsError } = await supabase
    .from("posts")
    .select(
      `
      id,
      caption,
      video_url,
      thumbnail_url,
      mux_playback_id,
      mux_playback_url,
      mux_status,
      likes(count)
      `,
    )
    .in("id", savedPostIds);

  if (postsError) {
    console.error("[profile] getMySavedPosts posts error:", postsError.message);
    return [];
  }

  const postsById = new Map(
    ((postsRows ?? []) as PostRow[]).map((post) => [post.id, post]),
  );

  return savedPostIds
    .map((postId) => postsById.get(postId))
    .filter((post): post is PostRow => Boolean(post))
    .map(mapPostRowToProfilePost);
}

/**
 * Comprueba si el usuario autenticado ha guardado un post concreto.
 */
export async function isPostSaved(postId: string): Promise<boolean> {
  const trimmedPostId = postId.trim();

  if (!trimmedPostId) return false;

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] isPostSaved getUser error:", userError.message);
    return false;
  }

  if (!user) return false;

  const { data, error } = await supabase
    .from("saved_posts")
    .select("id")
    .eq("user_id", user.id)
    .eq("post_id", trimmedPostId)
    .maybeSingle();

  if (error) {
    console.error("[profile] isPostSaved error:", error.message);
    return false;
  }

  return Boolean(data);
}

/**
 * Guarda un post para el usuario autenticado.
 */
export async function savePost(postId: string): Promise<SavePostResult> {
  const trimmedPostId = postId.trim();

  if (!trimmedPostId) {
    return {
      ok: false,
      message: "Post id is required",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] savePost getUser error:", userError.message);
    return {
      ok: false,
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      message: "User not authenticated",
    };
  }

  const alreadySaved = await isPostSaved(trimmedPostId);

  if (alreadySaved) {
    return {
      ok: true,
    };
  }

  const { error } = await supabase.from("saved_posts").insert({
    user_id: user.id,
    post_id: trimmedPostId,
  });

  if (error) {
    console.error("[profile] savePost error:", error.message);
    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
  };
}

/**
 * Elimina un post guardado del usuario autenticado.
 */
export async function unsavePost(postId: string): Promise<SavePostResult> {
  const trimmedPostId = postId.trim();

  if (!trimmedPostId) {
    return {
      ok: false,
      message: "Post id is required",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] unsavePost getUser error:", userError.message);
    return {
      ok: false,
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      message: "User not authenticated",
    };
  }

  const { error } = await supabase
    .from("saved_posts")
    .delete()
    .eq("user_id", user.id)
    .eq("post_id", trimmedPostId);

  if (error) {
    console.error("[profile] unsavePost error:", error.message);
    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
  };
}

/**
 * Alterna guardado / desguardado para un post.
 */
export async function toggleSavedPost(postId: string): Promise<SavePostResult> {
  const alreadySaved = await isPostSaved(postId);

  if (alreadySaved) {
    return unsavePost(postId);
  }

  return savePost(postId);
}

/**
 * Elimina un post propio del usuario autenticado.
 * De momento elimina la fila de public.posts.
 * La limpieza del archivo en Storage se hará en un paso aparte.
 */
export async function deleteMyPost(postId: string): Promise<DeletePostResult> {
  const trimmedPostId = postId.trim();

  if (!trimmedPostId) {
    return {
      ok: false,
      message: "Post id is required",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] deleteMyPost getUser error:", userError.message);

    return {
      ok: false,
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      message: "User not authenticated",
    };
  }

  const { error } = await supabase
    .from("posts")
    .delete()
    .eq("id", trimmedPostId)
    .eq("user_id", user.id);

  if (error) {
    console.error("[profile] deleteMyPost error:", error.message);

    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
  };
}

/**
 * Obtiene un perfil público real por username.
 * Respeta privacidad básica:
 * - Si el perfil es público, devuelve posts.
 * - Si es privado y el viewer lo sigue, devuelve posts.
 * - Si es privado y el viewer NO lo sigue, oculta posts.
 * - Si es el propio perfil, siempre devuelve posts.
 */
export async function getProfileByUsername(
  username: string,
): Promise<PublicProfileData | null> {
  const normalizedUsername = normalizeUsernameLookup(username);

  if (!normalizedUsername) {
    return null;
  }

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, full_name, bio, is_private")
    .ilike("username", normalizedUsername)
    .maybeSingle();

  if (profileError) {
    console.error(
      "[profile] getProfileByUsername profile error:",
      profileError.message,
    );
    return null;
  }

  if (!profileRow) {
    console.error("[profile] getProfileByUsername profile not found");
    return null;
  }

  const typedProfileRow = profileRow as Pick<
    ProfileRow,
    "id" | "username" | "avatar_url" | "full_name" | "bio" | "is_private"
  >;

  const profileId = typedProfileRow.id;
  const isPrivate = Boolean(typedProfileRow.is_private);

  const {
    data: { user: viewer },
    error: viewerError,
  } = await supabase.auth.getUser();

  if (viewerError) {
    console.error(
      "[profile] getProfileByUsername viewer error:",
      viewerError.message,
    );
  }

  const viewerId = viewer?.id ?? null;
  const isOwnProfile = viewerId === profileId;

  let isFollowing = false;

  if (viewerId && !isOwnProfile) {
    const { data: followRow, error: followError } = await supabase
      .from("follows")
      .select("id")
      .eq("follower_id", viewerId)
      .eq("following_id", profileId)
      .maybeSingle();

    if (followError) {
      console.error(
        "[profile] getProfileByUsername follow status error:",
        followError.message,
      );
    }

    isFollowing = Boolean(followRow);
  }

  const canViewPosts = !isPrivate || isOwnProfile || isFollowing;

  const { count: followersCount, error: followersError } = await supabase
    .from("follows")
    .select("*", { count: "exact", head: true })
    .eq("following_id", profileId);

  if (followersError) {
    console.error(
      "[profile] getProfileByUsername followers error:",
      followersError.message,
    );
  }

  const { count: followingCount, error: followingError } = await supabase
    .from("follows")
    .select("*", { count: "exact", head: true })
    .eq("follower_id", profileId);

  if (followingError) {
    console.error(
      "[profile] getProfileByUsername following error:",
      followingError.message,
    );
  }

  const { count: postsCount, error: postsCountError } = await supabase
    .from("posts")
    .select("*", { count: "exact", head: true })
    .eq("user_id", profileId);

  if (postsCountError) {
    console.error(
      "[profile] getProfileByUsername posts count error:",
      postsCountError.message,
    );
  }

  let posts: MyProfilePost[] = [];
  let likesCount = 0;

  if (canViewPosts) {
    const { data: postsRows, error: postsError } = await supabase
      .from("posts")
      .select(
        `
        id,
        caption,
        video_url,
        thumbnail_url,
        mux_playback_id,
        mux_playback_url,
        mux_status,
        likes(count)
        `,
      )
      .eq("user_id", profileId)
      .order("created_at", { ascending: false });

    if (postsError) {
      console.error(
        "[profile] getProfileByUsername posts error:",
        postsError.message,
      );
      return null;
    }

    const safePostsRows = (postsRows ?? []) as PostRow[];

    posts = safePostsRows.map(mapPostRowToProfilePost);

    likesCount = safePostsRows.reduce((total, post) => {
      return total + (post.likes?.[0]?.count ?? 0);
    }, 0);
  }

  return {
    profile: {
      id: typedProfileRow.id,
      username: typedProfileRow.username ?? normalizedUsername,
      avatar_url: typedProfileRow.avatar_url ?? null,
      full_name: typedProfileRow.full_name ?? null,
      bio: typedProfileRow.bio ?? null,
      is_private: isPrivate,
    },
    stats: {
      posts: postsCount ?? posts.length,
      followers: followersCount ?? 0,
      following: followingCount ?? 0,
      likes: likesCount,
    },
    posts,
    relationship: {
      is_own_profile: isOwnProfile,
      is_following: isFollowing,
      can_view_posts: canViewPosts,
    },
  };
}

/**
 * Obtiene los datos reales del perfil propio:
 * - fila de profiles
 * - stats
 * - posts del usuario autenticado
 * - posts guardados del usuario autenticado
 */
export async function getMyProfileData(): Promise<MyProfileData | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[profile] getUser error:", userError.message);
    return null;
  }

  if (!user) return null;

  await ensureProfileExists();

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      `
      id,
      email,
      username,
      avatar_url,
      full_name,
      bio,
      phone_country_code,
      phone_number,
      pronouns,
      updated_at
      `,
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "[profile] getMyProfileData profile error:",
      profileError.message,
    );
    return null;
  }

  if (!profileRow) {
    console.error("[profile] getMyProfileData profile not found");
    return null;
  }

  const typedProfileRow = profileRow as ProfileRow;

  const { count: followersCount, error: followersError } = await supabase
    .from("follows")
    .select("*", { count: "exact", head: true })
    .eq("following_id", user.id);

  if (followersError) {
    console.error("[profile] followers count error:", followersError.message);
  }

  const { count: followingCount, error: followingError } = await supabase
    .from("follows")
    .select("*", { count: "exact", head: true })
    .eq("follower_id", user.id);

  if (followingError) {
    console.error("[profile] following count error:", followingError.message);
  }

  const { data: postsRows, error: postsError } = await supabase
    .from("posts")
    .select(
      `
      id,
      caption,
      video_url,
      thumbnail_url,
      mux_playback_id,
      mux_playback_url,
      mux_status,
      likes(count)
      `,
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (postsError) {
    console.error("[profile] posts error:", postsError.message);
  }

  const safePostsRows = (postsRows ?? []) as PostRow[];

  const posts: MyProfilePost[] = safePostsRows.map(mapPostRowToProfilePost);

  const likesCount = safePostsRows.reduce((total, post) => {
    return total + (post.likes?.[0]?.count ?? 0);
  }, 0);

  const saved_posts = await getMySavedPosts();

  return {
    profile: {
      id: typedProfileRow.id,
      email: typedProfileRow.email ?? user.email ?? null,
      username: typedProfileRow.username ?? buildFallbackUsername(user),
      avatar_url: typedProfileRow.avatar_url ?? null,
      full_name: typedProfileRow.full_name ?? null,
      bio: typedProfileRow.bio ?? null,
      phone_country_code: typedProfileRow.phone_country_code ?? null,
      phone_number: typedProfileRow.phone_number ?? null,
      pronouns: typedProfileRow.pronouns ?? null,
      updated_at: typedProfileRow.updated_at ?? null,
    },
    stats: {
      posts: posts.length,
      followers: followersCount ?? 0,
      following: followingCount ?? 0,
      likes: likesCount,
    },
    posts,
    saved_posts,
  };
}

/**
 * Obtiene los datos del perfil propio listos para la pantalla Edit Profile
 */
export async function getMyEditableProfileData(): Promise<EditableProfileData | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[profile] getMyEditableProfileData getUser error:",
      userError.message,
    );
    return null;
  }

  if (!user) return null;

  await ensureProfileExists();

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      `
      id,
      email,
      username,
      avatar_url,
      full_name,
      bio,
      phone_country_code,
      phone_number,
      pronouns,
      updated_at
      `,
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "[profile] getMyEditableProfileData profile error:",
      profileError.message,
    );
    return null;
  }

  if (!profileRow) {
    console.error("[profile] getMyEditableProfileData profile not found");
    return null;
  }

  return mapProfileRowToEditableProfile(user, profileRow as ProfileRow);
}

/**
 * Comprueba si un username está libre, ignorando mayúsculas/minúsculas
 */
export async function isUsernameAvailable(
  username: string,
  currentUserId?: string,
): Promise<boolean> {
  const normalizedUsername = normalizeUsername(username);

  if (!normalizedUsername) return false;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username")
    .ilike("username", normalizedUsername);

  if (error) {
    console.error("[profile] isUsernameAvailable error:", error.message);
    return false;
  }

  const rows = (data ?? []) as { id: string; username: string | null }[];

  const conflict = rows.find((row) => {
    const rowUsername = (row.username ?? "").trim().toLowerCase();
    return row.id !== currentUserId && rowUsername === normalizedUsername;
  });

  return !conflict;
}

/**
 * Actualiza el perfil propio con backend real
 */
export async function updateMyProfile(
  input: UpdateMyProfileInput,
): Promise<UpdateMyProfileResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[profile] updateMyProfile getUser error:",
      userError.message,
    );
    return {
      ok: false,
      field: "general",
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      field: "general",
      message: "User not authenticated",
    };
  }

  await ensureProfileExists();

  const normalizedUsername = normalizeUsername(input.username);
  const normalizedEmail = input.email.trim().toLowerCase();

  if (!normalizedUsername) {
    return {
      ok: false,
      field: "username",
      message: "Username is required",
    };
  }

  if (!normalizedEmail) {
    return {
      ok: false,
      field: "email",
      message: "Email is required",
    };
  }

  const usernameAvailable = await isUsernameAvailable(
    normalizedUsername,
    user.id,
  );

  if (!usernameAvailable) {
    return {
      ok: false,
      field: "username",
      message: "This username is already taken",
    };
  }

  const currentEmail = (user.email ?? "").trim().toLowerCase();

  if (normalizedEmail !== currentEmail) {
    const { error: updateEmailError } = await supabase.auth.updateUser({
      email: normalizedEmail,
    });

    if (updateEmailError) {
      console.error(
        "[profile] updateMyProfile update email error:",
        updateEmailError.message,
      );

      return {
        ok: false,
        field: "email",
        message: updateEmailError.message,
      };
    }
  }

  const profilePayload: Record<string, string | null> = {
    email: normalizedEmail,
    username: normalizedUsername,
    full_name: normalizeOptionalText(input.full_name),
    bio: normalizeOptionalText(input.bio),
    phone_country_code: normalizeOptionalText(input.phone_country_code),
    phone_number: normalizeOptionalText(input.phone_number),
    pronouns: normalizeOptionalText(input.pronouns),
  };

  if (input.avatar_url !== undefined) {
    profilePayload.avatar_url = normalizeOptionalText(input.avatar_url);
  }

  const { error: updateProfileError } = await supabase
    .from("profiles")
    .update(profilePayload)
    .eq("id", user.id);

  if (updateProfileError) {
    console.error(
      "[profile] updateMyProfile profile update error:",
      updateProfileError.message,
    );

    return {
      ok: false,
      field: "general",
      message: updateProfileError.message,
    };
  }

  return {
    ok: true,
  };
}
