import { Router } from "express";
import {
  back,
  cancel,
  leave,
  listMyReservations,
  listSeats,
  reserve,
} from "../controllers/seatController";
import { authMiddleware, optionalAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/seats", optionalAuth, asyncHandler(listSeats));
router.post("/seats/:id/reserve", authMiddleware, asyncHandler(reserve));
router.post("/seats/:id/leave", authMiddleware, asyncHandler(leave));
router.post("/seats/:id/back", authMiddleware, asyncHandler(back));
router.post("/seats/:id/cancel", authMiddleware, asyncHandler(cancel));
router.get("/me/reservations", authMiddleware, asyncHandler(listMyReservations));

export default router;
