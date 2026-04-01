// app/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  getCurrentUserId,
  createConversation,
  saveMessage,
  getConversations,
  getMessages,
  deleteConversation,
} from "@/lib/conversations";
import { createClient } from "@/lib/supabase/client";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Chat = {
  id: string;
  title: string;
  messages: ChatMessage[];
  persistedInDb: boolean;
};

const TITLE_MAX_LEN = 28;

function createTitle(firstMessage: string): string {
  const t = firstMessage.trim().replace(/\s+/g, " ");
  return t.length <= TITLE_MAX_LEN ? t : t.slice(0, TITLE_MAX_LEN) + "…";
}

type ChatApiJson = { message?: unknown; error?: string };

async function readChatApiResponse(res: Response): Promise<{
  data: ChatApiJson | null;
  parseError: boolean;
}> {
  const text = await res.text();
  if (!text.trim()) {
    return { data: {}, parseError: false };
  }
  try {
    return { data: JSON.parse(text) as ChatApiJson, parseError: false };
  } catch {
    return { data: null, parseError: true };
  }
}

function formatApiFailure(
  status: number,
  statusText: string,
  data: ChatApiJson | null,
  parseError: boolean
): string {
  if (parseError) {
    return `エラー: サーバーが JSON 以外を返しました（HTTP ${status}）。開発サーバーで Internal Server Error のときは README の本番モード起動（npm run build && npm run start）を試してください。`;
  }
  if (data?.error) {
    return `エラー: ${data.error}`;
  }
  return `エラー: ${statusText || `HTTP ${status}`}`;
}

function formatFetchFailure(err: unknown): string {
  const detail = err instanceof Error ? err.message : String(err);
  if (detail === "Failed to fetch" || detail.includes("NetworkError") || detail.includes("Load failed")) {
    return [
      "通信エラー: API に届いていません。",
      "① ターミナルで npm run dev または npm run start が動いているか",
      "② ブラウザのURLを起動ログのもの（例 http://127.0.0.1:3000）と同じにする",
      "③ 同じタブで /api/health が開けるか（ok と openaiConfigured を確認）",
      "④ プレビューURLで開いている場合は .env.local に NEXT_PUBLIC_API_ORIGIN をサーバーURLで設定して再起動（README参照）",
    ].join(" ");
  }
  return `通信エラー: ${detail}`;
}

function chatApiUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_ORIGIN?.replace(/\/$/, "").trim() ?? "";
  return base ? `${base}/api/chat` : "/api/chat";
}

export default function ChatPage() {
  const router = useRouter();
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadedFromDb, setLoadedFromDb] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserEmail(user?.email ?? null);
      setSessionReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    getCurrentUserId().then((userId) => {
      if (!userId) return;
      getConversations(userId).then((list) => {
        setLoadedFromDb(true);
        if (list.length > 0) {
          setChats(
            list.map((c) => ({
              id: c.id,
              title: c.title,
              messages: [],
              persistedInDb: true,
            }))
          );
          setCurrentChatId(list[0].id);
        } else {
          setLoadedFromDb(true);
        }
      });
    });
  }, [sessionReady]);

  useEffect(() => {
    if (!currentChatId) return;
    const current = chats.find((c) => c.id === currentChatId);
    if (!current?.persistedInDb || current.messages.length > 0) return;
    getMessages(currentChatId).then((msgs) => {
      setChats((prev) =>
        prev.map((c) => (c.id === currentChatId ? { ...c, messages: msgs } : c))
      );
    });
  }, [currentChatId, chats]);

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [router]);

  const currentChat = currentChatId ? chats.find((c) => c.id === currentChatId) : null;
  const messages = currentChat?.messages ?? [];

  const handleNewChat = () => {
    setCurrentChatId(null);
    setInput("");
  };

  const handleSelectChat = (id: string) => {
    setCurrentChatId(id);
    setInput("");
  };

  const handleDeleteChat = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const ok = await deleteConversation(id);
    if (!ok) return;
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (currentChatId === id) {
      const rest = chats.filter((c) => c.id !== id);
      setCurrentChatId(rest.length > 0 ? rest[0].id : null);
      setInput("");
    }
  };

  const setMessagesForCurrent = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
    if (!currentChatId) return;
    const next = updater(messages);
    setChats((prev) =>
      prev.map((c) => (c.id === currentChatId ? { ...c, messages: next } : c))
    );
  };

  const submitForNewChat = async (nextMessages: ChatMessage[]) => {
    const title = createTitle(nextMessages[0].content);
    const userId = await getCurrentUserId();
    if (!userId) {
      setIsLoading(false);
      return;
    }
    const dbId = await createConversation(userId, title);
    if (!dbId) {
      setIsLoading(false);
      window.alert(
        "会話の保存に失敗しました。Supabase で migrations/002_auth_and_rls.sql を実行し、ログイン状態を確認してください。"
      );
      return;
    }
    const id = dbId;
    setChats((prev) => [
      { id, title, messages: nextMessages, persistedInDb: true },
      ...prev,
    ]);
    setCurrentChatId(id);

    await saveMessage(id, "user", nextMessages[0].content);

    try {
      const res = await fetch(chatApiUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const { data, parseError } = await readChatApiResponse(res);

      if (!res.ok) {
        const content = formatApiFailure(res.status, res.statusText, data, parseError);
        setChats((prev) =>
          prev.map((c) => (c.id === id ? { ...c, messages: [...c.messages, { role: "assistant", content }] } : c))
        );
        return;
      }
      if (parseError || data === null) {
        setChats((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  messages: [
                    ...c.messages,
                    { role: "assistant", content: "エラー: 応答の形式が不正です（HTTP 200）" },
                  ],
                }
              : c
          )
        );
        return;
      }
      if (data.message != null) {
        setChats((prev) =>
          prev.map((c) =>
            c.id === id
              ? { ...c, messages: [...c.messages, { role: "assistant", content: String(data.message) }] }
              : c
          )
        );
        await saveMessage(id, "assistant", String(data.message));
      }
    } catch (err) {
      console.error(err);
      const content = formatFetchFailure(err);
      setChats((prev) =>
        prev.map((c) => (c.id === id ? { ...c, messages: [...c.messages, { role: "assistant", content }] } : c))
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitSimple = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: "user", content: input };
    const nextMessages = [...messages, userMessage];
    setInput("");
    setIsLoading(true);

    if (!currentChatId) {
      await submitForNewChat(nextMessages);
      return;
    }

    setMessagesForCurrent(() => nextMessages);

    const currentMeta = chats.find((c) => c.id === currentChatId);
    if (currentMeta?.persistedInDb) {
      await saveMessage(currentChatId, "user", userMessage.content);
    }

    try {
      const res = await fetch(chatApiUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const { data, parseError } = await readChatApiResponse(res);

      if (!res.ok) {
        const content = formatApiFailure(res.status, res.statusText, data, parseError);
        setMessagesForCurrent((prev) => [...prev, { role: "assistant", content }]);
        return;
      }
      if (parseError || data === null) {
        setMessagesForCurrent((prev) => [
          ...prev,
          { role: "assistant", content: "エラー: 応答の形式が不正です（HTTP 200）" },
        ]);
        return;
      }
      if (data.message != null) {
        setMessagesForCurrent((prev) => [...prev, { role: "assistant", content: String(data.message) }]);
        if (currentMeta?.persistedInDb) {
          await saveMessage(currentChatId, "assistant", String(data.message));
        }
      }
    } catch (err) {
      console.error(err);
      const content = formatFetchFailure(err);
      setMessagesForCurrent((prev) => [...prev, { role: "assistant", content }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!sessionReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--background)] text-gray-500 dark:text-gray-400">
        読み込み中…
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[var(--background)]">
      <aside
        className="w-56 shrink-0 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-gray-50 dark:bg-gray-900"
        aria-label="チャット履歴"
      >
        <div className="p-2 border-b border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full px-3 py-2 text-left text-sm font-medium rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            ＋ New chat
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          {!loadedFromDb && (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-2 py-4">履歴を読み込み中…</p>
          )}
          {loadedFromDb && chats.length === 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-2 py-4">チャット履歴はここに表示されます</p>
          )}
          {chats.map((chat) => (
            <div key={chat.id} className="flex items-center">
              <button
                type="button"
                onClick={() => handleSelectChat(chat.id)}
                className={`flex-1 min-w-0 text-left px-3 py-2 rounded-md text-sm truncate block transition-colors ${
                  currentChatId === chat.id
                    ? "bg-gray-200 dark:bg-gray-700 text-[var(--foreground)]"
                    : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                }`}
                title={chat.title}
              >
                {chat.title || "（無題）"}
              </button>
              <button
                type="button"
                onClick={(e) => handleDeleteChat(e, chat.id)}
                className="shrink-0 p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-gray-700"
                title="会話を削除"
                aria-label="会話を削除"
              >
                ×
              </button>
            </div>
          ))}
        </nav>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 p-4 max-w-2xl mx-auto w-full">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h1 className="text-xl font-bold">gpt-clone</h1>
          <div className="flex flex-col items-end gap-1 text-sm">
            <span className="text-gray-600 dark:text-gray-300 truncate max-w-[14rem]" title={userEmail ?? ""}>
              {userEmail ?? ""}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 underline"
            >
              ログアウト
            </button>
          </div>
        </div>

        <div className="flex-1 border rounded border-gray-200 dark:border-gray-700 p-4 min-h-[16rem] max-h-[calc(100vh-12rem)] overflow-y-auto whitespace-pre-wrap text-sm space-y-2">
          {messages.length === 0 && !currentChatId && (
            <p className="text-gray-500 dark:text-gray-400">メッセージを入力して送信してください。</p>
          )}
          {messages.map((m, i) => (
            <div key={i}>
              <strong>{m.role === "user" ? "あなた" : "AI"}:</strong> {m.content}
            </div>
          ))}
          {isLoading && <div className="text-gray-500 italic">AIが考えています...</div>}
        </div>

        <form onSubmit={handleSubmitSimple} className="flex gap-2 mt-4">
          <input
            className="flex-1 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-sm bg-white dark:bg-gray-900"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="メッセージを入力..."
          />
          <button
            type="submit"
            className="border border-gray-300 dark:border-gray-600 rounded px-4 py-2 text-sm disabled:opacity-50 shrink-0"
            disabled={isLoading}
          >
            {isLoading ? "送信中..." : "送信"}
          </button>
        </form>
      </main>
    </div>
  );
}
