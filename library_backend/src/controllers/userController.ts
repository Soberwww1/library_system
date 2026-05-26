import { Request, Response } from "express";
import { getCurrentUser, updateAvatar, updateNickname, updatePassword } from "../services/userService";

export async function getMe(req: Request, res: Response) {
  const user = await getCurrentUser(req.user!.id);
  res.json({ user });
}

export async function updateMyNickname(req: Request, res: Response) {
  const user = await updateNickname(req.user!.id, String(req.body?.displayName || ""));
  res.json({ message: "昵称修改成功", user });
}

export async function updateMyPassword(req: Request, res: Response) {
  await updatePassword(
    req.user!.id,
    String(req.body?.oldPassword || ""),
    String(req.body?.newPassword || ""),
  );

  res.json({ message: "密码修改成功，请使用新密码登录" });
}

export async function updateMyAvatar(req: Request, res: Response) {
  const avatar = String(req.body?.avatar || "");
  if (!avatar) {
    return res.status(400).json({ message: "头像数据不能为空" });
  }
  const user = await updateAvatar(req.user!.id, avatar);
  res.json({ message: "头像更新成功", user });
}
