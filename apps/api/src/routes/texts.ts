import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import { conversations, messages, users } from "../db/schema";
import { HttpError } from "../lib";
import { liveEvent, publish } from "../live";
import type { AppConfig } from "../types";

async function loadConversation(
  db: Db,
  id: string,
  contractorId: string,
) {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, id),
        eq(conversations.contractorId, contractorId),
      ),
    )
    .limit(1);
  if (!conversation) throw new HttpError(404, "Text thread not found");
  return conversation;
}

export function textsRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const contractorId = req.auth!.contractorId;
      const threads = await db
        .select()
        .from(conversations)
        .where(eq(conversations.contractorId, contractorId))
        .orderBy(desc(conversations.lastMessageAt));

      const ids = threads.map((thread) => thread.id);
      const allMessages = ids.length
        ? await db
            .select()
            .from(messages)
            .where(inArray(messages.conversationId, ids))
            .orderBy(messages.sentAt)
        : [];

      const byConversation = new Map<string, typeof allMessages>();
      for (const message of allMessages) {
        const list = byConversation.get(message.conversationId) ?? [];
        list.push(message);
        byConversation.set(message.conversationId, list);
      }

      const staffIds = threads
        .map((thread) => thread.takenOverBy)
        .filter((id): id is string => Boolean(id));
      const staff = staffIds.length
        ? await db.select().from(users).where(inArray(users.id, staffIds))
        : [];
      const staffName = new Map(staff.map((user) => [user.id, user.name]));

      res.json({
        conversations: threads.map((thread) => {
          const threadMessages = byConversation.get(thread.id) ?? [];
          const last = threadMessages[threadMessages.length - 1] ?? null;
          return {
            id: thread.id,
            customerName: thread.customerName,
            customerPhone: thread.customerPhone,
            mode: thread.mode,
            category: thread.category,
            takenOverByName: thread.takenOverBy
              ? (staffName.get(thread.takenOverBy) ?? null)
              : null,
            lastMessageAt: thread.lastMessageAt,
            messageCount: threadMessages.length,
            lastMessage: last
              ? { body: last.body, sender: last.sender, sentAt: last.sentAt }
              : null,
          };
        }),
      });
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Text thread not found");
      const conversation = await loadConversation(
        db,
        id.data,
        req.auth!.contractorId,
      );

      const threadMessages = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversation.id))
        .orderBy(messages.sentAt);

      let takenOverByName: string | null = null;
      if (conversation.takenOverBy) {
        const [user] = await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, conversation.takenOverBy))
          .limit(1);
        takenOverByName = user?.name ?? null;
      }

      res.json({
        conversation: { ...conversation, takenOverByName },
        messages: threadMessages,
      });
    }),
  );

  router.post(
    "/:id/takeover",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Text thread not found");
      const conversation = await loadConversation(
        db,
        id.data,
        req.auth!.contractorId,
      );

      const [updated] = await db
        .update(conversations)
        .set({ mode: "staff", takenOverBy: req.auth!.userId })
        .where(eq(conversations.id, conversation.id))
        .returning();

      publish(
        req.auth!.contractorId,
        liveEvent("conversation-updated", { conversationId: updated.id }),
      );
      res.json({ conversation: updated });
    }),
  );

  router.post(
    "/:id/handback",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Text thread not found");
      const conversation = await loadConversation(
        db,
        id.data,
        req.auth!.contractorId,
      );

      const [updated] = await db
        .update(conversations)
        .set({ mode: "ai", takenOverBy: null })
        .where(eq(conversations.id, conversation.id))
        .returning();

      publish(
        req.auth!.contractorId,
        liveEvent("conversation-updated", { conversationId: updated.id }),
      );
      res.json({ conversation: updated });
    }),
  );

  router.post(
    "/:id/reply",
    asyncHandler(async (req, res) => {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Text thread not found");
      const body = z
        .object({ body: z.string().trim().min(1).max(2000) })
        .safeParse(req.body);
      if (!body.success) {
        res.status(400).json({ error: "Reply cannot be empty" });
        return;
      }
      const conversation = await loadConversation(
        db,
        id.data,
        req.auth!.contractorId,
      );
      if (conversation.mode !== "staff") {
        throw new HttpError(409, "Take over the thread before replying");
      }

      const sentAt = new Date();
      const [message] = await db
        .insert(messages)
        .values({
          conversationId: conversation.id,
          direction: "out",
          sender: "staff",
          body: body.data.body,
          sentAt,
        })
        .returning();

      await db
        .update(conversations)
        .set({ lastMessageAt: sentAt })
        .where(eq(conversations.id, conversation.id));

      publish(
        req.auth!.contractorId,
        liveEvent("sms-outbound", { conversationId: conversation.id }),
      );
      res.status(201).json({ message });
    }),
  );

  return router;
}
