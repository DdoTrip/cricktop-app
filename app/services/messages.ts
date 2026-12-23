import { supabase } from "../lib/supabase";

export type ConversationType = "direct" | "group";

export type MessageProfile = {
  id: string;
  username: string;
  avatar_url: string | null;
  full_name: string | null;
};

export type MessageConversation = {
  id: string;
  type: ConversationType;
  title: string;
  display_name: string;
  avatar_url: string | null;
  initials: string;
  last_message: string;
  last_message_at: string | null;
  unread_count: number;
  member_ids: string[];
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  is_own_message: boolean;
  sender: MessageProfile | null;
};

export type CreateDirectConversationResult =
  | {
      ok: true;
      conversationId: string;
    }
  | {
      ok: false;
      message: string;
    };

export type SendMessageResult =
  | {
      ok: true;
      message: ChatMessage;
    }
  | {
      ok: false;
      message: string;
    };

type ConversationRow = {
  id: string;
  type: ConversationType;
  title: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
};

type ConversationMemberRow = {
  conversation_id: string;
  user_id: string;
  last_read_at: string | null;
  profiles:
    | {
        id: string;
        username: string | null;
        avatar_url: string | null;
        full_name: string | null;
      }
    | {
        id: string;
        username: string | null;
        avatar_url: string | null;
        full_name: string | null;
      }[]
    | null;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  profiles:
    | {
        id: string;
        username: string | null;
        avatar_url: string | null;
        full_name: string | null;
      }
    | {
        id: string;
        username: string | null;
        avatar_url: string | null;
        full_name: string | null;
      }[]
    | null;
};

function getProfileFromRelation(
  value: ConversationMemberRow["profiles"] | MessageRow["profiles"],
): MessageProfile | null {
  const profile = Array.isArray(value) ? value[0] : value;

  if (!profile) {
    return null;
  }

  return {
    id: profile.id,
    username: profile.username ?? "user",
    avatar_url: profile.avatar_url ?? null,
    full_name: profile.full_name ?? null,
  };
}

function getInitials(value: string): string {
  const cleaned = value.trim();

  if (!cleaned) {
    return "CT";
  }

  const parts = cleaned.replace(/^@+/, "").split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

function getConversationDisplayData(
  conversation: ConversationRow,
  members: ConversationMemberRow[],
  currentUserId: string,
) {
  if (conversation.type === "group") {
    const title = conversation.title?.trim() || "Group chat";

    return {
      display_name: title,
      avatar_url: null,
      initials: getInitials(title),
    };
  }

  const otherMember = members.find(
    (member) => member.user_id !== currentUserId,
  );
  const otherProfile = getProfileFromRelation(otherMember?.profiles ?? null);
  const displayName =
    otherProfile?.full_name?.trim() ||
    otherProfile?.username?.trim() ||
    "Unknown user";

  return {
    display_name: displayName,
    avatar_url: otherProfile?.avatar_url ?? null,
    initials: getInitials(displayName),
  };
}

function mapMessageRowToChatMessage(
  row: MessageRow,
  currentUserId: string,
): ChatMessage {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    body: row.body,
    created_at: row.created_at,
    is_own_message: row.sender_id === currentUserId,
    sender: getProfileFromRelation(row.profiles),
  };
}

export async function listMyConversations(): Promise<MessageConversation[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[messages] listMyConversations getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) {
    return [];
  }

  const { data: memberRows, error: memberError } = await supabase
    .from("conversation_members")
    .select(
      `
      conversation_id,
      user_id,
      last_read_at,
      conversations (
        id,
        type,
        title,
        created_by,
        created_at,
        updated_at,
        last_message_at
      )
      `,
    )
    .eq("user_id", user.id);

  if (memberError) {
    console.error(
      "[messages] listMyConversations member error:",
      memberError.message,
    );
    return [];
  }

  const ownMembershipRows = (memberRows ?? []) as unknown as {
    conversation_id: string;
    user_id: string;
    last_read_at: string | null;
    conversations: ConversationRow | ConversationRow[] | null;
  }[];

  const conversations = ownMembershipRows
    .map((row) => {
      const conversation = Array.isArray(row.conversations)
        ? row.conversations[0]
        : row.conversations;

      return conversation ?? null;
    })
    .filter((conversation): conversation is ConversationRow =>
      Boolean(conversation),
    );

  if (conversations.length === 0) {
    return [];
  }

  const conversationIds = conversations.map((conversation) => conversation.id);

  const { data: allMemberRows, error: allMembersError } = await supabase
    .from("conversation_members")
    .select(
      `
      conversation_id,
      user_id,
      last_read_at,
      profiles (
        id,
        username,
        avatar_url,
        full_name
      )
      `,
    )
    .in("conversation_id", conversationIds);

  if (allMembersError) {
    console.error(
      "[messages] listMyConversations all members error:",
      allMembersError.message,
    );
    return [];
  }

  const { data: messageRows, error: messagesError } = await supabase
    .from("messages")
    .select(
      `
      id,
      conversation_id,
      sender_id,
      body,
      created_at,
      profiles (
        id,
        username,
        avatar_url,
        full_name
      )
      `,
    )
    .in("conversation_id", conversationIds)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);

  if (messagesError) {
    console.error(
      "[messages] listMyConversations messages error:",
      messagesError.message,
    );
  }

  const typedAllMemberRows = (allMemberRows ?? []) as ConversationMemberRow[];
  const typedMessageRows = (messageRows ?? []) as MessageRow[];

  const ownMembershipByConversationId = new Map(
    ownMembershipRows.map((row) => [row.conversation_id, row]),
  );

  const membersByConversationId = new Map<string, ConversationMemberRow[]>();

  typedAllMemberRows.forEach((member) => {
    const existingMembers =
      membersByConversationId.get(member.conversation_id) ?? [];

    membersByConversationId.set(member.conversation_id, [
      ...existingMembers,
      member,
    ]);
  });

  const messagesByConversationId = new Map<string, MessageRow[]>();

  typedMessageRows.forEach((message) => {
    const existingMessages =
      messagesByConversationId.get(message.conversation_id) ?? [];

    messagesByConversationId.set(message.conversation_id, [
      ...existingMessages,
      message,
    ]);
  });

  return conversations
    .map((conversation) => {
      const members = membersByConversationId.get(conversation.id) ?? [];
      const messages = messagesByConversationId.get(conversation.id) ?? [];
      const latestMessage = messages[0] ?? null;
      const ownMembership = ownMembershipByConversationId.get(conversation.id);
      const lastReadAt = ownMembership?.last_read_at
        ? new Date(ownMembership.last_read_at).getTime()
        : 0;

      const unreadCount = messages.filter((message) => {
        const messageTime = new Date(message.created_at).getTime();

        return message.sender_id !== user.id && messageTime > lastReadAt;
      }).length;

      const displayData = getConversationDisplayData(
        conversation,
        members,
        user.id,
      );

      return {
        id: conversation.id,
        type: conversation.type,
        title: conversation.title ?? "",
        display_name: displayData.display_name,
        avatar_url: displayData.avatar_url,
        initials: displayData.initials,
        last_message: latestMessage?.body ?? "No messages yet",
        last_message_at:
          latestMessage?.created_at ??
          conversation.last_message_at ??
          conversation.created_at,
        unread_count: unreadCount,
        member_ids: members.map((member) => member.user_id),
      };
    })
    .sort((a, b) => {
      const aTime = a.last_message_at
        ? new Date(a.last_message_at).getTime()
        : 0;
      const bTime = b.last_message_at
        ? new Date(b.last_message_at).getTime()
        : 0;

      return bTime - aTime;
    });
}

export async function searchMessageRecipients(
  query: string,
): Promise<MessageProfile[]> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[messages] searchMessageRecipients getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, full_name")
    .or(`username.ilike.%${trimmedQuery}%,full_name.ilike.%${trimmedQuery}%`)
    .neq("id", user.id)
    .limit(20);

  if (error) {
    console.error("[messages] searchMessageRecipients error:", error.message);
    return [];
  }

  return ((data ?? []) as MessageProfile[]).map((profile) => ({
    id: profile.id,
    username: profile.username ?? "user",
    avatar_url: profile.avatar_url ?? null,
    full_name: profile.full_name ?? null,
  }));
}

export async function createDirectConversation(
  targetUserId: string,
): Promise<CreateDirectConversationResult> {
  const trimmedTargetUserId = targetUserId.trim();

  if (!trimmedTargetUserId) {
    return {
      ok: false,
      message: "Target user is required",
    };
  }

  const { data, error } = await supabase.rpc("create_direct_conversation", {
    p_target_user_id: trimmedTargetUserId,
  });

  if (error) {
    console.error("[messages] createDirectConversation error:", error.message);

    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
    conversationId: String(data),
  };
}

export async function getConversationMessages(
  conversationId: string,
): Promise<ChatMessage[]> {
  const trimmedConversationId = conversationId.trim();

  if (!trimmedConversationId) {
    return [];
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "[messages] getConversationMessages getUser error:",
      userError.message,
    );
    return [];
  }

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("messages")
    .select(
      `
      id,
      conversation_id,
      sender_id,
      body,
      created_at,
      profiles (
        id,
        username,
        avatar_url,
        full_name
      )
      `,
    )
    .eq("conversation_id", trimmedConversationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    console.error("[messages] getConversationMessages error:", error.message);
    return [];
  }

  await markConversationRead(trimmedConversationId);

  return ((data ?? []) as MessageRow[]).map((row) =>
    mapMessageRowToChatMessage(row, user.id),
  );
}

export async function sendMessage(
  conversationId: string,
  body: string,
): Promise<SendMessageResult> {
  const trimmedConversationId = conversationId.trim();
  const trimmedBody = body.trim();

  if (!trimmedConversationId) {
    return {
      ok: false,
      message: "Conversation id is required",
    };
  }

  if (!trimmedBody) {
    return {
      ok: false,
      message: "Message is required",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[messages] sendMessage getUser error:", userError.message);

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

  const { data, error } = await supabase.rpc("send_message", {
    p_conversation_id: trimmedConversationId,
    p_body: trimmedBody,
  });

  if (error) {
    console.error("[messages] sendMessage error:", error.message);

    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
    message: mapMessageRowToChatMessage(data as MessageRow, user.id),
  };
}

export async function markConversationRead(
  conversationId: string,
): Promise<void> {
  const trimmedConversationId = conversationId.trim();

  if (!trimmedConversationId) {
    return;
  }

  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: trimmedConversationId,
  });

  if (error) {
    console.error("[messages] markConversationRead error:", error.message);
  }
}
