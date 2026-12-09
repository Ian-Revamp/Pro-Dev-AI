import bcrypt from "bcryptjs";
import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { asyncHandler } from "../async-handler";
import { requireAuth, signToken } from "../auth";
import type { Db } from "../db/client";
import { contractors, users } from "../db/schema";
import type { AppConfig } from "../types";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

export function publicUser(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export function publicContractor(contractor: typeof contractors.$inferSelect) {
  return {
    id: contractor.id,
    name: contractor.name,
    phone: contractor.phone,
    timezone: contractor.timezone,
    afterHoursStart: contractor.afterHoursStart,
    afterHoursEnd: contractor.afterHoursEnd,
    serviceArea: contractor.serviceArea,
    jobTypes: contractor.jobTypes,
    greeting: contractor.greeting,
    bookingSlotMinutes: contractor.bookingSlotMinutes,
  };
}

export function authRouter(db: Db, config: AppConfig) {
  const router = Router();

  router.post(
    "/login",
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Enter an email and password" });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
        res.status(401).json({ error: "Email or password is incorrect" });
        return;
      }

      const [contractor] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, user.contractorId))
        .limit(1);

      if (!contractor) {
        res.status(401).json({ error: "Account is not linked to a business" });
        return;
      }

      const token = signToken(
        {
          userId: user.id,
          contractorId: user.contractorId,
          role: user.role,
        },
        config,
      );

      res.json({
        token,
        user: publicUser(user),
        contractor: publicContractor(contractor),
      });
    }),
  );

  router.get(
    "/me",
    requireAuth(config),
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, auth.userId))
        .limit(1);
      const [contractor] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, auth.contractorId))
        .limit(1);

      if (!user || !contractor) {
        res.status(401).json({ error: "Session is no longer valid" });
        return;
      }

      res.json({
        user: publicUser(user),
        contractor: publicContractor(contractor),
      });
    }),
  );

  return router;
}
