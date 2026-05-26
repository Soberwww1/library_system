"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState("info");

  const loadUser = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/me");
      setUser(data.user);
      setDisplayName(data.user?.displayName || "");
      if (data.user?.displayName) localStorage.setItem("displayName", data.user.displayName);
      if (data.user?.username) localStorage.setItem("studentNo", data.user.username);
    } catch (e) {
      setMsg(e.message || "用户信息加载失败");
      setMsgType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  async function updateNickname(e) {
    e.preventDefault();
    setSavingName(true);
    setMsg("");

    try {
      const data = await apiFetch("/api/me/nickname", {
        method: "PUT",
        body: { displayName },
      });
      setUser(data.user);
      localStorage.setItem("displayName", data.user.displayName || "");
      setMsg(data.message || "昵称修改成功");
      setMsgType("success");
    } catch (e) {
      setMsg(e.message || "昵称修改失败");
      setMsgType("error");
    } finally {
      setSavingName(false);
    }
  }

  async function updatePassword(e) {
    e.preventDefault();
    setSavingPassword(true);
    setMsg("");

    try {
      const data = await apiFetch("/api/me/password", {
        method: "PUT",
        body: { oldPassword, newPassword },
      });
      setOldPassword("");
      setNewPassword("");
      setMsg(data.message || "密码修改成功");
      setMsgType("success");
    } catch (e) {
      setMsg(e.message || "密码修改失败");
      setMsgType("error");
    } finally {
      setSavingPassword(false);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("studentNo");
    localStorage.removeItem("displayName");
    router.replace("/login");
  }

  if (loading) {
    return <p className="px-6 py-10 text-center text-slate-500">正在加载个人中心...</p>;
  }

  return (
    <div className="space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">个人中心</h1>
          <p className="mt-1 text-sm text-slate-500">查看个人资料，修改昵称和登录密码。</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-fit rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          退出登录
        </button>
      </div>

      {msg ? (
        <p
          className={`rounded-lg border px-4 py-3 text-sm ${
            msgType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg}
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="relative group">
              {user?.avatar ? (
                <img src={user.avatar} alt="头像" className="h-16 w-16 rounded-2xl object-cover" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-xl font-bold text-white">
                  {(user?.displayName || user?.username || "用").slice(0, 1)}
                </div>
              )}
              <label className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-2xl bg-black/0 text-xs text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
                更换
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={savingAvatar}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 500 * 1024) {
                      setMsg("头像文件不能超过 500KB");
                      setMsgType("error");
                      return;
                    }
                    setSavingAvatar(true);
                    setMsg("");
                    try {
                      const reader = new FileReader();
                      reader.onload = async () => {
                        const base64 = reader.result;
                        const data = await apiFetch("/api/me/avatar", {
                          method: "PUT",
                          body: { avatar: base64 },
                        });
                        setUser(data.user);
                        setMsg(data.message || "头像更新成功");
                        setMsgType("success");
                      };
                      reader.readAsDataURL(file);
                    } catch (err) {
                      setMsg(err.message || "头像上传失败");
                      setMsgType("error");
                    } finally {
                      setSavingAvatar(false);
                    }
                  }}
                />
              </label>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{user?.displayName || "未设置昵称"}</h2>
              <p className="mt-1 text-sm text-slate-500">账号：{user?.username}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-400">用户 ID</p>
              <p className="mt-1 font-medium text-slate-800">{user?.userId}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-400">注册时间</p>
              <p className="mt-1 font-medium text-slate-800">{formatTime(user?.createdAt)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-400">最近更新</p>
              <p className="mt-1 font-medium text-slate-800">{formatTime(user?.updatedAt)}</p>
            </div>
          </div>
        </section>

        <div className="grid gap-5">
          <form onSubmit={updateNickname} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">修改昵称</h2>
            <label className="mt-4 flex flex-col gap-1 text-sm">
              <span className="text-slate-600">昵称</span>
              <input
                className="rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="请输入昵称"
              />
            </label>
            <button
              type="submit"
              disabled={savingName}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingName ? "保存中..." : "保存昵称"}
            </button>
          </form>

          <form onSubmit={updatePassword} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">修改密码</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-slate-600">原密码</span>
                <input
                  type="password"
                  className="rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-slate-600">新密码</span>
                <input
                  type="password"
                  className="rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingPassword ? "修改中..." : "修改密码"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
