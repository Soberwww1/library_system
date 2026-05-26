import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

export const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "",
  database: process.env.MYSQL_DATABASE || "library_db",
  waitForConnections: true,
  connectionLimit: 10,
});

const DEMO_STUDENTS = [
  "2022109348",
  "2022109429",
  "2022109341",
  "2022109161",
  "2022109528",
  "2022109538",
  "2022109401",
  "2022109549",
  "2022019235",
];

function createSeatSeedRows() {
  const rooms = ["A1", "A2", "B1", "B2"];
  const rows: [string, string, null][] = [];
  for (let floor = 1; floor <= 5; floor++) {
    for (const room of rooms) {
      for (let num = 1; num <= 80; num++) {
        rows.push([`${floor}${room}-${String(num).padStart(2, "0")}`, "free", null]);
      }
    }
  }
  return rows;
}

export async function ensureDatabaseSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      student_id VARCHAR(32) NOT NULL,
      username VARCHAR(64) NOT NULL,
      password VARCHAR(128) NOT NULL COMMENT '演示项目使用明文密码，正式环境请改为哈希',
      role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
      avatar VARCHAR(500) DEFAULT NULL COMMENT '头像 base64',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_student_id (student_id),
      UNIQUE KEY uk_username (username)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  try { await pool.query("ALTER TABLE users ADD COLUMN avatar VARCHAR(500) DEFAULT NULL COMMENT '头像 base64'"); } catch { /* 列已存在 */ }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS seats (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      seat_no VARCHAR(32) NOT NULL,
      status ENUM('free', 'reserved', 'leave') NOT NULL DEFAULT 'free',
      current_user_id INT UNSIGNED DEFAULT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_seat_no (seat_no),
      KEY idx_seat_status (status),
      KEY idx_current_user (current_user_id),
      CONSTRAINT fk_seats_current_user FOREIGN KEY (current_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reservations (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id INT UNSIGNED NOT NULL,
      seat_id INT UNSIGNED NOT NULL,
      status ENUM('reserved', 'leave', 'cancelled') NOT NULL DEFAULT 'reserved',
      start_time DATETIME NOT NULL,
      end_time DATETIME NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_reservation_user_status (user_id, status),
      KEY idx_reservation_seat_status (seat_id, status),
      CONSTRAINT fk_reservations_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_reservations_seat FOREIGN KEY (seat_id) REFERENCES seats (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [[userCountRows]] = await pool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS count FROM users");
  const userCount = Number(userCountRows.count || 0);
  if (userCount === 0) {
    const userValues = DEMO_STUDENTS.map((studentId, index) => [
      studentId,
      studentId,
      "123456",
      index === 0 ? "admin" : "student",
    ]);
    await pool.query(
      "INSERT INTO users (student_id, username, password, role) VALUES ?",
      [userValues],
    );
  }

  const [[seatCountRows]] = await pool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS count FROM seats");
  const seatCount = Number(seatCountRows.count || 0);
  if (seatCount === 0) {
    await pool.query("INSERT INTO seats (seat_no, status, current_user_id) VALUES ?", [createSeatSeedRows()]);
  }
}
