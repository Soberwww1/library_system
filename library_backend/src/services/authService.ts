import { pool } from "../config/db";
import { AppError } from "../middleware/errorHandler";
import { generateToken } from "../middleware/auth";

type UserRow = {
  id: number;
  studentId: string;
  username: string;
  password: string;
  role: string;
  createdAt: string;
  updatedAt: string;
};

function normalizeUser(row: UserRow) {
  return {
    userId: row.id,
    studentId: row.studentId,
    username: row.username,
    role: row.role,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    displayName: row.username,
  };
}

export async function loginByStudentId(studentId: string, password: string) {
  const [rows] = await pool.query(
    `SELECT
       id,
       student_id AS studentId,
       username,
       password,
       role,
       created_at AS createdAt,
       updated_at AS updatedAt
     FROM users
     WHERE student_id = ?
     LIMIT 1`,
    [studentId],
  );

  const users = rows as UserRow[];
  if (!users.length || users[0].password !== password) {
    throw new AppError("学号或密码错误", 401);
  }

  const user = users[0];
  return {
    token: generateToken(user.id),
    studentNo: user.studentId,
    user: normalizeUser(user),
    message: "登录成功",
  };
}

export async function loginByUsername(username: string, password: string) {
  const [rows] = await pool.query(
    `SELECT
       id,
       student_id AS studentId,
       username,
       password,
       role,
       created_at AS createdAt,
       updated_at AS updatedAt
     FROM users
     WHERE username = ?
     LIMIT 1`,
    [username],
  );

  const users = rows as UserRow[];
  if (!users.length || users[0].password !== password) {
    throw new AppError("用户名或密码错误", 401);
  }

  const user = users[0];
  return {
    token: generateToken(user.id),
    user: normalizeUser(user),
    message: "登录成功",
  };
}
