import "./globals.css";

export const metadata = {
  title: "图书馆座位预约",
  description: "毕设演示：Express + MySQL + Redis + Next.js",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full bg-slate-100 text-slate-900">{children}</body>
    </html>
  );
}
