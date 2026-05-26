"use client";

import * as echarts from "echarts";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

function fmtTime(d) {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function Clock() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums text-cyan-100/90">{fmtTime(t)}</span>;
}

export default function AnalyticsBoard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const lineRef = useRef(null);
  const heatRef = useRef(null);
  const donutRef = useRef(null);
  const barRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const json = await apiFetch("/api/stats/dashboard", { skipAuth: true });
        setData(json);
      } catch (e) {
        setErr(e.message);
      }
    })();
  }, []);

  useEffect(() => {
    if (!data) return;
    const charts = [];
    const textStyle = { color: "#94a3b8", fontSize: 11 };

    if (lineRef.current) {
      const c = echarts.init(lineRef.current);
      c.setOption({
        textStyle,
        grid: { left: 48, right: 16, top: 28, bottom: 28 },
        tooltip: { trigger: "axis" },
        legend: { data: ["今日使用人数", "昨日使用人数"], textStyle: { color: "#cbd5e1", fontSize: 11 }, top: 0 },
        xAxis: {
          type: "category",
          data: data.lineHours,
          axisLine: { lineStyle: { color: "#334155" } },
        },
        yAxis: {
          type: "value",
          name: "人",
          splitLine: { lineStyle: { color: "#1e293b" } },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        series: [
          {
            name: "今日使用人数",
            type: "line",
            smooth: true,
            areaStyle: { color: "rgba(56,189,248,0.15)" },
            lineStyle: { color: "#38bdf8", width: 2 },
            data: data.lineToday,
          },
          {
            name: "昨日使用人数",
            type: "line",
            smooth: true,
            areaStyle: { color: "rgba(52,211,153,0.12)" },
            lineStyle: { color: "#34d399", width: 2 },
            data: data.lineYesterday,
          },
        ],
      });
      charts.push(c);
    }

    if (heatRef.current) {
      const c = echarts.init(heatRef.current);
      c.setOption({
        textStyle,
        tooltip: { position: "top" },
        grid: { left: 100, right: 24, top: 24, bottom: 40 },
        xAxis: {
          type: "category",
          data: data.heatmapX,
          splitArea: { show: true },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        yAxis: {
          type: "category",
          data: data.heatmapY,
          splitArea: { show: true },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        visualMap: {
          min: 0,
          max: 100,
          calculable: true,
          orient: "horizontal",
          left: "center",
          bottom: 0,
          inRange: { color: ["#0f172a", "#0369a1", "#f97316", "#ef4444"] },
          textStyle: { color: "#94a3b8", fontSize: 10 },
        },
        series: [
          {
            name: "拥挤度",
            type: "heatmap",
            data: data.heatmap,
            label: { show: true, color: "#e2e8f0", fontSize: 10, formatter: (p) => `${p.data[2]}%` },
          },
        ],
      });
      charts.push(c);
    }

    if (donutRef.current) {
      const c = echarts.init(donutRef.current);
      const pieData = [
        { name: "空闲", value: data.donut.idle },
        { name: "已占用", value: data.donut.occupied },
      ];
      if (data.donut.away > 0) pieData.push({ name: "暂离", value: data.donut.away });
      c.setOption({
        textStyle,
        tooltip: { trigger: "item" },
        legend: { bottom: 0, textStyle: { color: "#94a3b8", fontSize: 11 } },
        series: [
          {
            name: "座位状态",
            type: "pie",
            radius: ["42%", "68%"],
            center: ["50%", "46%"],
            label: { color: "#e2e8f0" },
            data: pieData,
            itemStyle: {
              borderColor: "#0f172a",
              borderWidth: 2,
            },
            color: ["#38bdf8", "#22d3ee", "#fbbf24"],
          },
        ],
        graphic: [
          {
            type: "text",
            left: "center",
            top: "42%",
            style: {
              text: `总座位\n${data.seatCount}`,
              fill: "#e2e8f0",
              fontSize: 13,
              textAlign: "center",
            },
          },
        ],
      });
      charts.push(c);
    }

    if (barRef.current) {
      const c = echarts.init(barRef.current);
      c.setOption({
        textStyle,
        tooltip: { trigger: "axis" },
        legend: { data: ["今日预约量", "昨日预约量"], textStyle: { color: "#cbd5e1", fontSize: 11 }, top: 0 },
        grid: { left: 40, right: 12, top: 28, bottom: 56 },
        xAxis: {
          type: "category",
          data: data.barLabels,
          axisLabel: { rotate: 35, color: "#94a3b8", fontSize: 10 },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: "#1e293b" } },
          axisLine: { lineStyle: { color: "#334155" } },
        },
        series: [
          { name: "今日预约量", type: "bar", data: data.barToday, itemStyle: { color: "#38bdf8" } },
          { name: "昨日预约量", type: "bar", data: data.barYesterday, itemStyle: { color: "#2dd4bf" } },
        ],
      });
      charts.push(c);
    }

    const onResize = () => charts.forEach((x) => x.resize());
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      charts.forEach((x) => x.dispose());
    };
  }, [data]);

  if (err) {
    return <p className="p-6 text-center text-red-400">{err}</p>;
  }
  if (!data) {
    return <p className="p-10 text-center text-slate-400">加载可视化数据…</p>;
  }

  const k = data.kpis;
  const updated = fmtTime(new Date(data.updatedAt));

  const kpiCards = [
    { title: "实时在座人数", value: `${k.realtimeSeated} 人`, delta: k.deltaSeated, spark: "#38bdf8" },
    { title: "今日预约总数", value: `${k.todayReservations} 次`, delta: k.deltaReservations, spark: "#2dd4bf" },
    { title: "今日到馆人数(估)", value: `${k.todayVisitors} 人`, delta: k.deltaVisitors, spark: "#a78bfa" },
    { title: "座位利用率", value: `${k.utilizationPercent}%`, delta: k.deltaUtilization, spark: "#fb923c" },
  ];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#020617] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-4 py-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-cyan-500/80">Smart Library</p>
          <h1 className="text-lg font-semibold text-cyan-50 sm:text-xl">智慧图书馆后台数据可视化大屏</h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Clock />
        </div>
      </header>

      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((c) => (
            <div
              key={c.title}
              className="rounded-xl border border-cyan-500/25 bg-slate-900/80 p-4 shadow-[0_0_24px_rgba(34,211,238,0.08)]"
            >
              <p className="text-xs text-cyan-100/70">{c.title}</p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-white">{c.value}</p>
              <p className={`mt-1 text-xs ${c.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                较昨日 {c.delta >= 0 ? "↑" : "↓"}
                {Math.abs(c.delta)}%
              </p>
              <div className="mt-3 h-8 w-full rounded bg-slate-800/80">
                <div
                  className="h-full rounded opacity-90"
                  style={{
                    width: `${Math.min(100, 35 + Math.abs(c.delta) * 3)}%`,
                    background: `linear-gradient(90deg, transparent, ${c.spark})`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="rounded-xl border border-cyan-500/20 bg-slate-900/60 p-3">
            <h2 className="mb-2 px-1 text-sm font-medium text-cyan-100">座位使用趋势（双轨分布）</h2>
            <div ref={lineRef} className="h-64 w-full" />
          </div>
          <div className="rounded-xl border border-cyan-500/20 bg-slate-900/60 p-3">
            <h2 className="mb-2 px-1 text-sm font-medium text-cyan-100">座位使用热力图（拥挤度）</h2>
            <div ref={heatRef} className="h-72 w-full" />
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="rounded-xl border border-cyan-500/20 bg-slate-900/60 p-3">
            <h2 className="mb-2 px-1 text-sm font-medium text-cyan-100">座位状态占比</h2>
            <div ref={donutRef} className="h-72 w-full" />
          </div>
          <div className="rounded-xl border border-cyan-500/20 bg-slate-900/60 p-3">
            <h2 className="mb-2 px-1 text-sm font-medium text-cyan-100">各时段预约量统计（2 小时粒度）</h2>
            <div ref={barRef} className="h-72 w-full" />
          </div>
        </div>
      </div>

      <footer className="border-t border-cyan-500/15 py-2 text-center text-xs text-slate-500">
        数据更新时间：{updated} · 接口 /api/stats/dashboard（库表真实聚合 + 曲线补点便于展示）
      </footer>
    </div>
  );
}
