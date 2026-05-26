"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function WorkbenchPage() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch("/api/stats/summary", { skipAuth: true });
        setS(data);
      } catch (e) {
        setErr(e.message);
      }
    })();
  }, []);

  return (
    <div className="space-y-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">工作台</h1>
        <p className="mt-1 text-sm text-slate-500">概览与快捷入口</p>
      </div>

      {err ? <p className="text-sm text-red-600">无法加载统计：{err}</p> : null}

      {s ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { k: "阅览室", v: s.roomCount },
            { k: "座位总数", v: s.seatCount },
            { k: "当前已约", v: s.activeReservationCount },
          ].map((x) => (
            <div key={x.k} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{x.k}</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900">{x.v}</p>
            </div>
          ))}
        </div>
      ) : !err ? (
        <p className="text-slate-500">加载中…</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/seats"
          className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow hover:bg-blue-700"
        >
          打开座位预约
        </Link>
        <Link
          href="/analytics"
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          数据可视化大屏
        </Link>
        <Link href="/reservations" className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50">
          我的预约记录
        </Link>
      </div>
    </div>
  );
}
