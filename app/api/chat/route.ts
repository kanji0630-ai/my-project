// app/api/chat/route.ts
import { NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

/** 別タブ（プレビューURL等）から localhost の API を叩く preflight 用 */
function withCors(req: Request, res: NextResponse): NextResponse {
  if (process.env.NODE_ENV !== "development") return res;
  const origin = req.headers.get("origin");
  if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "Content-Type");
    res.headers.set("Vary", "Origin");
  }
  return res;
}

function jsonWithCors(req: Request, body: unknown, init?: ResponseInit): NextResponse {
  return withCors(req, NextResponse.json(body, init));
}

export async function OPTIONS(req: Request) {
  return withCors(req, new NextResponse(null, { status: 204 }));
}

export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      console.error("API /api/chat error: OPENAI_API_KEY is not set");
      return jsonWithCors(
        req,
        { error: "OPENAI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const { messages } = (await req.json()) as { messages?: ChatMessage[] };

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return jsonWithCors(req, { error: "messages is required" }, { status: 400 });
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const response = await client.chat.completions.create({
      model,
      messages,
    });

    const content = response.choices[0]?.message?.content ?? "";

    return jsonWithCors(req, { message: content });
  } catch (err: unknown) {
    console.error("API /api/chat error:", err);

    const message =
      err && typeof err === "object" && "message" in err
        ? String((err as { message: unknown }).message)
        : "Something went wrong";

    return jsonWithCors(req, { error: message }, { status: 500 });
  }
}
