import { Router } from "express";
import { verifyToken } from "../auth";
import { subscribe } from "../live";
import type { AppConfig } from "../types";

export function streamRouter(config: AppConfig) {
  const router = Router();

  router.get("/", (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const auth = token ? verifyToken(token, config) : null;
    if (!auth) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    res.write("retry: 3000\n\n");

    const unsubscribe = subscribe(auth.contractorId, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 20000);

    req.on("close", () => {
      clearInterval(keepAlive);
      unsubscribe();
      res.end();
    });
  });

  return router;
}
