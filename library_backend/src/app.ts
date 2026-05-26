import cors from "cors";
import express from "express";
import authRoutes from "./routes/authRoutes";
import seatRoutes from "./routes/seatRoutes";
import statsRoutes from "./routes/statsRoutes";
import userRoutes from "./routes/userRoutes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "library_backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api", userRoutes);
app.use("/api", seatRoutes);
app.use("/api", statsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
