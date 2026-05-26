import { Request, Response } from "express";
import { AppError } from "../middleware/errorHandler";
import {
  backSeat,
  cancelSeatReservation,
  getMyReservations,
  getSeatList,
  leaveSeat,
  reserveSeat,
} from "../services/seatService";

function parseSeatId(value: string | string[]) {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const seatId = Number(rawValue);
  if (!Number.isInteger(seatId) || seatId <= 0) {
    throw new AppError("无效的座位 id", 400);
  }
  return seatId;
}

export async function listSeats(req: Request, res: Response) {
  const seats = await getSeatList(req.user?.id);
  res.json({
    currentUser: req.user || null,
    seats,
  });
}

export async function reserve(req: Request, res: Response) {
  const seatId = parseSeatId(req.params.id);
  const hours = Number(req.body?.hours) || 4;
  const result = await reserveSeat(seatId, req.user!.id, hours);
  res.status(201).json(result);
}

export async function leave(req: Request, res: Response) {
  const seatId = parseSeatId(req.params.id);
  const result = await leaveSeat(seatId, req.user!.id);
  res.json(result);
}

export async function back(req: Request, res: Response) {
  const seatId = parseSeatId(req.params.id);
  const result = await backSeat(seatId, req.user!.id);
  res.json(result);
}

export async function cancel(req: Request, res: Response) {
  const seatId = parseSeatId(req.params.id);
  const result = await cancelSeatReservation(seatId, req.user!.id);
  res.json(result);
}

export async function listMyReservations(req: Request, res: Response) {
  const list = await getMyReservations(req.user!.id);
  res.json({ list });
}
