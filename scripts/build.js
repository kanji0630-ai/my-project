#!/usr/bin/env node
/**
 * ビルドを実行し、ログを build.log に保存します。
 * ターミナルに何も出なくても、build.log で進捗を確認できます。
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const logPath = path.join(process.cwd(), "build.log");
const logStream = fs.createWriteStream(logPath, { flags: "w" });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  logStream.write(line);
  try {
    process.stdout.write(msg + "\n");
  } catch (_) {}
}

log("ビルドを開始しています...");

const child = spawn("npx", ["next", "build"], {
  cwd: process.cwd(),
  stdio: ["inherit", "pipe", "pipe"],
  shell: false,
});

child.stdout.on("data", (data) => {
  const s = data.toString();
  logStream.write(s);
  try {
    process.stdout.write(s);
  } catch (_) {}
});

child.stderr.on("data", (data) => {
  const s = data.toString();
  logStream.write(s);
  try {
    process.stderr.write(s);
  } catch (_) {}
});

child.on("close", (code) => {
  log("\n---");
  if (code === 0) {
    log("ビルドが完了しました。");
  } else {
    log("ビルドがエラーで終了しました（コード: " + code + "）。");
  }
  log("詳細は build.log を確認してください。");
  logStream.end();
  process.exit(code ?? 1);
});

child.on("error", (err) => {
  log("ビルドの起動に失敗しました: " + err.message);
  logStream.end();
  process.exit(1);
});
