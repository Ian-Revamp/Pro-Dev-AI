import { Router } from "express";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import { bookings } from "../db/schema";
import { HttpError } from "../lib";
import type { AppConfig } from "../types";

export function bookingsRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const contractorId = req.auth!.contractorId;
      const from =
        typeof req.query.from === "string"
          ? new Date(req.query.from)
          : new Date(Date.now() - 24 * 60 * 60 * 1000);
      const to =
        typeof req.query.to === "string"
          ? new Date(req.query.to)
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        throw new HttpError(400, "from and to must be ISO dates");
      }

      const rows = await db
        .select()
        .from(bookings)
        .where(
          and(
            eq(bookings.contractorId, contractorId),
            gte(bookings.slotStart, from),
            lte(bookings.slotStart, to),
          ),
        )
        .orderBy(asc(bookings.slotStart));

      res.json({ bookings: rows });
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Booking not found");
      const [booking] = await db
        .select()
        .from(bookings)
        .where(
          and(
            eq(bookings.id, id.data),
            eq(bookings.contractorId, req.auth!.contractorId),
          ),
        )
        .limit(1);
      if (!booking) throw new HttpError(404, "Booking not found");
      res.json({ booking });
    }),
  );

  return router;
}
