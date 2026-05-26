"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ParticleField from "@/components/ui/ParticleField";

function IconBook() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeWidth="2" d="M4 19.5A2.5 2.5 0 016.5 17H20" />
      <path strokeWidth="2" d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
    </svg>
  );
}

function IconGrid() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeWidth="2" d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" />
    </svg>
  );
}

function IconMap() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeWidth="2" d="M9 20l-6-2V4l6 2 6-2 6 2v14l-6 2-6-2z" />
    </svg>
  );
}

function IconList() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeWidth="2" d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeWidth="2" d="M4 19V5M9 19V9M14 19v-6M19 19V11" />
    </svg>
  );
}

function IconGear() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3" strokeWidth="2" />
      <path
        strokeWidth="2"
        d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
      />
    </svg>
  );
}

const NAV = [
  { href: "/", label: "工作台", Icon: IconGrid },
  { href: "/seats", label: "座位预约", Icon: IconMap },
  { href: "/reservations", label: "预约管理", Icon: IconList },
  { href: "/analytics", label: "数据分析", Icon: IconChart },
  { href: "/settings", label: "个人中心", Icon: IconGear },
];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [studentNo, setStudentNo] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    setStudentNo(localStorage.getItem("displayName") || localStorage.getItem("studentNo") || "当前用户");
    setReady(true);
  }, [router]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("studentNo");
    localStorage.removeItem("displayName");
    setUserOpen(false);
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        正在检查登录状态...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      {/* 侧边栏 */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white shadow-xl transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
            <IconBook />
          </div>
          <span className="text-lg font-semibold tracking-tight">图书馆</span>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 p-3">
          {NAV.map(({ href, label, Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-white/15 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon />
                {label}
              </Link>
            );
          })}
        </nav>
        <p className="m-3 rounded-lg border border-dashed border-white/10 px-2 py-2 text-center text-[10px] text-slate-500">
          毕设演示导航
        </p>
      </aside>

      {/* 移动端遮罩 */}
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          aria-label="关闭菜单"
          onClick={() => setOpen(false)}
        />
      ) : null}

      {/* 主区域 */}
      <div className="relative flex min-h-screen flex-1 flex-col">
        {/* 背景粒子 */}
        <ParticleField
          className="absolute inset-0 z-0 h-full w-full"
          count={25}
          color="rgba(99,102,241,0.2)"
          connectDistance={200}
          speed={0.15}
        />

        {/* 头部 */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-white/10 bg-white/70 px-4 backdrop-blur-lg">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="打开菜单"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-medium text-slate-500">图书馆座位管理系统</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden max-w-xs rounded-full border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-400 backdrop-blur sm:block">
              搜索座位 / 阅览室
            </div>
            <button type="button" className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeWidth="2" d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0h6z" />
              </svg>
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
            </button>

            <div className="relative">
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 py-1 pl-1 pr-2 text-xs font-medium text-slate-700 backdrop-blur hover:bg-slate-50"
                onClick={() => setUserOpen((value) => !value)}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 text-xs font-bold text-white shadow-sm">
                  学
                </span>
                <span className="hidden sm:inline">{studentNo}</span>
              </button>

              {userOpen ? (
                <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white text-sm shadow-lg">
                  <div className="border-b border-slate-100 px-4 py-3">
                    <p className="text-xs text-slate-400">当前用户</p>
                    <p className="mt-1 font-medium text-slate-800">{studentNo}</p>
                  </div>
                  <button
                    type="button"
                    className="block w-full px-4 py-2.5 text-left text-slate-600 hover:bg-slate-50"
                    onClick={logout}
                  >
                    退出登录
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* 页面内容 */}
        <div className="relative z-10 flex-1">{children}</div>
      </div>
    </div>
  );
}
