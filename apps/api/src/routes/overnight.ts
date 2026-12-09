import { Router } from "express";
import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import {
  bookings,
  calls,
  contractors,
  conversations,
  messages,
} from "../db/schema";
import { HttpError } from "../lib";
import { overnightWindow } from "../services/overnight";
import type { AppConfig } from "../types";

function listShape(call: typeof calls.$inferSelect, bookingId: string | null) {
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

export function overnightRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const contractorId = req.auth!.contractorId;
      const [contractor] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, contractorId))
        .limit(1);
      if (!contractor) throw new HttpError(404, "Business not found");

      const window = overnightWindow(contractor);

      const windowCalls = await db
        .select()
        .from(calls)
        .where(
          and(
            eq(calls.contractorId, contractorId),
            gte(calls.startedAt, window.start),
            lte(calls.startedAt, window.end),
          ),
        )
        .orderBy(desc(calls.startedAt));

      const urgentNew = await db
        .select()
        .from(calls)
        .where(
          and(
            eq(calls.contractorId, contractorId),
            inArray(calls.category, ["urgent", "safety"]),
            eq(calls.status, "new"),
          ),
        )
        .orderBy(desc(calls.startedAt));

      const windowBookings = await db
        .select({ id: bookings.id, callId: bookings.callId })
        .from(bookings)
        .where(
          and(
            eq(bookings.contractorId, contractorId),
            gte(bookings.createdAt, window.start),
            lte(bookings.createdAt, window.end),
          ),
        );

      const inboundTexts = await db
        .select({ id: messages.id })
        .from(messages)
        .innerJoin(
          conversations,
          eq(messages.conversationId, conversations.id),
        )
        .where(
          and(
            eq(conversations.contractorId, contractorId),
            eq(messages.direction, "in"),
            gte(messages.sentAt, window.start),
            lte(messages.sentAt, window.end),
          ),
        );

      const bookingByCall = new Map(
        windowBookings
          .filter((row) => row.callId)
          .map((row) => [row.callId, row.id] as const),
      );

      const activity = [...windowCalls].sort((a, b) => {
        const rank = (call: typeof calls.$inferSelect) =>
          call.category === "urgent" || call.category === "safety" ? 0 : 1;
        const byRank = rank(a) - rank(b);
        if (byRank !== 0) return byRank;
        return b.startedAt.getTime() - a.startedAt.getTime();
      });

      const count = (category: string) =>
        windowCalls.filter((call) => call.category === category).length;

      res.json({
        window: { start: window.start, end: window.end },
        urgent: {
          count: urgentNew.length,
          calls: urgentNew.map((call) =>
            listShape(call, bookingByCall.get(call.id) ?? null),
          ),
        },
        report: {
          callsAnswered: windowCalls.length,
          urgent: count("urgent"),
          safety: count("safety"),
          jobsBooked: windowBookings.length,
          textsHandled: inboundTexts.length,
          spamBlocked: count("spam"),
        },
        activity: activity.map((call) =>
          listShape(call, bookingByCall.get(call.id) ?? null),
        ),
      });
    }),
  );

  return router;
}
