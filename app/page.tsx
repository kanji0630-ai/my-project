// app/page.tsx
"use client";

import { useState, useEffect } from "react";
import { getOrCreateUserId, createConversation, saveMessage, getConversations, getMessages, deleteConversation } from "@/lib/conversations";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Chat = {
  id: string;
  title: string;
  messages: ChatMessage[];
};

const STORAGE_KEY = "chat-ui-chats";
const CURRENT_KEY = "chat-ui-current-id";
const TITLE_MAX_LEN = 28;

function createTitle(firstMessage: string): string {
  const t = firstMessage.trim().replace(/\s+/g, " ");
  return t.length <= TITLE_MAX_LEN ? t : t.slice(0, TITLE_MAX_LEN) + "…";
}

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadedFromDb, setLoadedFromDb] = useState(false);

  // 永続化: Supabase から会話一覧を取得、未設定時はローカルストレージから復元
  useEffect(() => {
    getOrCreateUserId().then((userId) => {
      if (userId) {
        getConversations(userId).then((list) => {
          setLoadedFromDb(true);
          if (list.length > 0) {
            setChats(list.map((c) => ({ id: c.id, title: c.title, messages: [] })));
            setCurrentChatId(list[0].id);
          }
        });
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          const rawCurrent = localStorage.getItem(CURRENT_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Chat[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setChats(parsed);
              const id = rawCurrent && parsed.some((c) => c.id === rawCurrent) ? rawCurrent : parsed[0].id;
              setCurrentChatId(id);
            }
          }
        } catch (_) {}
      }
    });
  }, []);

  useEffect(() => {
    if (loadedFromDb || chats.length === 0) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
      if (currentChatId) localStorage.setItem(CURRENT_KEY, currentChatId);
    } catch (_) {}
  }, [chats, currentChatId, loadedFromDb]);

  // DB 利用時: 選択中の会話のメッセージが未読なら取得する
  useEffect(() => {
    if (!loadedFromDb || !currentChatId) return;
    const current = chats.find((c) => c.id === currentChatId);
    if (!current || current.messages.length > 0) return;
    getMessages(currentChatId).then((msgs) => {
      setChats((prev) =>
        prev.map((c) =>
          c.id === currentChatId ? { ...c, messages: msgs } : c
        )
      );
    });
  }, [loadedFromDb, currentChatId, chats]);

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
      prev.map((c) =>
        c.id === currentChatId ? { ...c, messages: next } : c
      )
    );
  };

  const submitForNewChat = async (nextMessages: ChatMessage[]) => {
    const title = createTitle(nextMessages[0].content);
    let id: string;
    const userId = await getOrCreateUserId();
    if (userId) {
      const dbId = await createConversation(userId, title);
      id = dbId ?? crypto.randomUUID();
    } else {
      id = crypto.randomUUID();
    }
    setChats((prev) => [{ id, title, messages: nextMessages }, ...prev]);
    setCurrentChatId(id);

    saveMessage(id, "user", nextMessages[0].content);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await res.json();

      if (!res.ok) {
        setChats((prev) =>
          prev.map((c) =>
            c.id === id
              ? { ...c, messages: [...c.messages, { role: "assistant", content: `エラー: ${data.error ?? res.statusText}` }] }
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
        saveMessage(id, "assistant", String(data.message));
      }
    } catch (err) {
      console.error(err);
      setChats((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, messages: [...c.messages, { role: "assistant", content: "通信エラーが発生しました" }] }
            : c
        )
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

    saveMessage(currentChatId, "user", userMessage.content);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessagesForCurrent((prev) => [
          ...prev,
          { role: "assistant", content: `エラー: ${data.error ?? res.statusText}` },
        ]);
        return;
      }
      if (data.message != null) {
        setMessagesForCurrent((prev) => [
          ...prev,
          { role: "assistant", content: String(data.message) },
        ]);
        saveMessage(currentChatId, "assistant", String(data.message));
      }
    } catch (err) {
      console.error(err);
      setMessagesForCurrent((prev) => [
        ...prev,
        { role: "assistant", content: "通信エラーが発生しました" },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-[var(--background)]">
      {/* 左サイドバー */}
      <aside className="w-56 shrink-0 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-gray-50 dark:bg-gray-900" aria-label="チャット履歴">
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
          {chats.length === 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-2 py-4">
              チャット履歴はここに表示されます
            </p>
          )}
          {chats.map((chat) => (
            <div key={chat.id} className="flex items-center group">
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
              {loadedFromDb && (
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(e, chat.id)}
                  className="shrink-0 p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-gray-200 dark:hover:bg-gray-700 opacity-0 group-hover:opacity-100 transition-opacity"
                  title="会話を削除"
                  aria-label="会話を削除"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col min-w-0 p-4 max-w-2xl mx-auto w-full">
        <h1 className="text-xl font-bold mb-4">CHAT-UI</h1>

        <div className="flex-1 border rounded p-4 min-h-[16rem] max-h-[calc(100vh-12rem)] overflow-y-auto whitespace-pre-wrap text-sm space-y-2">
          {messages.length === 0 && !currentChatId && (
            <p className="text-gray-500 dark:text-gray-400">メッセージを入力して送信してください。</p>
          )}
          {messages.map((m, i) => (
            <div key={i}>
              <strong>{m.role === "user" ? "あなた" : "AI"}:</strong>{" "}
              {m.content}
            </div>
          ))}
          {isLoading && (
            <div className="text-gray-500 italic">AIが考えています...</div>
          )}
        </div>

        <form onSubmit={handleSubmitSimple} className="flex gap-2 mt-4">
          <input
            className="flex-1 border rounded px-3 py-2 text-sm"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="メッセージを入力..."
          />
          <button
            type="submit"
            className="border rounded px-4 py-2 text-sm disabled:opacity-50 shrink-0"
            disabled={isLoading}
          >
            {isLoading ? "送信中..." : "送信"}
          </button>
        </form>
      </main>
    </div>
  );
}
