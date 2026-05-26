"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import SeatMap from "./SeatMap";
import type { Seat, SeatsResponse, CurrentUser, ActionResponse } from "@/types/seat";

interface SeatReservationBoardProps {
  title?: string;
  description?: string;
}

export default function SeatReservationBoard({
  title = "座位预约",
  description = "可拖拽、缩放查看阅览室布局，点击空闲座位即可预约",
}: SeatReservationBoardProps) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const loadSeats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<SeatsResponse>("/api/seats");
      setSeats(data.seats || []);
      setCurrentUser(data.currentUser || null);
    } catch (error) {
      setMessage((error as Error).message || "座位列表加载失败");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  const mySeat = useMemo(() => seats.find((s) => s.reservedByMe), [seats]);
  const hasActiveReservation = useMemo(
    () => seats.some((s) => s.reservedByMe && (s.status === "reserved" || s.status === "leave")),
    [seats],
  );
  const summary = useMemo(() => {
    return seats.reduce(
      (acc, s) => {
        if (s.status === "free") acc.free++;
        else if (s.status === "reserved") acc.reserved++;
        else if (s.status === "leave") acc.leave++;
        return acc;
      },
      { free: 0, reserved: 0, leave: 0 }
    );
  }, [seats]);

  const currentUserId = currentUser?.id ?? null;

  const handleAction = useCallback(async (endpoint: string, seat: Seat, actionName: string) => {
    setSubmittingId(seat.id);
    setMessage("");
    try {
      const data = await apiFetch<ActionResponse>(endpoint, { method: "POST" });
      setMessage(data.message || `${actionName}成功`);
      setMessageType("success");
      await loadSeats();
    } catch (error) {
      setMessage((error as Error).message || `${actionName}失败`);
      setMessageType("error");
    } finally {
      setSubmittingId(null);
    }
  }, [loadSeats]);

  const handleReserve = useCallback((seat: Seat, hours: number) => {
    handleAction(`/api/seats/${seat.id}/reserve`, seat, "预约");
  }, [handleAction]);

  const handleLeave = useCallback((seat: Seat) => {
    handleAction(`/api/seats/${seat.id}/leave`, seat, "暂离");
  }, [handleAction]);

  const handleBack = useCallback((seat: Seat) => {
    handleAction(`/api/seats/${seat.id}/back`, seat, "返回座位");
  }, [handleAction]);

  const handleCancel = useCallback((seat: Seat) => {
    handleAction(`/api/seats/${seat.id}/cancel`, seat, "取消预约");
  }, [handleAction]);

  if (loading) {
    return <p className="px-6 py-10 text-center text-slate-500">正在加载座位列表...</p>;
  }

  return (
    <div className="space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <button
          type="button"
          onClick={loadSeats}
          className="w-fit rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          刷新状态
        </button>
      </div>

      {message ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <SidePanel
          currentUser={currentUser}
          mySeat={mySeat}
          summary={summary}
          onLeave={handleLeave}
          onBack={handleBack}
          onCancel={handleCancel}
          submittingId={submittingId}
        />

        <SeatMap
          seats={seats}
          currentUserId={currentUserId}
          hasActiveReservation={hasActiveReservation}
          onReserve={handleReserve}
          onLeave={handleLeave}
          onBack={handleBack}
          onCancel={handleCancel}
          submittingId={submittingId}
        />
      </div>
    </div>
  );
}

interface SidePanelProps {
  currentUser: CurrentUser | null;
  mySeat: Seat | undefined;
  summary: { free: number; reserved: number; leave: number };
  onLeave: (seat: Seat) => void;
  onBack: (seat: Seat) => void;
  onCancel: (seat: Seat) => void;
  submittingId: number | null;
}

function SidePanel({ currentUser, mySeat, summary, onLeave, onBack, onCancel, submittingId }: SidePanelProps) {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">当前用户</h2>
        <div className="mt-4 space-y-3 text-sm">
          <InfoRow label="学号" value={currentUser?.studentId || "-"} />
          <InfoRow label="用户名" value={currentUser?.username || "-"} />
          <InfoRow
            label="我的座位"
            value={
              mySeat
                ? `${mySeat.seatNo} / ${mySeat.status === "reserved" ? "已预约" : mySeat.status === "leave" ? "暂离" : "空闲"}`
                : "暂无预约"
            }
          />
        </div>

        {mySeat && mySeat.status !== "free" && (
          <div className="mt-4 flex flex-col gap-2">
            {mySeat.status === "reserved" && (
              <button
                type="button"
                onClick={() => onLeave(mySeat)}
                disabled={submittingId === mySeat.id}
                className="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-xs font-medium text-yellow-700 hover:bg-yellow-100 disabled:opacity-50"
              >
                暂离
              </button>
            )}
            {mySeat.status === "leave" && (
              <button
                type="button"
                onClick={() => onBack(mySeat)}
                disabled={submittingId === mySeat.id}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              >
                返回座位
              </button>
            )}
            <button
              type="button"
              onClick={() => onCancel(mySeat)}
              disabled={submittingId === mySeat.id}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              取消预约
            </button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">座位统计</h2>
        <div className="space-y-2">
          <StatBar label="空闲" count={summary.free} color="emerald" />
          <StatBar label="已预约" count={summary.reserved} color="red" />
          <StatBar label="暂离" count={summary.leave} color="yellow" />
        </div>
      </section>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 font-medium text-slate-800 truncate">{value}</p>
    </div>
  );
}

function StatBar({ label, count, color }: { label: string; count: number; color: "emerald" | "red" | "yellow" }) {
  const colors = {
    emerald: { bg: "bg-emerald-500", text: "text-emerald-700", light: "bg-emerald-50" },
    red: { bg: "bg-red-500", text: "text-red-700", light: "bg-red-50" },
    yellow: { bg: "bg-yellow-500", text: "text-yellow-700", light: "bg-yellow-50" },
  };
  const c = colors[color];
  return (
    <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${c.light}`}>
      <span className={`text-xs font-medium ${c.text}`}>{label}</span>
      <span className={`text-sm font-bold ${c.text}`}>{count}</span>
    </div>
  );
}
