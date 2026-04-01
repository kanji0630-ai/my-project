import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "gpt-clone",
  description: "Chat UI powered by OpenAI",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
