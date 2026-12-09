import "dotenv/config";
import type { AppConfig } from "./types";

const port = Number(process.env.PORT ?? 4000);

export const env = {
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://ooo:ooo@localhost:5432/ooo",
  port,
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
};

export const config: AppConfig = {
  jwtSecret: process.env.JWT_SECRET ?? "dev-jwt-secret-change-me",
  eventsSecret:
    process.env.EVENTS_SHARED_SECRET ?? "dev-events-secret-change-me",
  webOrigin: env.webOrigin,
  apiSelfUrl: process.env.API_SELF_URL ?? `http://127.0.0.1:${port}`,
};
