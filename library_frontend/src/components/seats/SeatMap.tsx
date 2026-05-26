"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Seat } from "@/types/seat";

interface SeatMapProps {
  seats: Seat[];
  currentUserId: number | null;
  hasActiveReservation: boolean;
  onReserve: (seat: Seat, hours: number) => void;
  onLeave: (seat: Seat) => void;
  onBack: (seat: Seat) => void;
  onCancel: (seat: Seat) => void;
  submittingId: number | null;
}

interface LayoutSeat extends Seat {
  x: number;
  y: number;
  floor: number;
  room: string;
  num: number;
}

const SEAT_SIZE = 42;
const SEAT_GAP = 4;
const ROW_GAP = 16;
const COLS_PER_ROW = 10;

const FLOORS = [1, 2, 3, 4, 5] as const;
const ROOMS = ["A1", "A2", "B1", "B2"] as const;

function parseSeatNo(seatNo: string) {
  const m = /^(\d+)(A1|A2|B1|B2)-(\d+)$/.exec(seatNo);
  if (!m) return { floor: 1, room: "A1" as const, num: 1 };
  return { floor: Number(m[1]), room: m[2] as typeof ROOMS[number], num: Number(m[3]) };
}

function matchesFilter(seatNo: string, floor: number, room: string) {
  const p = parseSeatNo(seatNo);
  return p.floor === floor && p.room === room;
}

function computeLayout(seats: Seat[]): LayoutSeat[] {
  return seats.map((seat) => {
    const { floor, room, num } = parseSeatNo(seat.seatNo);
    const idx = num - 1;
    const row = Math.floor(idx / COLS_PER_ROW);
    const col = idx % COLS_PER_ROW;
    const x = col * (SEAT_SIZE + SEAT_GAP) + 20;
    const y = row * (SEAT_SIZE + ROW_GAP) + 20;
    return { ...seat, x, y, floor, room, num };
  });
}

export default function SeatMap({
  seats,
  currentUserId,
  hasActiveReservation,
  onReserve,
  onLeave,
  onBack,
  onCancel,
  submittingId,
}: SeatMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [reservingSeat, setReservingSeat] = useState<Seat | null>(null);
  const [reserveHours, setReserveHours] = useState(4);
  const [tooltip, setTooltip] = useState<{ seat: LayoutSeat; x: number; y: number } | null>(null);
  const [toast, setToast] = useState("");

  const [selectedFloor, setSelectedFloor] = useState(1);
  const [selectedRoom, setSelectedRoom] = useState<typeof ROOMS[number]>("A1");

  const filteredSeats = useMemo(
    () => seats.filter((s) => matchesFilter(s.seatNo, selectedFloor, selectedRoom)),
    [seats, selectedFloor, selectedRoom],
  );

  const layoutSeats = useMemo(() => computeLayout(filteredSeats), [filteredSeats]);

  const maxX = useMemo(() => Math.max(...layoutSeats.map((s) => s.x), 0) + SEAT_SIZE + 40, [layoutSeats]);
  const maxY = useMemo(() => Math.max(...layoutSeats.map((s) => s.y), 0) + SEAT_SIZE + 40, [layoutSeats]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((prev) => Math.max(0.3, Math.min(2, prev + delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).closest("[data-seat-id]") === null) {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setPanStart({ x: pan.x, y: pan.y });
    }
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setPan({ x: panStart.x + dx, y: panStart.y + dy });
  }, [isDragging, dragStart, panStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    const handleGlobalUp = () => setIsDragging(false);
    window.addEventListener("mouseup", handleGlobalUp);
    return () => window.removeEventListener("mouseup", handleGlobalUp);
  }, []);

  const zoomIn = () => setZoom((prev) => Math.min(2, prev + 0.15));
  const zoomOut = () => setZoom((prev) => Math.max(0.3, prev - 0.15));
  const zoomReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }, [selectedFloor, selectedRoom]);

  const handleSeatClick = useCallback((seat: LayoutSeat) => {
    if (isDragging) return;
    if (seat.status === "free") {
      if (hasActiveReservation) {
        setToast("您已拥有预约座位");
        setTimeout(() => setToast(""), 3000);
        return;
      }
      setReservingSeat(seat);
      setReserveHours(4);
    }
  }, [isDragging, hasActiveReservation]);

  const confirmReserve = () => {
    if (reservingSeat) {
      onReserve(reservingSeat, reserveHours);
      setReservingSeat(null);
    }
  };

  const STATUS_COLOR = {
    free: { bg: "#d1fae5", border: "#6ee7b7", text: "#065f46" },
    reserved: { bg: "#fee2e2", border: "#fca5a5", text: "#991b1b" },
    leave: { bg: "#fef3c7", border: "#fcd34d", text: "#92400e" },
  };

  return (
    <div className="flex flex-col gap-3">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700 shadow-lg">
          {toast}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-medium text-slate-400 mb-3">选择楼层和阅览室</p>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-xs text-slate-500 w-8">楼层</span>
          {FLOORS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFloor(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
                selectedFloor === f
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {f}F
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 w-8">阅览室</span>
          {ROOMS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRoom(r)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
                selectedRoom === r
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {r}
            </button>
          ))}
          <span className="ml-auto text-xs text-slate-400">
            {selectedFloor}F-{selectedRoom} · {filteredSeats.length} 个座位
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-3 text-xs">
          <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-emerald-200 border border-emerald-400" /> 空闲</span>
          <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-red-200 border border-red-400" /> 已预约</span>
          <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-yellow-200 border border-yellow-400" /> 暂离</span>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={zoomOut} className="px-2 py-1 text-xs border rounded hover:bg-slate-100" title="缩小">−</button>
          <button type="button" onClick={zoomReset} className="px-2 py-1 text-xs border rounded hover:bg-slate-100" title="重置">{Math.round(zoom * 100)}%</button>
          <button type="button" onClick={zoomIn} className="px-2 py-1 text-xs border rounded hover:bg-slate-100" title="放大">+</button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden border border-slate-200 rounded-2xl bg-white shadow-sm select-none"
        style={{ minHeight: "calc(100vh - 420px)", maxHeight: "calc(100vh - 320px)", cursor: isDragging ? "grabbing" : "grab" }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <div
          className="absolute"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
            transition: isDragging ? "none" : "transform 0.05s ease",
          }}
        >
          <div className="relative" style={{ width: Math.max(maxX, 600), height: Math.max(maxY, 400) }}>
            {layoutSeats.map((seat) => {
              const colors = STATUS_COLOR[seat.status];
              const isMine = seat.reservedByMe;
              const isDisabled = submittingId === seat.id;

              return (
                <div
                  key={seat.id}
                  data-seat-id={seat.id}
                  className="absolute flex flex-col items-center justify-center rounded font-bold cursor-pointer transition-all duration-150 hover:ring-2 hover:ring-slate-400"
                  style={{
                    left: seat.x,
                    top: seat.y,
                    width: SEAT_SIZE,
                    height: SEAT_SIZE,
                    backgroundColor: colors.bg,
                    border: `2px solid ${colors.border}`,
                    color: colors.text,
                    opacity: isDisabled ? 0.5 : 1,
                    fontSize: 9,
                    lineHeight: 1.1,
                  }}
                  onClick={() => handleSeatClick(seat)}
                  onMouseEnter={(e) => {
                    if (!isDragging) {
                      const rect = containerRef.current?.getBoundingClientRect();
                      if (rect) {
                        setTooltip({ seat, x: e.clientX - rect.left, y: e.clientY - rect.top });
                      }
                    }
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  <span>{seat.seatNo.replace(/^.*?-/, "")}</span>
                  {isMine && seat.status !== "free" && <span className="opacity-75" style={{ fontSize: 6 }}>●</span>}
                </div>
              );
            })}

            {tooltip && !isDragging && (
              <div
                className="absolute z-50 bg-slate-800 text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none whitespace-nowrap"
                style={{ left: tooltip.x + 12, top: tooltip.y - 10 }}
              >
                <p className="font-semibold">{tooltip.seat.seatNo}</p>
                <p>状态：{STATUS_TEXT[tooltip.seat.status]}</p>
                {tooltip.seat.currentUser && (
                  <p>预约人：{tooltip.seat.currentUser.username}</p>
                )}
                {tooltip.seat.reservedByMe && tooltip.seat.status !== "free" && (
                  <p className="text-blue-300">这是我的座位</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {reservingSeat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={() => setReservingSeat(null)}>
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900">确认预约</h3>
            <p className="mt-2 text-sm text-slate-600">
              座位 <span className="font-bold text-slate-900">{reservingSeat.seatNo}</span>
            </p>
            <div className="mt-4">
              <label className="text-sm text-slate-600">预约时长（小时）</label>
              <select
                value={reserveHours}
                onChange={(e) => setReserveHours(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {Array.from({ length: 14 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>{h} 小时</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-400">最长不超过 14 小时</p>
            </div>
            <div className="mt-6 flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setReservingSeat(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmReserve}
                disabled={submittingId === reservingSeat.id}
                className="px-4 py-2 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submittingId === reservingSeat.id ? "提交中..." : "确认预约"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const STATUS_TEXT = { free: "空闲", reserved: "已预约", leave: "暂离" } as const;
