import type { MessageRole } from "./db-types";
import { createClient } from "./supabase/client";

function logSupabaseError(context: string, err: unknown) {
  const msg =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: string }).message)
      : "";
  const fallback =
    typeof err === "object" && err !== null
      ? JSON.stringify(err)
      : String(err);
  console.error(context, msg || fallback, err);
}

/** ログイン済みユーザーの auth.users id（未ログイン時は null） */
export async function getCurrentUserId(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function createConversation(
  userId: string,
  title: string
): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: userId, title })
    .select("id")
    .single();

  if (error || !data) {
    logSupabaseError("createConversation:", error);
    return null;
  }
  return data.id;
}

export async function saveMessage(
  conversationId: string,
  role: MessageRole,
  content: string
): Promise<boolean> {
  const supabase = createClient();
  const { error: errMsg } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    role,
    content,
  });
  if (errMsg) {
    logSupabaseError("saveMessage (insert messages):", errMsg);
    return false;
  }
  const { error: errConv } = await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  if (errConv) {
    logSupabaseError("saveMessage (update conversations):", errConv);
    return false;
  }
  return true;
}

export async function getConversations(userId: string): Promise<
  { id: string; title: string }[]
> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    logSupabaseError("getConversations:", error);
    return [];
  }
  return (data ?? []).map((r) => ({ id: r.id, title: r.title ?? "" }));
}

export async function getMessages(conversationId: string): Promise<
  { role: "user" | "assistant"; content: string }[]
> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    logSupabaseError("getMessages:", error);
    return [];
  }
  return (data ?? []).map((r) => ({
    role: r.role as "user" | "assistant",
    content: r.content ?? "",
  }));
}

export async function deleteConversation(conversationId: string): Promise<boolean> {
  const supabase = createClient();
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId);

  if (error) {
    logSupabaseError("deleteConversation:", error);
    return false;
  }
  return true;
}
