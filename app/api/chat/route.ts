// app/api/chat/route.ts
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req: NextRequest) {
  try {
    const { messages } = (await req.json()) as {
      messages: {
        role: "user" | "assistant" | "system";
        content: string;
      }[];
    };

    if (!messages || messages.length === 0) {
      return NextResponse.json(
        { error: "messages is required" },
        { status: 400 }
      );
    }

    const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

    const completion = await openai.chat.completions.create({
      model,
      messages,
    });

    const content =
      completion.choices[0]?.message?.content ??
      "すみません、うまく返答できませんでした。";

    return NextResponse.json({ content });
  } catch (error) {
    console.error("OpenAI API error:", error);
    return NextResponse.json(
      { error: "OpenAI API error" },
      { status: 500 }
    );
  }
}
