require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool } = require('./db');
const { signToken, verifyToken, authMiddleware } = require('./token');

const app = express();
app.use(cors());
app.use(express.json());

async function tryLockSeat() {
  return true;
}

async function unlockSeat() {}

async function getSeatHolder() {
  return null;
}

function optionalAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  req.userId = token ? verifyToken(token) : null;
  next();
}

const STUDENT_IDS = new Set([
  '2022109348',
  '2022109429',
  '2022109341',
  '2022109161',
  '2022109528',
  '2022109538',
  '2022109401',
  '2022109549',
  '2022019235',
]);

const LIBRARY_ROOMS = [
  { floor: 1, roomId: '1A', roomName: '一层大阅览室', zone: 'A', cols: 42, rows: 10 },
  { floor: 2, roomId: '2A', roomName: '二层第一阅览室', zone: 'A', cols: 22, rows: 8 },
  { floor: 2, roomId: '2B', roomName: '二层第二阅览室', zone: 'B', cols: 22, rows: 8 },
  { floor: 3, roomId: '3A', roomName: '三层第一阅览室', zone: 'A', cols: 22, rows: 8 },
  { floor: 3, roomId: '3B', roomName: '三层第二阅览室', zone: 'B', cols: 22, rows: 8 },
  { floor: 4, roomId: '4A', roomName: '四层第一阅览室', zone: 'A', cols: 22, rows: 8 },
  { floor: 4, roomId: '4B', roomName: '四层第二阅览室', zone: 'B', cols: 22, rows: 8 },
  { floor: 5, roomId: '5A', roomName: '五层第一阅览室', zone: 'A', cols: 22, rows: 8 },
  { floor: 5, roomId: '5B', roomName: '五层第二阅览室', zone: 'B', cols: 22, rows: 8 },
];

function createSeatSeedRows() {
  let id = 1;

  return LIBRARY_ROOMS.flatMap(({ floor, roomId, roomName, zone, cols, rows }) =>
    Array.from({ length: rows }, (_, rowIndex) =>
      Array.from({ length: cols }, (_, colIndex) => {
        const x = colIndex + 1;
        const y = rowIndex + 1;
        return {
          id: id++,
          seatCode: `${roomId}-${String(y).padStart(2, '0')}-${String(x).padStart(2, '0')}`,
          status: 'free',
          x,
          y,
          floor,
          roomId,
          roomName,
          zone,
        };
      }),
    ).flat(),
  );
}

const MOCK_SEATS = createSeatSeedRows();
const MOCK_SEAT_MAP = new Map(MOCK_SEATS.map((seat) => [seat.id, seat]));

async function ensureSeatReservationSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS seats (
      id INT UNSIGNED NOT NULL,
      seat_code VARCHAR(32) NOT NULL,
      status ENUM('free', 'reserved', 'leave') NOT NULL DEFAULT 'free',
      x INT UNSIGNED NOT NULL,
      y INT UNSIGNED NOT NULL,
      floor_no INT UNSIGNED NOT NULL,
      room_id VARCHAR(16) NOT NULL,
      room_name VARCHAR(128) NOT NULL,
      zone VARCHAR(16) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uk_seat_code (seat_code),
      KEY idx_floor_room (floor_no, room_id),
      KEY idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reservations (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      seat_id INT UNSIGNED NOT NULL,
      user_id INT UNSIGNED NOT NULL,
      status ENUM('reserved', 'leave', 'cancelled') NOT NULL DEFAULT 'reserved',
      reserved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      cancelled_at DATETIME DEFAULT NULL,
      PRIMARY KEY (id),
      KEY idx_user_status (user_id, status),
      KEY idx_seat_status (seat_id, status),
      CONSTRAINT fk_reservations_seat FOREIGN KEY (seat_id) REFERENCES seats (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_reservations_user FOREIGN KEY (user_id) REFERENCES user_info (user_id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM seats');
  if (Number(count) === 0) {
    const values = MOCK_SEATS.map((seat) => [
      seat.id,
      seat.seatCode,
      'free',
      seat.x,
      seat.y,
      seat.floor,
      seat.roomId,
      seat.roomName,
      seat.zone,
    ]);
    await pool.query(
      `INSERT INTO seats
       (id, seat_code, status, x, y, floor_no, room_id, room_name, zone)
       VALUES ?`,
      [values],
    );
  }
}

async function ensureReserveTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS seat_reserve_record (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      seat_id INT UNSIGNED NOT NULL,
      seat_code VARCHAR(32) NOT NULL,
      floor_no INT UNSIGNED NOT NULL,
      room_id VARCHAR(16) NOT NULL,
      room_name VARCHAR(128) NOT NULL,
      student_no VARCHAR(64) DEFAULT NULL,
      status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
      reserved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_seat_status (seat_id, status),
      KEY idx_student_status (student_no, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function ensureUserProfileColumns() {
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME AS columnName
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_info'`,
  );
  const columns = new Set(rows.map((row) => row.columnName));

  if (!columns.has('updated_at')) {
    await pool.query(
      'ALTER TABLE user_info ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
    );
  }
}

async function findOrCreateStudentUser(studentNo) {
  await ensureUserProfileColumns();
  const [rows] = await pool.query(
    'SELECT user_id, username, password, display_name, created_at, updated_at FROM user_info WHERE username = ? LIMIT 1',
    [studentNo],
  );
  if (rows.length) return rows[0];

  const displayName = `学生${studentNo.slice(-4)}`;
  const [result] = await pool.query(
    'INSERT INTO user_info (username, password, display_name) VALUES (?, ?, ?)',
    [studentNo, '123456', displayName],
  );

  return {
    user_id: result.insertId,
    username: studentNo,
    password: '123456',
    display_name: displayName,
    created_at: new Date(),
    updated_at: new Date(),
  };
}

/** 学号 + 密码登录（mock token，演示密码 123456） */
app.post('/api/auth/student-login', async (req, res) => {
  const { studentNo, password } = req.body || {};
  const sid = String(studentNo || '').trim();
  if (!sid || !password) {
    return res.status(400).json({ error: '请输入学号和密码' });
  }
  if (!STUDENT_IDS.has(sid)) {
    return res.status(401).json({ error: '学号或密码错误' });
  }

  try {
    const user = await findOrCreateStudentUser(sid);
    if (user.password !== password) {
      return res.status(401).json({ error: '学号或密码错误' });
    }

    const token = signToken(user.user_id);
    return res.json({
      token,
      studentNo: sid,
      user: {
        userId: user.user_id,
        username: user.username,
        displayName: user.display_name,
      },
      message: '登录成功',
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '登录失败' });
  }
});

/** POST /api/auth/login */
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: '请输入用户名和密码' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT user_id, username, display_name FROM user_info WHERE username = :u AND password = :p LIMIT 1',
      { u: username, p: password },
    );
    if (!rows.length) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    const user = rows[0];
    const token = signToken(user.user_id);
    return res.json({
      token,
      user: {
        userId: user.user_id,
        username: user.username,
        displayName: user.display_name,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

/** GET /api/me 当前登录用户信息 */
app.get('/api/me', authMiddleware, async (req, res) => {
  try {
    await ensureUserProfileColumns();
    const [rows] = await pool.query(
      `SELECT user_id AS userId, username, display_name AS displayName, created_at AS createdAt, updated_at AS updatedAt
       FROM user_info
       WHERE user_id = ?
       LIMIT 1`,
      [req.userId],
    );

    if (!rows.length) {
      return res.status(404).json({ error: '用户不存在' });
    }

    return res.json({ user: rows[0] });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '获取用户信息失败' });
  }
});

/** PUT /api/me/nickname 修改昵称 */
app.put('/api/me/nickname', authMiddleware, async (req, res) => {
  const displayName = String((req.body || {}).displayName || '').trim();
  if (!displayName) {
    return res.status(400).json({ error: '昵称不能为空' });
  }
  if (displayName.length > 64) {
    return res.status(400).json({ error: '昵称不能超过 64 个字符' });
  }

  try {
    await ensureUserProfileColumns();
    await pool.query('UPDATE user_info SET display_name = ? WHERE user_id = ?', [displayName, req.userId]);
    const [rows] = await pool.query(
      `SELECT user_id AS userId, username, display_name AS displayName, created_at AS createdAt, updated_at AS updatedAt
       FROM user_info
       WHERE user_id = ?
       LIMIT 1`,
      [req.userId],
    );
    return res.json({ message: '昵称修改成功', user: rows[0] });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '昵称修改失败' });
  }
});

/** PUT /api/me/password 修改密码 */
app.put('/api/me/password', authMiddleware, async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) {
    return res.status(400).json({ error: '请输入原密码和新密码' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: '新密码至少 6 位' });
  }

  try {
    await ensureUserProfileColumns();
    const [rows] = await pool.query('SELECT password FROM user_info WHERE user_id = ? LIMIT 1', [req.userId]);
    if (!rows.length) {
      return res.status(404).json({ error: '用户不存在' });
    }
    if (rows[0].password !== oldPassword) {
      return res.status(400).json({ error: '原密码错误' });
    }

    await pool.query('UPDATE user_info SET password = ? WHERE user_id = ?', [newPassword, req.userId]);
    return res.json({ message: '密码修改成功，请使用新密码登录' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '密码修改失败' });
  }
});

async function listSeatsController(req, res) {
  const floor = req.query.floor ? Number(req.query.floor) : null;
  const roomId = req.query.roomId ? String(req.query.roomId) : null;
  const userId = req.userId ? Number(req.userId) : null;

  try {
    await ensureSeatReservationSchema();

    const params = [];
    const where = [];
    if (floor) {
      where.push('s.floor_no = ?');
      params.push(floor);
    }
    if (roomId) {
      where.push('s.room_id = ?');
      params.push(roomId);
    }

    const [seats] = await pool.query(
      `SELECT
         s.id,
         s.seat_code AS seatCode,
         s.status,
         s.x,
         s.y,
         s.floor_no AS floor,
         s.room_id AS roomId,
         s.room_name AS roomName,
         s.zone,
         r.id AS reservationId,
         r.user_id AS reservedUserId,
         CASE WHEN r.user_id = ? THEN 1 ELSE 0 END AS reservedByMe
       FROM seats s
       LEFT JOIN reservations r ON r.seat_id = s.id AND r.status IN ('reserved', 'leave')
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY s.floor_no, s.room_id, s.y, s.x`,
      [userId || 0, ...params],
    );

    return res.json({
      floors: [1, 2, 3, 4, 5],
      rooms: LIBRARY_ROOMS.map(({ floor: f, roomId: rid, roomName }) => ({ floor: f, roomId: rid, roomName })),
      seats,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '座位列表加载失败' });
  }
}

async function reserveSeatController(req, res) {
  const seatId = Number(req.params.seatId || (req.body || {}).seatId);
  if (!Number.isFinite(seatId)) {
    return res.status(400).json({ error: '请提供有效 seatId' });
  }

  try {
    await ensureSeatReservationSchema();

    const [updated] = await pool.query(
      "UPDATE seats SET status = 'reserved' WHERE id = ? AND status = 'free'",
      [seatId],
    );
    if (updated.affectedRows === 0) {
      return res.status(409).json({ error: '该座位已被预约' });
    }

    try {
      const [result] = await pool.query(
        "INSERT INTO reservations (seat_id, user_id, status) VALUES (?, ?, 'reserved')",
        [seatId, req.userId],
      );
      return res.status(201).json({
        message: '预约成功',
        reservationId: result.insertId,
        seatId,
      });
    } catch (insertErr) {
      await pool.query("UPDATE seats SET status = 'free' WHERE id = ?", [seatId]);
      throw insertErr;
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '预约失败' });
  }
}

async function changeReservationStatusController(req, res, nextStatus) {
  const reservationId = Number(req.params.reservationId);
  if (!Number.isFinite(reservationId)) {
    return res.status(400).json({ error: '无效的预约 id' });
  }

  try {
    await ensureSeatReservationSchema();
    const [rows] = await pool.query(
      "SELECT id, seat_id AS seatId, status FROM reservations WHERE id = ? AND user_id = ? AND status IN ('reserved', 'leave') LIMIT 1",
      [reservationId, req.userId],
    );
    if (!rows.length) {
      return res.status(404).json({ error: '未找到可操作的预约' });
    }

    const current = rows[0];
    if (nextStatus === 'leave' && current.status !== 'reserved') {
      return res.status(400).json({ error: '只有已预约座位可以暂离' });
    }
    if (nextStatus === 'reserved' && current.status !== 'leave') {
      return res.status(400).json({ error: '只有暂离座位可以恢复' });
    }

    await pool.query('UPDATE reservations SET status = ? WHERE id = ?', [nextStatus, reservationId]);
    await pool.query('UPDATE seats SET status = ? WHERE id = ?', [nextStatus, current.seatId]);

    return res.json({
      message: nextStatus === 'leave' ? '已暂离' : '已恢复使用',
      reservationId,
      seatId: current.seatId,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '状态更新失败' });
  }
}

async function cancelReservationController(req, res) {
  const reservationId = Number(req.params.reservationId);
  if (!Number.isFinite(reservationId)) {
    return res.status(400).json({ error: '无效的预约 id' });
  }

  try {
    await ensureSeatReservationSchema();
    const [rows] = await pool.query(
      "SELECT id, seat_id AS seatId FROM reservations WHERE id = ? AND user_id = ? AND status IN ('reserved', 'leave') LIMIT 1",
      [reservationId, req.userId],
    );
    if (!rows.length) {
      return res.status(404).json({ error: '未找到可取消的预约' });
    }

    const seatId = rows[0].seatId;
    await pool.query("UPDATE reservations SET status = 'cancelled', cancelled_at = NOW() WHERE id = ?", [
      reservationId,
    ]);
    await pool.query("UPDATE seats SET status = 'free' WHERE id = ?", [seatId]);

    return res.json({ message: '已取消预约', reservationId, seatId });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '取消预约失败' });
  }
}

app.get('/api/seats', optionalAuth, listSeatsController);
app.post('/api/seats/:seatId/reserve', authMiddleware, reserveSeatController);
app.patch('/api/reservations/:reservationId/leave', authMiddleware, (req, res) =>
  changeReservationStatusController(req, res, 'leave'),
);
app.patch('/api/reservations/:reservationId/restore', authMiddleware, (req, res) =>
  changeReservationStatusController(req, res, 'reserved'),
);
app.delete('/api/reservations/:reservationId', authMiddleware, cancelReservationController);

/** GET /api/rooms 阅览室列表 */
app.get('/api/rooms', async (req, res) => {
  try {
    const [rooms] = await pool.query(
      'SELECT r.room_id AS roomId, r.room_name AS roomName, r.floor_no AS floorNo, r.remark, COUNT(s.seat_id) AS seatCount FROM room_info r LEFT JOIN seat_info s ON s.room_id = r.room_id GROUP BY r.room_id, r.room_name, r.floor_no, r.remark ORDER BY r.room_id',
    );
    return res.json({ rooms });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

/** GET /api/rooms/:roomId/seats 某阅览室座位列表 */
app.get('/api/rooms/:roomId/seats', optionalAuth, async (req, res) => {
  const roomId = Number(req.params.roomId);
  if (!Number.isFinite(roomId)) {
    return res.status(400).json({ error: '无效的阅览室 id' });
  }
  try {
    const [roomRows] = await pool.query('SELECT room_id FROM room_info WHERE room_id = ?', [roomId]);
    if (!roomRows.length) {
      return res.status(404).json({ error: '阅览室不存在' });
    }

    const [seats] = await pool.query(
      'SELECT seat_id AS seatId, room_id AS roomId, seat_code AS seatCode FROM seat_info WHERE room_id = ? ORDER BY seat_id',
      [roomId],
    );
    if (!seats.length) {
      return res.json({ roomId, seats: [] });
    }

    const ids = seats.map((s) => s.seatId);
    const [activeDb] = await pool.query(
      `SELECT seat_id AS seatId, user_id AS userId FROM reservation_record WHERE seat_id IN (${ids.map(() => '?').join(',')}) AND status = 'active'`,
      ids,
    );
    const dbMap = new Map(activeDb.map((r) => [r.seatId, r.userId]));

    const holders = await Promise.all(ids.map((id) => getSeatHolder(id)));
    const list = seats.map((s, idx) => {
      const redisUser = holders[idx] ? Number(holders[idx]) : null;
      const dbUser = dbMap.get(s.seatId) ?? null;
      const holder = redisUser ?? dbUser;
      const occupied = holder != null && holder !== '';
      const reservedByMe = req.userId != null && holder === Number(req.userId);
      return {
        ...s,
        occupied,
        holderUserId: occupied ? holder : null,
        reservedByMe,
      };
    });

    return res.json({ roomId, seats: list });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库或 Redis 错误' });
  }
});

/** GET /api/me/reservation 当前用户有效预约（便于前端展示） */
app.get('/api/me/reservation', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT rr.reservation_id AS reservationId, rr.seat_id AS seatId, rr.reserved_at AS reservedAt,
              s.seat_code AS seatCode, s.room_id AS roomId, rm.room_name AS roomName
       FROM reservation_record rr
       JOIN seat_info s ON s.seat_id = rr.seat_id
       JOIN room_info rm ON rm.room_id = s.room_id
       WHERE rr.user_id = ? AND rr.status = 'active' ORDER BY rr.reservation_id DESC LIMIT 1`,
      [req.userId],
    );
    return res.json({ reservation: rows[0] || null });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

/** POST /api/reservations 预约座位 body: { seatId } */
app.post('/api/reservations', authMiddleware, async (req, res) => {
  const seatId = Number((req.body || {}).seatId);
  if (!Number.isFinite(seatId)) {
    return res.status(400).json({ error: '请提供 seatId' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [dupUser] = await conn.query(
      "SELECT reservation_id FROM reservation_record WHERE user_id = ? AND status = 'active' LIMIT 1",
      [req.userId],
    );
    if (dupUser.length) {
      await conn.rollback();
      return res.status(409).json({ error: '每人同时仅可保留一个有效座位，请先释放' });
    }

    const [exist] = await conn.query(
      "SELECT reservation_id FROM reservation_record WHERE seat_id = ? AND status = 'active' LIMIT 1",
      [seatId],
    );
    if (exist.length) {
      await conn.rollback();
      return res.status(409).json({ error: '该座位已被预约' });
    }

    const [seatRows] = await conn.query('SELECT seat_id FROM seat_info WHERE seat_id = ?', [seatId]);
    if (!seatRows.length) {
      await conn.rollback();
      return res.status(404).json({ error: '座位不存在' });
    }

    const locked = await tryLockSeat(seatId, req.userId);
    if (!locked) {
      await conn.rollback();
      return res.status(409).json({ error: '该座位正在被占用（Redis 锁），请稍后重试' });
    }

    try {
      const [r] = await conn.query(
        "INSERT INTO reservation_record (user_id, seat_id, status) VALUES (?, ?, 'active')",
        [req.userId, seatId],
      );
      await conn.commit();
      return res.status(201).json({
        reservationId: r.insertId,
        seatId,
        message: '预约成功',
      });
    } catch (insertErr) {
      await conn.rollback();
      await unlockSeat(seatId);
      console.error(insertErr);
      return res.status(500).json({ error: '写入预约失败' });
    }
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return res.status(500).json({ error: '服务器错误' });
  } finally {
    conn.release();
  }
});

/** DELETE /api/reservations/:reservationId 释放座位 */
app.delete('/api/reservations/:reservationId', authMiddleware, async (req, res) => {
  const rid = Number(req.params.reservationId);
  if (!Number.isFinite(rid)) {
    return res.status(400).json({ error: '无效的预约 id' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT reservation_id, seat_id FROM reservation_record WHERE reservation_id = ? AND user_id = ? AND status = 'active' FOR UPDATE",
      [rid, req.userId],
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ error: '未找到可释放的预约' });
    }
    const seatId = rows[0].seat_id;
    await conn.query(
      "UPDATE reservation_record SET status = 'released', released_at = NOW() WHERE reservation_id = ?",
      [rid],
    );
    await conn.commit();
    await unlockSeat(seatId);
    return res.json({ message: '已释放座位', seatId });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return res.status(500).json({ error: '服务器错误' });
  } finally {
    conn.release();
  }
});

function pctDelta(cur, prev) {
  const p = Number(prev) || 0;
  const c = Number(cur) || 0;
  if (p === 0) return c > 0 ? 100 : 0;
  return Math.round(((c - p) / p) * 1000) / 10;
}

/** GET /api/stats/dashboard 数据大屏（聚合真实库表 + 少量补点便于图表不为空） */
app.get('/api/stats/dashboard', async (req, res) => {
  try {
    const [[{ n: seatCount }]] = await pool.query('SELECT COUNT(*) AS n FROM seat_info');
    const [[{ n: realtimeSeated }]] = await pool.query(
      "SELECT COUNT(*) AS n FROM reservation_record WHERE status = 'active'",
    );
    const [[{ n: todayReservations }]] = await pool.query(
      'SELECT COUNT(*) AS n FROM reservation_record WHERE DATE(reserved_at) = CURDATE()',
    );
    const [[{ n: yesterdayReservations }]] = await pool.query(
      'SELECT COUNT(*) AS n FROM reservation_record WHERE DATE(reserved_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)',
    );

    const utilizationPercent = seatCount ? Math.round((realtimeSeated / seatCount) * 1000) / 10 : 0;
    const todayVisitors = Math.max(realtimeSeated, Math.floor(Number(todayReservations) * 0.85));

    const [todayHourRows] = await pool.query(
      'SELECT HOUR(reserved_at) AS h, COUNT(*) AS c FROM reservation_record WHERE DATE(reserved_at) = CURDATE() GROUP BY HOUR(reserved_at)',
    );
    const [yesterdayHourRows] = await pool.query(
      'SELECT HOUR(reserved_at) AS h, COUNT(*) AS c FROM reservation_record WHERE DATE(reserved_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY) GROUP BY HOUR(reserved_at)',
    );
    const todayHourly = Array(24).fill(0);
    const yesterdayHourly = Array(24).fill(0);
    todayHourRows.forEach((r) => {
      todayHourly[Number(r.h)] = Number(r.c);
    });
    yesterdayHourRows.forEach((r) => {
      yesterdayHourly[Number(r.h)] = Number(r.c);
    });

    const base = Math.max(1, Number(realtimeSeated) || 0);
    let lineToday = todayHourly.map((v) => Math.min(Number(seatCount), v * 6 + Math.floor(base * 0.3)));
    let lineYesterday = yesterdayHourly.map((v) => Math.min(Number(seatCount), v * 6 + Math.floor(base * 0.25)));
    if (lineToday.every((v) => v === 0) && lineYesterday.every((v) => v === 0)) {
      for (let h = 8; h <= 21; h += 1) {
        const bell = 1 - Math.abs(h - 15) / 8;
        lineToday[h] = Math.round(base + bell * (Number(seatCount) * 0.15));
        lineYesterday[h] = Math.round(lineToday[h] * 0.88);
      }
    }

    const barLabels = [];
    const barToday = [];
    const barYesterday = [];
    for (let s = 0; s < 24; s += 2) {
      barLabels.push(`${String(s).padStart(2, '0')}:00`);
      barToday.push(todayHourly[s] + (todayHourly[s + 1] || 0));
      barYesterday.push(yesterdayHourly[s] + (yesterdayHourly[s + 1] || 0));
    }

    const idle = Math.max(0, Number(seatCount) - Number(realtimeSeated));
    const donut = {
      idle,
      occupied: Number(realtimeSeated),
      away: 0,
    };

    const dRes = pctDelta(todayReservations, yesterdayReservations);

    const [seatRows] = await pool.query(
      `SELECT s.room_id AS roomId, rm.room_name AS roomName, s.seat_code AS seatCode,
              rr.reservation_id IS NOT NULL AS occupied
       FROM seat_info s
       JOIN room_info rm ON rm.room_id = s.room_id
       LEFT JOIN reservation_record rr ON rr.seat_id = s.seat_id AND rr.status = 'active'
       ORDER BY s.room_id, s.seat_id`,
    );
    const zoneMap = new Map();
    seatRows.forEach((row) => {
      const m = /^R(\d+)C(\d+)$/i.exec(row.seatCode || '');
      const rnum = m ? Number(m[1]) : 1;
      const key = `${row.roomId}|${rnum}`;
      if (!zoneMap.has(key)) zoneMap.set(key, { roomId: row.roomId, roomName: row.roomName, row: rnum, total: 0, occ: 0 });
      const z = zoneMap.get(key);
      z.total += 1;
      if (row.occupied) z.occ += 1;
    });
    const roomsOrder = [...new Set(seatRows.map((r) => r.roomId))];
    const rowNums = [...new Set([...zoneMap.values()].map((z) => z.row))].sort((a, b) => a - b);
    const heatmapX = rowNums.map((n) => `第${n}排`);
    const heatmapY = roomsOrder.map((id) => seatRows.find((r) => r.roomId === id)?.roomName || `阅览室${id}`);
    const heatmap = [];
    roomsOrder.forEach((rid, yi) => {
      rowNums.forEach((rn, xi) => {
        const cell = zoneMap.get(`${rid}|${rn}`);
        const pct = cell && cell.total ? Math.round((cell.occ / cell.total) * 100) : 0;
        heatmap.push([xi, yi, pct]);
      });
    });

    const updatedAt = new Date().toISOString();

    return res.json({
      updatedAt,
      kpis: {
        realtimeSeated: Number(realtimeSeated),
        todayReservations: Number(todayReservations),
        todayVisitors,
        utilizationPercent,
        deltaSeated: Math.round(dRes * 0.7 * 10) / 10,
        deltaReservations: dRes,
        deltaVisitors: Math.round(dRes * 0.85 * 10) / 10,
        deltaUtilization: Math.round(dRes * 0.55 * 10) / 10,
      },
      lineHours: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`),
      lineToday,
      lineYesterday,
      barLabels,
      barToday,
      barYesterday,
      donut,
      heatmap,
      heatmapX,
      heatmapY,
      seatCount: Number(seatCount),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

/** GET /api/me/reservations 当前用户预约记录（最近） */
app.get('/api/me/reservations', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT rr.reservation_id AS reservationId, rr.seat_id AS seatId, rr.status,
              rr.reserved_at AS reservedAt, rr.released_at AS releasedAt,
              s.seat_code AS seatCode, rm.room_name AS roomName
       FROM reservation_record rr
       JOIN seat_info s ON s.seat_id = rr.seat_id
       JOIN room_info rm ON rm.room_id = s.room_id
       WHERE rr.user_id = ?
       ORDER BY rr.reserved_at DESC
       LIMIT 50`,
      [req.userId],
    );
    return res.json({ list: rows });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

/** GET /api/stats/summary 简单统计数据（可视化用） */
app.get('/api/stats/summary', async (req, res) => {
  try {
    const [[cntRoom]] = await pool.query('SELECT COUNT(*) AS n FROM room_info');
    const [[cntSeat]] = await pool.query('SELECT COUNT(*) AS n FROM seat_info');
    const [[cntRes]] = await pool.query(
      "SELECT COUNT(*) AS n FROM reservation_record WHERE status = 'active'",
    );
    const [byRoom] = await pool.query(
      `SELECT r.room_id AS roomId, r.room_name AS roomName,
              COUNT(s.seat_id) AS totalSeats,
              SUM(CASE WHEN rr.status = 'active' THEN 1 ELSE 0 END) AS reservedSeats
       FROM room_info r
       LEFT JOIN seat_info s ON s.room_id = r.room_id
       LEFT JOIN reservation_record rr ON rr.seat_id = s.seat_id AND rr.status = 'active'
       GROUP BY r.room_id, r.room_name
       ORDER BY r.room_id`,
    );
    return res.json({
      roomCount: cntRoom.n,
      seatCount: cntSeat.n,
      activeReservationCount: cntRes.n,
      byRoom,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '数据库错误' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'library_backend' });
});

const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, () => {
  console.log(`后端已启动 http://localhost:${PORT}`);
});
