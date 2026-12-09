import { Router } from "express";
import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import { bookings, calls } from "../db/schema";
import { HttpError } from "../lib";
import { liveEvent, publish } from "../live";
import type { AppConfig } from "../types";

const categories = ["urgent", "safety", "routine", "question", "spam"] as const;
const statuses = ["new", "called_back", "handled"] as const;

function categoryList(value: unknown) {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is (typeof categories)[number] =>
      (categories as readonly string[]).includes(item),
    );
}

function statusList(value: unknown) {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is (typeof statuses)[number] =>
      (statuses as readonly string[]).includes(item),
    );
}

function callListShape(
  call: typeof calls.$inferSelect,
  bookingId: string | null,
) {
  return {
    id: call.id,
    callerName: call.callerName,
    callerPhone: call.callerPhone,
    address: call.address,
    startedAt: call.startedAt,
    durationSeconds: call.durationSeconds,
    category: call.category,
    status: call.status,
    aiSummary: call.aiSummary,
    bookingId,
  };
}

export function callsRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const contractorId = req.auth!.contractorId;
      const conditions = [eq(calls.contractorId, contractorId)];

      const categoryFilter = categoryList(req.query.category);
      if (categoryFilter.length) {
        conditions.push(inArray(calls.category, categoryFilter));
      }

      const statusFilter = statusList(req.query.status);
      if (statusFilter.length) {
        conditions.push(inArray(calls.status, statusFilter));
      }

      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q) {
        const digits = q.replace(/\D/g, "");
        const search = [
          ilike(calls.callerName, `%${q}%`),
          ilike(calls.callerPhone, `%${q}%`),
        ];
        if (digits.length >= 3) {
          search.push(ilike(calls.callerPhone, `%${digits}%`));
        }
        conditions.push(or(...search)!);
      }

      const rows = await db
        .select()
        .from(calls)
        .where(and(...conditions))
        .orderBy(desc(calls.startedAt))
        .limit(100);

      const ids = rows.map((row) => row.id);
      const linked = ids.length
        ? await db
            .select({ id: bookings.id, callId: bookings.callId })
            .from(bookings)
            .where(inArray(bookings.callId, ids))
        : [];
      const bookingByCall = new Map(
        linked.map((row) => [row.callId, row.id] as const),
      );

      res.json({
        calls: rows.map((row) =>
          callListShape(row, bookingByCall.get(row.id) ?? null),
        ),
      });
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Call not found");

      const [call] = await db
        .select()
        .from(calls)
        .where(
          and(
            eq(calls.id, id.data),
            eq(calls.contractorId, req.auth!.contractorId),
          ),
        )
        .limit(1);

      if (!call) throw new HttpError(404, "Call not found");

      const [booking] = await db
        .select()
        .from(bookings)
        .where(eq(bookings.callId, call.id))
        .limit(1);

      res.json({ call: { ...call, booking: booking ?? null } });
    }),
  );

  router.patch(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Call not found");
      const body = z
        .object({ status: z.enum(["new", "called_back", "handled"]) })
        .safeParse(req.body);
      if (!body.success) {
        res.status(400).json({ error: "status must be new, called_back or handled" });
        return;
      }

      const [updated] = await db
        .update(calls)
        .set({ status: body.data.status })
        .where(
          and(
            eq(calls.id, id.data),
            eq(calls.contractorId, req.auth!.contractorId),
          ),
        )
        .returning();

      if (!updated) throw new HttpError(404, "Call not found");

      publish(
        req.auth!.contractorId,
        liveEvent("call-updated", { callId: updated.id }),
      );

      res.json({
        call: {
          id: updated.id,
          status: updated.status,
        },
      });
    }),
  );

  return router;
}
