import "express";

declare global {
  namespace Express {
    interface AuthUser {
      id: number;
      studentId: string;
      username: string;
      role: string;
    }

    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
