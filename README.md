This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## チャットUIの起動方法（推奨）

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
2. プロジェクトの **Settings → API** で **Project URL** と **anon public** キーをコピーする。
3. `.env.local.example` を `.env.local` にコピーし、`NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` を設定する。

4. **テーブル作成**: Supabase ダッシュボードの **SQL Editor** で `supabase/migrations/001_create_tables.sql` の内容を実行する（users, conversations, messages が作成される）。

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
