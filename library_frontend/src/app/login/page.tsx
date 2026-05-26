"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { http } from "@/lib/http";
import ParticleField from "@/components/ui/ParticleField";

export default function LoginPage() {
  const router = useRouter();
  const [studentNo, setStudentNo] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (localStorage.getItem("token")) {
      router.replace("/");
    }
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);

    const trimmedStudentNo = studentNo.trim();

    try {
      const { data } = await http.post("/api/auth/student-login", {
        studentNo: trimmedStudentNo,
        password,
      });

      if (data?.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("studentNo", data.studentNo || trimmedStudentNo);
        if (data.user?.displayName) {
          localStorage.setItem("displayName", data.user.displayName);
        }
        router.push("/");
        router.refresh();
      } else {
        setErr("后端未返回 token");
      }
    } catch (e: any) {
      const msg = e.response?.data?.error || e.message || "登录失败";
      setErr(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-16">
      {/* 动画渐变背景 */}
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute -left-32 -top-32 h-[500px] w-[500px] animate-pulse rounded-full bg-indigo-500 blur-[120px]" />
        <div className="absolute -bottom-32 -right-32 h-[500px] w-[500px] animate-pulse rounded-full bg-violet-600 blur-[120px]" style={{ animationDelay: "2s" }} />
        <div className="absolute left-1/3 top-1/2 h-[400px] w-[400px] animate-pulse rounded-full bg-fuchsia-500 blur-[100px]" style={{ animationDelay: "4s" }} />
      </div>

      {/* 粒子 */}
      <ParticleField
        className="absolute inset-0 z-10"
        count={50}
        color="rgba(139,92,246,0.4)"
        connectDistance={150}
        speed={0.2}
      />

      {/* 登录卡片 */}
      <div className="relative z-20 w-full max-w-sm">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-600 text-2xl text-white shadow-lg shadow-indigo-500/30">
              📚
            </div>
            <h1 className="text-xl font-semibold text-white">图书馆座位预约</h1>
            <p className="mt-1 text-xs text-slate-400">使用学号登录系统</p>
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-slate-300">学号</span>
              <input
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none transition focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400/50 placeholder:text-slate-500"
                value={studentNo}
                onChange={(e) => setStudentNo(e.target.value)}
                placeholder="例如 2022109348"
                autoComplete="username"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-slate-300">密码</span>
              <input
                type="password"
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none transition focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400/50 placeholder:text-slate-500"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>

            {err ? <p className="text-sm text-red-400">{err}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/30 transition hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-400/40 disabled:opacity-50"
            >
              {loading ? "登录中..." : "登 录"}
            </button>
          </form>

          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
            可用学号：2022109348、2022109429、2022109341、2022109161、2022109528、2022109538、2022109401、2022109549、2022019235
            <br />
            密码均为 <span className="font-mono text-slate-400">123456</span>
          </p>
        </div>
      </div>
    </div>
  );
}
