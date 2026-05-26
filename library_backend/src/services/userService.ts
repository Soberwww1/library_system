import { pool } from "../config/db";
import { AppError } from "../middleware/errorHandler";

type UserProfileRow = {
  userId: number;
  studentId: string;
  username: string;
  role: string;
  avatar: string | null;
  createdAt: string;
  updatedAt: string;
};

export async function getCurrentUser(userId: number) {
  const [rows] = await pool.query(
    `SELECT
       id AS userId,
       student_id AS studentId,
       username,
       role,
       avatar,
       created_at AS createdAt,
       updated_at AS updatedAt
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId],
  );

  const users = rows as UserProfileRow[];
  if (!users.length) {
    throw new AppError("用户不存在", 404);
  }

  return {
    ...users[0],
    displayName: users[0].username,
  };
}

export async function updateAvatar(userId: number, avatarBase64: string) {
  if (avatarBase64.length > 500000) {
    throw new AppError("头像文件过大", 400);
  }
  await pool.query("UPDATE users SET avatar = ? WHERE id = ?", [avatarBase64, userId]);
  return getCurrentUser(userId);
}

export async function updateNickname(userId: number, displayName: string) {
  const name = displayName.trim();
  if (!name) {
    throw new AppError("昵称不能为空", 400);
  }

  if (name.length > 64) {
    throw new AppError("昵称不能超过 64 个字符", 400);
  }

  await pool.query("UPDATE users SET username = ? WHERE id = ?", [name, userId]);
  return getCurrentUser(userId);
}

export async function updatePassword(userId: number, oldPassword: string, newPassword: string) {
  if (!oldPassword || !newPassword) {
    throw new AppError("请输入原密码和新密码", 400);
  }

  if (newPassword.length < 6) {
    throw new AppError("新密码至少 6 位", 400);
  }

  const [rows] = await pool.query("SELECT password FROM users WHERE id = ? LIMIT 1", [userId]);
  const users = rows as { password: string }[];

  if (!users.length) {
    throw new AppError("用户不存在", 404);
  }

  if (users[0].password !== oldPassword) {
    throw new AppError("原密码错误", 400);
  }

  await pool.query("UPDATE users SET password = ? WHERE id = ?", [newPassword, userId]);
}
