import dotenv from "dotenv";
import app from "./app";
import { ensureDatabaseSchema } from "./config/db";

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

async function bootstrap() {
  await ensureDatabaseSchema();

  app.listen(PORT, () => {
    console.log(`后端已启动 http://localhost:${PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error("服务启动失败:", error);
  process.exit(1);
});
