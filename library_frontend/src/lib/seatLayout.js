/** 解析座位编号 R1C2 → { row: 1, col: 2 } */
export function parseSeatCode(code) {
  const m = /^R(\d+)C(\d+)$/i.exec(String(code || ""));
  if (!m) return { row: 1, col: 0 };
  return { row: Number(m[1]), col: Number(m[2]) };
}

/** 按排分组并每排内按列号排序 */
export function groupSeatsByRow(seats) {
  const map = new Map();
  for (const s of seats) {
    const { row, col } = parseSeatCode(s.seatCode);
    if (!map.has(row)) map.set(row, []);
    map.get(row).push({ ...s, col });
  }
  const rows = [...map.keys()].sort((a, b) => a - b);
  rows.forEach((r) => {
    map.get(r).sort((a, b) => a.col - b.col);
  });
  return { rowKeys: rows, map };
}

export function zoneLetter(row) {
  if (row < 1 || row > 26) return "?";
  return String.fromCharCode(64 + row);
}
