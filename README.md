This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## 概要

Supabase Auth（メール/パスワード）と OpenAI API によるチャット UI です。会話データは Row Level Security（RLS）でログインユーザーごとに分離し、Vercel へ本番デプロイできます。

## 本番 URL

デプロイ先の一例（自分の Vercel ドメインに読み替えてください）。

- アプリ: [https://gpt-clone-snowy.vercel.app](https://gpt-clone-snowy.vercel.app)
- サインアップ: [https://gpt-clone-snowy.vercel.app/signup](https://gpt-clone-snowy.vercel.app/signup)
- ログイン: [https://gpt-clone-snowy.vercel.app/login](https://gpt-clone-snowy.vercel.app/login)

## チャットUIの起動方法（推奨）

開発サーバーは **`chat-ui` ディレクトリで** `npm run dev` を実行するか、ワークスペースの親フォルダ（`projects`）のルートで `npm run dev` としてください（親の `package.json` が `chat-ui` に委譲します）。親フォルダだけを開いているときに `Missing script: "dev"` になるのは、`package.json` が `chat-ui` 側にしかないためです。

**開発サーバーで Internal Server Error が出る場合は、本番モードで起動してください。**

```bash
# 1. ビルド
npm run build

# 2. 起動（http://127.0.0.1:3000 で開く）
npm run start
```

または一括で:

```bash
npm run run
```

ブラウザで [http://127.0.0.1:3000](http://127.0.0.1:3000) を開いてチャットを利用できます。

- **APIキー**: `.env.local` に `OPENAI_API_KEY` を設定（`.gitignore` 済み）
- **モデル**: `.env.local` の `OPENAI_MODEL` で変更可能（未設定時は `gpt-4o-mini`）

### Supabase プロジェクトの作成

1. [Supabase](https://supabase.com/dashboard) にログインし **New project** でプロジェクトを作成する。
2. プロジェクトの **Settings → API** で **Project URL** をコピーする。`NEXT_PUBLIC_SUPABASE_ANON_KEY` には **Publishable key**（`sb_publishable_...`）を使う。ダッシュボードが **Legacy anon, service_role** タブしかない場合はそちらの **anon** キーでも可。
3. `.env.local.example` を `.env.local` にコピーし、`NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` を設定する。

4. **認証・テーブル（必須）**: ダッシュボードの **Authentication → Providers** で **Email** を有効にする（メール確認は開発中はオフにすると楽です）。
5. **SQL マイグレーション**: **SQL Editor** で `supabase/migrations/002_auth_and_rls.sql` を実行する。  
   - 既に `001_create_tables.sql` だけ実行済みの場合も、**002 を続けて実行**すると匿名用 `users` が置き換わり、`profiles` + `auth.users` 連携と RLS が有効になります（既存データは削除されます）。
6. **Redirect URL**: **Authentication → URL Configuration** で、ローカルなら `http://127.0.0.1:3000/**` と `http://localhost:3000/**` を **Redirect URLs** に追加する。本番デプロイ後は Vercel の URL も追加する。

### ログイン

- アプリを開くと未ログイン時は `/login` に誘導されます。
- `/signup` でアカウント登録、`/` でチャット（会話はログインユーザーごとに RLS で分離）。

## Vercel へのデプロイ

1. [Vercel](https://vercel.com) にリポジトリをインポートする。
2. **Environment Variables** に次を設定する（Production / Preview いずれも同様で可）:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `OPENAI_API_KEY`
   - （任意）`OPENAI_MODEL`
   - （任意）`NEXT_PUBLIC_API_ORIGIN` … プレビュー URL から API がずれる場合のみ
3. Supabase の **Redirect URLs** に `https://<your-project>.vercel.app/**` を追加する。
4. デプロイ完了後、本番 URL で **サインアップ → ログイン → チャット送信** まで確認する。

## 課題チェックリスト（動作確認）

- [x] Supabase Auth でユーザー登録ができる
- [x] ログイン・ログアウトができる
- [x] ログイン状態に応じて UI が変わる
- [x] 自分の会話のみ表示される（RLS）
- [x] Vercel にデプロイした
- [x] 本番環境で動作確認した

## RLS の確認方法

別のメールアドレスで **アカウントを2つ** 作る。ユーザー A で会話を1件作成しログアウト → ユーザー B でログインすると、A の会話が一覧に出ないことを確認する。逆に B で作成した会話が A でも見えないことを確認する。

## エラー：想定される原因と対応

まず **エラーがどこに出ているか** で切り分けます。

| 表示場所 | 見るべきもの |
| --- | --- |
| ターミナル | `npm run dev` / `npm run build` のログ（先頭の `Error:` 行） |
| ブラウザ全体 | 白画面・「Internal Server Error」・接続エラー |
| チャット欄 | 「エラー: …」の文言（API や OpenAI のメッセージ） |

### 1. ブラウザで「Internal Server Error」（`npm run dev` のときだけ）

開発モードと環境の組み合わせで発生することがあります。**本番ビルドで起動**すると回避できる場合があります（上記「チャットUIの起動方法」参照）。

アクセス URL は [http://127.0.0.1:3000](http://127.0.0.1:3000) を使い、`localhost` とポートの取り違えがないか確認してください。

### 2. ターミナルで `npm run dev` が失敗する

- **`Missing script: "dev"`**: `chat-ui` の外（例: 親フォルダだけ）で `npm run dev` している。`cd chat-ui` してから実行するか、親フォルダに [package.json](../package.json) がある場合はそこで `npm run dev`（`chat-ui` へ委譲）。
- **ポート占有**（例: `EADDRINUSE`）: 別プロセスが 3000 を使用中。該当プロセスを終了するか、`PORT=3001 npm run dev` のように変更し、ブラウザの URL もそのポートに合わせる。
- **Node のバージョン**: Next.js が要求する Node バージョンに合わせる（[Node.js](https://nodejs.org/) の LTS 推奨）。

### 3. ページは開くが、送信すると「エラー: OPENAI_API_KEY is not configured」

`.env.local` に `OPENAI_API_KEY` が未設定です。[`.env.local.example`](.env.local.example) を参考に設定し、**変更後は開発サーバーを再起動**してください。

### 4. チャットに別の API エラー（OpenAI 側）

キーの無効・クレジット・レート制限・モデル名の誤りなどが考えられます。ターミナルの `API /api/chat error:` ログと、OpenAI ダッシュボードでキー・課金・モデル利用可否を確認してください。

### 5. Supabase（会話が保存されない・ログインできない）

URL/キー未設定、`002_auth_and_rls.sql` 未実行、またはメール確認が必須で未確認の場合、会話の保存やログインに失敗します。上記「Supabase プロジェクトの作成」と **002 マイグレーション**、Authentication の Email 設定を確認してください。

### 6. 「接続できない」・Simple Browser が真っ白

サーバーが起動していない、または URL のホスト/ポートが違います。ターミナルに `Ready` が表示されたアドレスで開いてください。

### 7. 送信すると「通信エラー」や `Failed to fetch`（API に届いていない）

**原因:** ブラウザで開いている **ページの URL** と、Next が API を提供している **オリジン** が一致していない（プレビュー・ポート転送・別タブだけ `localhost` など）。相対パス `/api/chat` は「今のページのホスト」に送られるため、サーバーに届かないことがあります。

**対応:**

1. **まず** ターミナルに表示された URL（例 [http://127.0.0.1:3000](http://127.0.0.1:3000)）をアドレスバーにそのまま入力して開く。
2. 同じオリジンで [http://127.0.0.1:3000/api/health](http://127.0.0.1:3000/api/health) を開き、`ok` と `openaiConfigured` が JSON で返るか確認する。
3. どうしてもプレビュー側の URL でページを開く必要がある場合は、`.env.local` に `NEXT_PUBLIC_API_ORIGIN=http://127.0.0.1:3000`（**実際のポート**に合わせる）を書き、サーバーを再起動する。[`.env.local.example`](.env.local.example) 参照。開発時は `/api/chat` がブラウザの `Origin` に合わせて CORS を返します。

### 切り分けの流れ

```mermaid
flowchart TD
  A[エラーはどこ?] --> B[ターミナル]
  A --> C[ブラウザ全体]
  A --> D[チャット欄のメッセージ]
  B --> B1[ポート / Node / ビルド失敗を確認]
  C --> C1[ISEなら本番ビルド起動を試す]
  D --> D1[OPENAI_API_KEY と API ログを確認]
```

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
