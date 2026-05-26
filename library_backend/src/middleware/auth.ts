import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db";

const JWT_SECRET = process.env.AUTH_SECRET || "library-demo-secret-change-me";

type JwtPayload = {
  userId: number;
};

export function generateToken(userId: number) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token) {
    return res.status(401).json({ message: "未登录", error: "未登录或 token 缺失" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const [rows] = await pool.query(
      `SELECT id, student_id AS studentId, username, role
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [decoded.userId],
    );

    const users = rows as { id: number; studentId: string; username: string; role: string }[];
    if (!users.length) {
      return res.status(401).json({ message: "用户不存在", error: "用户不存在" });
    }

    req.user = users[0];
    next();
  } catch (error) {
    return res.status(401).json({ message: "登录状态已失效", error: "token 无效或已过期" });
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token) {
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const [rows] = await pool.query(
      `SELECT id, student_id AS studentId, username, role
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [decoded.userId],
    );

    const users = rows as { id: number; studentId: string; username: string; role: string }[];
    if (users.length) {
      req.user = users[0];
    }
  } catch (_error) {
    req.user = undefined;
  }

  next();
}
