// app/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  text: string;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
};

const INITIAL_CHATS: Chat[] = [
  {
    id: "chat-1",
    title: "Chat UI 学習",
    messages: [
      {
        role: "assistant",
        text: "こんにちは！ここではチャット画面のUIを作る練習ができます。",
      },
      {
        role: "user",
        text: "こんにちは！まずは見た目だけ作ってみています。",
      },
    ],
  },
  {
    id: "chat-2",
    title: "雑談ルーム",
    messages: [
      {
        role: "assistant",
        text: "ここは雑談用のチャットです。なんでも話してみましょう。",
      },
    ],
  },
];

/** true のときはAPIを呼ばずダミー返信のみ。APIを再有効化するときは false に変更 */
const USE_DUMMY_REPLY = true;

export default function Home() {
  const createTitleFromMessage = (text: string): string => {
    const trimmed = text.trim();
    if (!trimmed) return "新しいチャット";

    const maxLength = 15;
    if (trimmed.length <= maxLength) {
      return trimmed;
    }
    return trimmed.slice(0, maxLength) + "…";
  };

  const getChatInitial = (title: string): string => {
    const trimmed = title.trim();
    if (!trimmed) return "？";
    return trimmed[0];
  }; // ← ここまでで1つの関数
  

  // 複数チャットをまとめて管理
  const [chats, setChats] = useState<Chat[]>(INITIAL_CHATS);

  // どのチャットを表示中か
  const [activeChatId, setActiveChatId] = useState<string>(INITIAL_CHATS[0].id);

  // 入力欄の状態（選択中チャット共通）
  const [inputValue, setInputValue] = useState("");

  // アクティブなチャットを取得
  const activeChat = chats.find((chat) => chat.id === activeChatId) ?? chats[0];

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

const scrollToBottom = () => {
  if (messagesEndRef.current) {
    messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
  }
};

useEffect(() => {
  scrollToBottom();
}, [activeChatId, activeChat?.messages.length]);


  // この下に addAssistantReply / handleSubmit / handleNewChat / return (...) が続く
  const addAssistantReply = async (userText: string) => {
    if (USE_DUMMY_REPLY) {
      const dummyReply =
        "（ダミー）メッセージを受け取りました。API連携を止めているため、ここでは固定の返信です。";
      setChats((prevChats) =>
        prevChats.map((chat) =>
          chat.id === activeChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  { role: "assistant", text: dummyReply },
                ],
              }
            : chat
        )
      );
      return;
    }

    // このチャットの履歴を OpenAI に渡せる形に変換
    const targetChat = chats.find((chat) => chat.id === activeChatId);
    if (!targetChat) return;

    const apiMessages = targetChat.messages.map((m) => ({
      role: m.role,
      content: m.text,
    }));
    apiMessages.push({ role: "user", content: userText });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messages: apiMessages }),
      });
  
      if (!res.ok) {
        console.error("API error", await res.text());
        // 失敗した場合の簡易メッセージ
        setChats((prevChats) =>
          prevChats.map((chat) =>
            chat.id === activeChatId
              ? {
                  ...chat,
                  messages: [
                    ...chat.messages,
                    {
                      role: "assistant",
                      text: "すみません、AIからの返信に失敗しました。",
                    },
                  ],
                }
              : chat
          )
        );
        return;
      }
  
      const data = await res.json();
  
      const replyText =
        typeof data.content === "string"
          ? data.content
          : "すみません、うまく返答できませんでした。";
  
      // OpenAI からの返信を messages に追加
      setChats((prevChats) =>
        prevChats.map((chat) =>
          chat.id === activeChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    role: "assistant",
                    text: replyText,
                  },
                ],
              }
            : chat
        )
      );
    } catch (error) {
      console.error("fetch /api/chat error", error);
      setChats((prevChats) =>
        prevChats.map((chat) =>
          chat.id === activeChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    role: "assistant",
                    text: "ネットワークエラーが発生しました。",
                  },
                ],
              }
            : chat
        )
      );
    }
  };
  
  // メッセージ送信
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  
    if (!inputValue.trim()) return;
    const userText = inputValue;
  
    setChats((prevChats) =>
      prevChats.map((chat) => {
        if (chat.id !== activeChatId) return chat;
  
        // このチャットで最初の user メッセージかどうか
        const isFirstUserMessage = !chat.messages.some(
          (m) => m.role === "user"
        );
  
        return {
          ...chat,
          title: isFirstUserMessage
            ? createTitleFromMessage(userText)
            : chat.title,
          messages: [
            ...chat.messages,
            {
              role: "user",
              text: userText,
            },
          ],
        };
      })
    );
  
    setInputValue("");

    await addAssistantReply(userText);
  };
  
  

  // 新しいチャットを追加（履歴として残しつつ、新規を開く）
  const handleNewChat = () => {
    const newId = `chat-${Date.now()}`;
    const newChat: Chat = {
      id: newId,
      title: "新しいチャット",
      messages: [
        {
          role: "assistant",
          text: "新しいチャットを始めました。何か話してみてください。",
        },
      ],
    };

    setChats((prev) => [...prev, newChat]);
    setActiveChatId(newId);
    setInputValue("");
  };

  return (
    <main className="min-h-screen bg-slate-900 text-slate-50 flex">
      {/* サイドバー */}
      <aside className="w-72 border-r border-slate-800 p-4 flex flex-col">
        <h2 className="text-lg font-semibold mb-4">チャット一覧</h2>
        <button
          className="mb-4 px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 text-sm text-left"
          onClick={handleNewChat}
        >
          ＋ 新しいチャット
        </button>

        <div className="space-y-1 text-sm flex-1 overflow-auto">
  {chats.map((chat) => {
    const isActive = chat.id === activeChatId;
    return (
      <button
        key={chat.id}
        onClick={() => setActiveChatId(chat.id)}
        className={`w-full px-3 py-2 rounded text-left transition-colors flex items-center gap-2 ${
          isActive
            ? "bg-slate-700 text-white"
            : "bg-transparent hover:bg-slate-800 text-slate-200"
        }`}
      >
        {/* 丸アイコン */}
        <div
          className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold ${
            isActive ? "bg-blue-500 text-white" : "bg-slate-700 text-slate-100"
          }`}
        >
          {getChatInitial(chat.title)}
        </div>

        {/* タイトル＋最終メッセージ */}
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{chat.title}</div>
          <div className="text-xs text-slate-400 truncate">
            {chat.messages[chat.messages.length - 1]?.text ??
              "メッセージはまだありません"}
          </div>
        </div>
      </button>
    );
  })}
</div>

      </aside>

      {/* メイン（メッセージ＋入力欄） */}
      <section className="flex-1 flex flex-col">
        {/* ヘッダー */}
        <header className="h-14 border-b border-slate-800 px-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold">
              {activeChat?.title ?? "チャット"}
            </h1>
            <p className="text-xs text-slate-400">
              チャットUI開発の練習中（複数チャット対応）
            </p>
          </div>
        </header>

        {/* メッセージ一覧 */}
        <div className="flex-1 overflow-auto px-4 py-4 space-y-3">
          {activeChat?.messages.map((message, index) => {
            const isUser = message.role === "user";

            return (
              <div
                key={index}
                className={`flex items-start gap-2 ${
                  isUser ? "justify-end" : ""
                }`}
              >
                {!isUser && (
                  <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-xs">
                    AI
                  </div>
                )}
                <div
                  className={`max-w-[70%] rounded-lg px-3 py-2 text-sm ${
                    isUser ? "bg-blue-600" : "bg-slate-800"
                  }`}
                >
                  {message.text}
                </div>
              </div>
            );
          })}
          {activeChat?.messages.length === 0 && (
            <p className="text-xs text-slate-500">
              まだメッセージはありません。下の入力欄から送ってみましょう。
            </p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* 入力欄 */}
        <form
          className="border-t border-slate-800 px-4 py-3 flex gap-2"
          onSubmit={handleSubmit}
        >
          <input
            type="text"
            placeholder="メッセージを入力..."
            className="flex-1 rounded-md bg-slate-800 px-3 py-2 text-sm outline-none border border-slate-700 focus:border-blue-500"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-blue-600 text-sm font-medium hover:bg-blue-500"
          >
            送信
          </button>
        </form>
      </section>
    </main>
  );
}
