import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { getMe, updateMyAvatar, updateMyNickname, updateMyPassword } from "../controllers/userController";

const router = Router();

router.get("/me", authMiddleware, getMe);
router.put("/me/nickname", authMiddleware, updateMyNickname);
router.put("/me/password", authMiddleware, updateMyPassword);
router.put("/me/avatar", authMiddleware, updateMyAvatar);

export default router;
