import { Router } from "express";
import { login, studentLogin } from "../controllers/authController";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.post("/student-login", asyncHandler(studentLogin));
router.post("/login", asyncHandler(login));

export default router;
