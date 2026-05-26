import { Request, Response } from "express";
import { getDashboardStats, getSummaryStats } from "../services/statsService";

export async function summary(_req: Request, res: Response) {
  const data = await getSummaryStats();
  res.json(data);
}

export async function dashboard(_req: Request, res: Response) {
  const data = await getDashboardStats();
  res.json(data);
}
