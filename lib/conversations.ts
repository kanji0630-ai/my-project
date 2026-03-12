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
