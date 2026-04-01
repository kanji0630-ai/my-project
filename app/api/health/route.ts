import { NextResponse } from "next/server";

/** ブラウザで API サーバーに届いているか確認用（GET /api/health） */
export async function GET() {
  return NextResponse.json({
    ok: true,
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
  });
}
