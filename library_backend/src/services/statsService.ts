import { pool } from "../config/db";

function percentDelta(current: number, previous: number) {
  if (!previous) {
    return current > 0 ? 100 : 0;
  }

  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export async function getSummaryStats() {
  const [roomResult] = await pool.query(
    "SELECT COUNT(DISTINCT SUBSTRING_INDEX(seat_no, '-', 1)) AS roomCount FROM seats",
  );
  const [seatResult] = await pool.query("SELECT COUNT(*) AS seatCount FROM seats");
  const [activeResult] = await pool.query(
    "SELECT COUNT(*) AS activeReservationCount FROM reservations WHERE status IN ('reserved', 'leave')",
  );
  const roomRows = roomResult as { roomCount: number }[];
  const seatRows = seatResult as { seatCount: number }[];
  const activeRows = activeResult as { activeReservationCount: number }[];

  return {
    roomCount: Number(roomRows[0]?.roomCount || 0),
    seatCount: Number(seatRows[0]?.seatCount || 0),
    activeReservationCount: Number(activeRows[0]?.activeReservationCount || 0),
  };
}

export async function getDashboardStats() {
  const [seatResult] = await pool.query("SELECT COUNT(*) AS count FROM seats");
  const [reservedResult] = await pool.query(
    "SELECT COUNT(*) AS count FROM seats WHERE status = 'reserved'",
  );
  const [leaveResult] = await pool.query(
    "SELECT COUNT(*) AS count FROM seats WHERE status = 'leave'",
  );
  const [todayResult] = await pool.query(
    "SELECT COUNT(*) AS count FROM reservations WHERE DATE(created_at) = CURDATE()",
  );
  const [yesterdayResult] = await pool.query(
    "SELECT COUNT(*) AS count FROM reservations WHERE DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)",
  );
  const seatRows = seatResult as { count: number }[];
  const reservedRows = reservedResult as { count: number }[];
  const leaveRows = leaveResult as { count: number }[];
  const todayRows = todayResult as { count: number }[];
  const yesterdayRows = yesterdayResult as { count: number }[];

  const seatCount = Number(seatRows[0]?.count || 0);
  const reservedCount = Number(reservedRows[0]?.count || 0);
  const leaveCount = Number(leaveRows[0]?.count || 0);
  const realtimeSeated = reservedCount + leaveCount;
  const utilizationPercent = seatCount ? Number(((realtimeSeated / seatCount) * 100).toFixed(1)) : 0;
  const todayReservations = Number(todayRows[0]?.count || 0);
  const yesterdayReservations = Number(yesterdayRows[0]?.count || 0);

  const [timeRows] = await pool.query(
    `SELECT DATE(created_at) AS statDate, HOUR(created_at) AS hour, COUNT(*) AS count
     FROM reservations
     WHERE DATE(created_at) IN (CURDATE(), DATE_SUB(CURDATE(), INTERVAL 1 DAY))
     GROUP BY DATE(created_at), HOUR(created_at)
     ORDER BY DATE(created_at), HOUR(created_at)`,
  );

  const todaySeries = Array(24).fill(0);
  const yesterdaySeries = Array(24).fill(0);
  const todayText = new Date().toISOString().slice(0, 10);

  (timeRows as { statDate: string; hour: number; count: number }[]).forEach((row) => {
    const rowDate = String(row.statDate).slice(0, 10);
    if (rowDate === todayText) {
      todaySeries[Number(row.hour)] = Number(row.count);
    } else {
      yesterdaySeries[Number(row.hour)] = Number(row.count);
    }
  });

  const [statusRows] = await pool.query(
    `SELECT status, COUNT(*) AS count
     FROM seats
     GROUP BY status`,
  );

  const donut = { idle: 0, occupied: 0, away: 0 };
  (statusRows as { status: string; count: number }[]).forEach((row) => {
    if (row.status === "free") donut.idle = Number(row.count);
    if (row.status === "reserved") donut.occupied = Number(row.count);
    if (row.status === "leave") donut.away = Number(row.count);
  });

  const [heatRows] = await pool.query(
    `SELECT seat_no AS seatNo, status
     FROM seats
     ORDER BY seat_no`,
  );

  const areaMap = new Map<string, { total: number; used: number }>();
  (heatRows as { seatNo: string; status: string }[]).forEach((row) => {
    const area = row.seatNo.split("-")[0];
    if (!areaMap.has(area)) {
      areaMap.set(area, { total: 0, used: 0 });
    }
    const current = areaMap.get(area)!;
    current.total += 1;
    if (row.status !== "free") {
      current.used += 1;
    }
  });

  const heatmapX = ["使用率"];
  const heatmapY = [...areaMap.keys()];
  const heatmap = heatmapY.map((area, index) => {
    const item = areaMap.get(area)!;
    const percentage = item.total ? Math.round((item.used / item.total) * 100) : 0;
    return [0, index, percentage];
  });

  const lineHours = Array.from({ length: 24 }, (_, index) => `${String(index).padStart(2, "0")}:00`);
  const barLabels = Array.from({ length: 12 }, (_, index) => `${String(index * 2).padStart(2, "0")}:00`);
  const barToday = Array.from({ length: 12 }, (_, index) => todaySeries[index * 2] + todaySeries[index * 2 + 1]);
  const barYesterday = Array.from(
    { length: 12 },
    (_, index) => yesterdaySeries[index * 2] + yesterdaySeries[index * 2 + 1],
  );
  const deltaReservations = percentDelta(todayReservations, yesterdayReservations);

  return {
    updatedAt: new Date().toISOString(),
    kpis: {
      realtimeSeated,
      todayReservations,
      todayVisitors: realtimeSeated,
      utilizationPercent,
      deltaSeated: deltaReservations,
      deltaReservations,
      deltaVisitors: deltaReservations,
      deltaUtilization: deltaReservations,
    },
    lineHours,
    lineToday: todaySeries,
    lineYesterday: yesterdaySeries,
    barLabels,
    barToday,
    barYesterday,
    donut,
    heatmap,
    heatmapX,
    heatmapY,
    seatCount,
  };
}
