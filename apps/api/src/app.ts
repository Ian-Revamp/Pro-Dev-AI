import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { ZodError } from "zod";
import type { Db } from "./db/client";
import { HttpError } from "./lib";
import { authRouter } from "./routes/auth";
import { bookingsRouter } from "./routes/bookings";
import { callsRouter } from "./routes/calls";
import { demoRouter } from "./routes/demo";
import { eventsRouter } from "./routes/events";
import { overnightRouter } from "./routes/overnight";
import { settingsRouter } from "./routes/settings";
import { streamRouter } from "./routes/stream";
import { textsRouter } from "./routes/texts";
import type { AppConfig } from "./types";

export function createApp({ db, config }: { db: Db; config: AppConfig }) {
  const app = express();

  app.use(cors({ origin: config.webOrigin }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", authRouter(db, config));
  app.use("/api/events", eventsRouter(db, config));
  app.use("/api/overnight", overnightRouter(db, config));
  app.use("/api/calls", callsRouter(db, config));
  app.use("/api/texts", textsRouter(db, config));
  app.use("/api/bookings", bookingsRouter(db, config));
  app.use("/api/settings", settingsRouter(db, config));
  app.use("/api/stream", streamRouter(config));
  app.use("/api/demo", demoRouter(db, config));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error instanceof ZodError) {
        res.status(400).json({ error: "Invalid request" });
        return;
      }
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    },
  );

  return app;
}
