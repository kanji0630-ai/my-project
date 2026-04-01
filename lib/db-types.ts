export type MessageRole = "user" | "assistant" | "system";

export type DbProfile = {
  id: string;
  email: string | null;
  created_at: string;
};

export type DbConversation = {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type DbMessage = {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
};
