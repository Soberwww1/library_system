import { Router } from "express";
import { dashboard, summary } from "../controllers/statsController";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/stats/summary", asyncHandler(summary));
router.get("/stats/dashboard", asyncHandler(dashboard));

export default router;
