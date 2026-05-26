import { pool } from "../config/db";
import { AppError } from "../middleware/errorHandler";

type SeatRow = {
  id: number;
  seatNo: string;
  status: "free" | "reserved" | "leave";
  currentUserId: number | null;
  createdAt: string;
  currentUsername: string | null;
  currentStudentId: string | null;
};

function buildAreaName(seatNo: string) {
  const m = /^(\d+)(A1|A2|B1|B2)/.exec(seatNo);
  return m ? `${m[1]}F-${m[2]}` : seatNo.split("-")[0] || "A";
}

export async function getSeatList(currentUserId?: number) {
  const [rows] = await pool.query(
    `SELECT
       s.id,
       s.seat_no AS seatNo,
       s.status,
       s.current_user_id AS currentUserId,
       s.created_at AS createdAt,
       u.username AS currentUsername,
       u.student_id AS currentStudentId
     FROM seats s
     LEFT JOIN users u ON u.id = s.current_user_id
     ORDER BY s.seat_no ASC`,
  );

  const seats = (rows as SeatRow[]).map((seat) => ({
    ...seat,
    areaName: buildAreaName(seat.seatNo),
    reservedByMe: currentUserId ? Number(seat.currentUserId) === Number(currentUserId) : false,
    currentUser: seat.currentUserId
      ? {
          id: seat.currentUserId,
          username: seat.currentUsername,
          studentId: seat.currentStudentId,
        }
      : null,
  }));

  return seats;
}

export async function reserveSeat(seatId: number, userId: number, hours = 4) {
  const duration = Math.max(1, Math.min(14, hours));

  const startTime = new Date();
  const endTime = new Date(startTime.getTime() + duration * 60 * 60 * 1000);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [seatRows] = await connection.query(
      `SELECT id, seat_no AS seatNo, status, current_user_id AS currentUserId
       FROM seats
       WHERE id = ?
       FOR UPDATE`,
      [seatId],
    );
    const seats = seatRows as {
      id: number;
      seatNo: string;
      status: "free" | "reserved" | "leave";
      currentUserId: number | null;
    }[];

    if (!seats.length) {
      throw new AppError("座位不存在", 404);
    }

    const seat = seats[0];
    if (seat.status !== "free") {
      throw new AppError("当前座位不可预约", 409);
    }

    const [activeRows] = await connection.query(
      `SELECT id, seat_id AS seatId
       FROM reservations
       WHERE user_id = ? AND status IN ('reserved', 'leave')
       LIMIT 1
       FOR UPDATE`,
      [userId],
    );

    const activeReservations = activeRows as { id: number; seatId: number }[];
    if (activeReservations.length) {
      throw new AppError("您已拥有预约座位", 409);
    }

    await connection.query(
      `UPDATE seats
       SET status = 'reserved', current_user_id = ?
       WHERE id = ?`,
      [userId, seatId],
    );

    const [result] = await connection.query(
      `INSERT INTO reservations (user_id, seat_id, status, start_time, end_time)
       VALUES (?, ?, 'reserved', ?, ?)`,
      [userId, seatId, startTime, endTime],
    );

    await connection.commit();

    return {
      message: "预约成功",
      seatId,
      seatNo: seat.seatNo,
      reservationId: (result as { insertId: number }).insertId,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getActiveReservationForSeat(connection: Awaited<ReturnType<typeof pool.getConnection>>, seatId: number, userId: number) {
  const [reservationRows] = await connection.query(
    `SELECT id, status
     FROM reservations
     WHERE seat_id = ? AND user_id = ? AND status IN ('reserved', 'leave')
     ORDER BY id DESC
     LIMIT 1
     FOR UPDATE`,
    [seatId, userId],
  );

  const reservations = reservationRows as { id: number; status: "reserved" | "leave" }[];
  if (!reservations.length) {
    throw new AppError("当前用户没有该座位的有效预约", 403);
  }

  return reservations[0];
}

export async function leaveSeat(seatId: number, userId: number) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [seatRows] = await connection.query(
      `SELECT id, seat_no AS seatNo, status, current_user_id AS currentUserId
       FROM seats
       WHERE id = ?
       FOR UPDATE`,
      [seatId],
    );
    const seats = seatRows as {
      id: number;
      seatNo: string;
      status: "free" | "reserved" | "leave";
      currentUserId: number | null;
    }[];

    if (!seats.length) {
      throw new AppError("座位不存在", 404);
    }

    const seat = seats[0];
    if (seat.currentUserId !== userId) {
      throw new AppError("只有当前预约用户才可以暂离", 403);
    }
    if (seat.status !== "reserved") {
      throw new AppError("只有 reserved 状态的座位才可以暂离", 400);
    }

    const reservation = await getActiveReservationForSeat(connection, seatId, userId);
    if (reservation.status !== "reserved") {
      throw new AppError("当前预约状态不允许暂离", 400);
    }

    await connection.query("UPDATE seats SET status = 'leave' WHERE id = ?", [seatId]);
    await connection.query("UPDATE reservations SET status = 'leave' WHERE id = ?", [reservation.id]);

    await connection.commit();
    return { message: "暂离成功", seatId, seatNo: seat.seatNo };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function backSeat(seatId: number, userId: number) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [seatRows] = await connection.query(
      `SELECT id, seat_no AS seatNo, status, current_user_id AS currentUserId
       FROM seats
       WHERE id = ?
       FOR UPDATE`,
      [seatId],
    );
    const seats = seatRows as {
      id: number;
      seatNo: string;
      status: "free" | "reserved" | "leave";
      currentUserId: number | null;
    }[];

    if (!seats.length) {
      throw new AppError("座位不存在", 404);
    }

    const seat = seats[0];
    if (seat.currentUserId !== userId) {
      throw new AppError("只有当前预约用户才可以恢复座位", 403);
    }
    if (seat.status !== "leave") {
      throw new AppError("只有 leave 状态的座位才可以恢复", 400);
    }

    const reservation = await getActiveReservationForSeat(connection, seatId, userId);
    if (reservation.status !== "leave") {
      throw new AppError("当前预约状态不允许恢复", 400);
    }

    await connection.query("UPDATE seats SET status = 'reserved' WHERE id = ?", [seatId]);
    await connection.query("UPDATE reservations SET status = 'reserved' WHERE id = ?", [reservation.id]);

    await connection.commit();
    return { message: "已返回座位", seatId, seatNo: seat.seatNo };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function cancelSeatReservation(seatId: number, userId: number) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [seatRows] = await connection.query(
      `SELECT id, seat_no AS seatNo, status, current_user_id AS currentUserId
       FROM seats
       WHERE id = ?
       FOR UPDATE`,
      [seatId],
    );
    const seats = seatRows as {
      id: number;
      seatNo: string;
      status: "free" | "reserved" | "leave";
      currentUserId: number | null;
    }[];

    if (!seats.length) {
      throw new AppError("座位不存在", 404);
    }

    const seat = seats[0];
    if (seat.currentUserId !== userId) {
      throw new AppError("只有当前预约用户才可以取消预约", 403);
    }

    const reservation = await getActiveReservationForSeat(connection, seatId, userId);

    await connection.query(
      `UPDATE seats
       SET status = 'free', current_user_id = NULL
       WHERE id = ?`,
      [seatId],
    );
    await connection.query("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [reservation.id]);

    await connection.commit();
    return { message: "取消预约成功", seatId, seatNo: seat.seatNo };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getMyReservations(userId: number) {
  const [rows] = await pool.query(
    `SELECT
       r.id AS reservationId,
       r.status,
       r.start_time AS startTime,
       r.end_time AS endTime,
       r.created_at AS createdAt,
       r.updated_at AS updatedAt,
       s.id AS seatId,
       s.seat_no AS seatNo
     FROM reservations r
     INNER JOIN seats s ON s.id = r.seat_id
     WHERE r.user_id = ?
     ORDER BY r.id DESC
     LIMIT 50`,
    [userId],
  );

  return (rows as {
    reservationId: number;
    status: string;
    startTime: string;
    endTime: string;
    createdAt: string;
    updatedAt: string;
    seatId: number;
    seatNo: string;
  }[]).map((item) => ({
    ...item,
    areaName: buildAreaName(item.seatNo),
  }));
}
