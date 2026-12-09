import { Router } from "express";
import { z, type ZodSchema } from "zod";
import { requireEventSecret } from "../auth";
import { asyncHandler } from "../async-handler";
import type { Db } from "../db/client";
import {
  callEndedSchema,
  callStartedSchema,
  smsInboundSchema,
  smsOutboundSchema,
} from "../schemas/events";
import {
  handleCallEnded,
  handleCallStarted,
  handleSmsInbound,
  handleSmsOutbound,
} from "../services/events";
import type { AppConfig } from "../types";

function parseBody<S extends ZodSchema>(
  schema: S,
  body: unknown,
  res: import("express").Response,
): z.infer<S> | null {
  const result = schema.safeParse(body);
  if (!result.success) {
    res.status(400).json({
      error: "Invalid payload",
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return null;
  }
  return result.data;
}

export function eventsRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireEventSecret(config));

  router.post(
    "/call-started",
    asyncHandler(async (req, res) => {
      const input = parseBody(callStartedSchema, req.body, res);
      if (!input) return;
      const call = await handleCallStarted(db, input);
      res.status(201).json({ ok: true, callId: call.id });
    }),
  );

  router.post(
    "/call-ended",
    asyncHandler(async (req, res) => {
      const input = parseBody(callEndedSchema, req.body, res);
      if (!input) return;
      const result = await handleCallEnded(db, input);
      res.status(200).json({
        ok: true,
        callId: result.call.id,
        bookingId: result.booking?.id ?? null,
      });
    }),
  );

  router.post(
    "/sms-inbound",
    asyncHandler(async (req, res) => {
      const input = parseBody(smsInboundSchema, req.body, res);
      if (!input) return;
      const result = await handleSmsInbound(db, input);
      res.status(201).json({
        ok: true,
        conversationId: result.conversation.id,
        messageId: result.message.id,
      });
    }),
  );

  router.post(
    "/sms-outbound",
    asyncHandler(async (req, res) => {
      const input = parseBody(smsOutboundSchema, req.body, res);
      if (!input) return;
      const result = await handleSmsOutbound(db, input);
      res.status(201).json({
        ok: true,
        conversationId: result.conversation.id,
        messageId: result.message.id,
      });
    }),
  );

  return router;
}
