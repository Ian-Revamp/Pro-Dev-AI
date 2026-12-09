import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import { contractors } from "../db/schema";
import { HttpError } from "../lib";
import { publicContractor } from "./auth";
import type { AppConfig } from "../types";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const settingsSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  phone: z.string().trim().min(7).max(24).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  afterHoursStart: time.optional(),
  afterHoursEnd: time.optional(),
  serviceArea: z.string().trim().max(500).optional(),
  greeting: z.string().trim().max(2000).optional(),
  jobTypes: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  bookingSlotMinutes: z.number().int().min(15).max(240).optional(),
});

export function settingsRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const [contractor] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, req.auth!.contractorId))
        .limit(1);
      if (!contractor) throw new HttpError(404, "Business not found");
      res.json({ contractor: publicContractor(contractor) });
    }),
  );

  router.put(
    "/",
    asyncHandler(async (req, res) => {
      const parsed = settingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid settings",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }

      const [updated] = await db
        .update(contractors)
        .set(parsed.data)
        .where(eq(contractors.id, req.auth!.contractorId))
        .returning();

      if (!updated) throw new HttpError(404, "Business not found");
      res.json({ contractor: publicContractor(updated) });
    }),
  );

  return router;
}
