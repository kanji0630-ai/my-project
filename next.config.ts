import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // プロジェクトルートを明示（複数 lockfile 時の誤検出を防ぐ）
  turbopack: {
    root: path.resolve(process.cwd()),
  },
};

export default nextConfig;
