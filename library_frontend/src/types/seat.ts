export type SeatStatus = "free" | "reserved" | "leave";

export interface SeatUser {
  id: number;
  username: string;
  studentId: string;
}

export interface Seat {
  id: number;
  seatNo: string;
  status: SeatStatus;
  currentUserId: number | null;
  createdAt: string;
  areaName: string;
  reservedByMe: boolean;
  currentUser: SeatUser | null;
}

export interface CurrentUser {
  id: number;
  studentId: string;
  username: string;
  role: string;
}

export interface SeatsResponse {
  currentUser: CurrentUser | null;
  seats: Seat[];
}

export interface Reservation {
  reservationId: number;
  status: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  updatedAt: string;
  seatId: number;
  seatNo: string;
  areaName: string;
}

export interface ActionResponse {
  message: string;
  seatId: number;
  seatNo: string;
  reservationId?: number;
  startTime?: string;
  endTime?: string;
}
