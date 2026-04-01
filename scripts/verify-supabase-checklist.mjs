/**
 * Supabase チェックリスト検証（ダッシュボード相当の API 確認）
 * - 環境変数
 * - profiles / conversations / messages への SELECT
 * - 任意で INSERT→DELETE の往復（RLS・外部キー・CASCADE の確認）
 *
 * Usage: node scripts/verify-supabase-checklist.mjs [--write-test]
 *
 * 注意: Auth + RLS 有効化後、anon キーで users への匿名 insert は不可。
 * --write-test はサービスロールキーが無いと失敗するためスキップされます。
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnvLocal() {
  const p = path.join(root, ".env.local");
  if (!fs.existsSync(p)) return {};
  const raw = fs.readFileSync(p, "utf8");
  const out = {};
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

const env = { ...process.env, ...loadEnvLocal() };
const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const doWriteTest = process.argv.includes("--write-test");

function placeholder(v) {
  if (!v) return true;
  return (
    v.includes("your-project-id") ||
    v.includes("your-anon-key") ||
    v === "https://your-project-id.supabase.co"
  );
}

async function main() {
  console.log("Supabase チェックリスト検証\n");

  if (placeholder(url) || placeholder(key)) {
    console.error(
      "失敗: .env.local に NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY を設定してください（プレースホルダのままでは不可）。"
    );
    process.exit(1);
  }

  const supabase = createClient(url, key);

  const tables = ["profiles", "conversations", "messages"];
  for (const t of tables) {
    const { error } = await supabase.from(t).select("id").limit(1);
    if (error) {
      const msg = String(error.message ?? error);
      const networkish =
        msg.includes("fetch failed") ||
        msg.includes("ENOTFOUND") ||
        msg.includes("ECONNREFUSED") ||
        msg.includes("ETIMEDOUT");
      if (networkish) {
        console.error(`テーブル "${t}": 接続失敗 — ${msg}`);
        console.error(
          "  → ネットワークまたは NEXT_PUBLIC_SUPABASE_URL（プロジェクトが存在するか）を確認してください。"
        );
        process.exit(2);
      }
      const missingRelation =
        /relation|does not exist|schema cache/i.test(msg) ||
        msg.includes("PGRST205");
      console.error(`テーブル "${t}": 失敗 — ${msg}`);
      if (missingRelation) {
        console.error(
          "  → テーブル未作成の可能性: supabase/migrations の SQL を SQL Editor で実行してください（002_auth_and_rls.sql を含む）。"
        );
      }
      process.exit(2);
    }
    console.log(`テーブル "${t}": OK（参照可能）`);
  }

  console.log("\nプロジェクト接続・3テーブル: 問題なし（API 経由で確認）");

  if (!doWriteTest) {
    console.log(
      "\n書き込み経路の自動検証: スキップ（--write-test は Auth+RLS ではサービスロールが必要なため非推奨）"
    );
    console.log(
      "手動確認: アプリでログイン → チャット送信 → Dashboard Table Editor の messages を確認"
    );
    return;
  }

  console.log(
    "\n--write-test: Auth + RLS では anon キーからの一括 INSERT は行えません。SUPABASE_SERVICE_ROLE_KEY での検証は別途用意してください。"
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
