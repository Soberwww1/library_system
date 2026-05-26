"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function ReservationsPage() {
  const router = useRouter();
  const [list, setList] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }
    (async () => {
      try {
        const data = await apiFetch("/api/me/reservations");
        setList(data.list || []);
      } catch (e) {
        setErr(e.message);
      }
    })();
  }, [router]);

  return (
    <div className="space-y-4 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">预约管理</h1>
        <p className="mt-1 text-sm text-slate-500">当前登录用户最近 50 条座位预约记录</p>
      </div>
      {err ? <p className="text-sm text-red-600">{err}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">分区</th>
              <th className="px-4 py-3 font-medium">座位</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 font-medium">开始时间</th>
              <th className="px-4 py-3 font-medium">结束时间</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.reservationId} className="border-b border-slate-50 last:border-0">
                <td className="px-4 py-2.5">{r.areaName}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{r.seatNo}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.status === "reserved"
                        ? "bg-red-100 text-red-700"
                        : r.status === "leave"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {r.status === "reserved" ? "已预约" : r.status === "leave" ? "暂离" : "已取消"}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-slate-600">{r.startTime ? new Date(r.startTime).toLocaleString() : "-"}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.endTime ? new Date(r.endTime).toLocaleString() : "-"}</td>
              </tr>
            ))}
            {!list.length && !err ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  暂无记录
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
