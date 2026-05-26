import { Request, Response } from "express";
import { AppError } from "../middleware/errorHandler";
import { loginByStudentId, loginByUsername } from "../services/authService";

export async function studentLogin(req: Request, res: Response) {
  const studentNo = String(req.body?.studentNo || "").trim();
  const password = String(req.body?.password || "");

  if (!studentNo || !password) {
    throw new AppError("请输入学号和密码", 400);
  }

  const result = await loginByStudentId(studentNo, password);
  res.json(result);
}

export async function login(req: Request, res: Response) {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");

  if (!username || !password) {
    throw new AppError("请输入用户名和密码", 400);
  }

  const result = await loginByUsername(username, password);
  res.json(result);
}
