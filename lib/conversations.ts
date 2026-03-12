import type { MessageRole } from "./db-types";
import { supabase } from "./supabase";

const USER_ID_KEY = "chat-ui-user-id";

/** ローカルに保存されたユーザーIDを返す。なければ users に1件挿入してIDを保存し返す。 */
export async function getOrCreateUserId(): Promise<string> {
  if (typeof window === "undefined") return "";
  const stored = localStorage.getItem(USER_ID_KEY);
  if (stored) return stored;

  const { data, error } = await supabase
    .from("users")
    .insert({})
    .select("id")
    .single();

  if (error || !data) {
    console.error("getOrCreateUserId:", error);
    return "";
  }
  localStorage.setItem(USER_ID_KEY, data.id);
  return data.id;
}

/** 新規会話を1件作成する。 */
export async function createConversation(
  userId: string,
  title: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: userId, title })
    .select("id")
    .single();

  if (error || !data) {
    console.error("createConversation:", error);
    return null;
  }
  return data.id;
}

/** メッセージを1件保存し、会話の updated_at を更新する。 */
export async function saveMessage(
  conversationId: string,
  role: MessageRole,
  content: string
): Promise<boolean> {
  const { error: errMsg } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    role,
    content,
  });
  if (errMsg) {
    console.error("saveMessage:", errMsg);
    return false;
  }
  const { error: errConv } = await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  return true;
}

/** 指定ユーザーの会話一覧を updated_at 降順で取得する。 */
export async function getConversations(userId: string): Promise<
  { id: string; title: string }[]
> {
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("getConversations:", error);
    return [];
  }
  return (data ?? []).map((r) => ({ id: r.id, title: r.title ?? "" }));
}

/** 指定会話のメッセージ一覧を created_at 昇順で取得する。 */
export async function getMessages(conversationId: string): Promise<
  { role: "user" | "assistant"; content: string }[]
> {
  const { data, error } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("getMessages:", error);
    return [];
  }
  return (data ?? []).map((r) => ({
    role: r.role as "user" | "assistant",
    content: r.content ?? "",
  }));
}

/** 会話を削除する（関連メッセージは CASCADE で削除される）。 */
export async function deleteConversation(conversationId: string): Promise<boolean> {
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId);

  if (error) {
    console.error("deleteConversation:", error);
    return false;
  }
  return true;
}
