import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { AppConfig, AuthContext } from "./types";

export function signToken(
  payload: AuthContext,
  config: AppConfig,
  expiresIn: jwt.SignOptions["expiresIn"] = "12h",
) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn });
}

export function verifyToken(
  token: string,
  config: AppConfig,
): AuthContext | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    if (typeof decoded === "string") return null;
    const { userId, contractorId, role } = decoded as Record<string, unknown>;
    if (
      typeof userId !== "string" ||
      typeof contractorId !== "string" ||
      (role !== "owner" && role !== "office_staff")
    ) {
      return null;
    }
    return { userId, contractorId, role };
  } catch {
    return null;
  }
}

export function requireAuth(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) {
      res.status(401).json({ error: "Missing authorization token" });
      return;
    }
    const auth = verifyToken(token, config);
    if (!auth) {
      res.status(401).json({ error: "Invalid or expired token" });
      return;
    }
    req.auth = auth;
    next();
  };
}

export function requireEventSecret(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const provided = req.header("x-ooo-secret");
    if (!provided) {
      res.status(401).json({ error: "Missing event secret" });
      return;
    }
    const expected = Buffer.from(config.eventsSecret);
    const actual = Buffer.from(provided);
    const valid =
      expected.length === actual.length &&
      crypto.timingSafeEqual(expected, actual);
    if (!valid) {
      res.status(401).json({ error: "Invalid event secret" });
      return;
    }
    next();
  };
}
