import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { bookings, calls, contractors, conversations, messages } from "../db/schema";
import { HttpError, normalizePhone } from "../lib";
import { liveEvent, publish } from "../live";
import type {
  CallEndedInput,
  CallStartedInput,
  SmsInboundInput,
  SmsOutboundInput,
} from "../schemas/events";

async function assertContractor(db: Db, contractorId: string) {
  const [row] = await db
    .select({ id: contractors.id })
    .from(contractors)
    .where(eq(contractors.id, contractorId))
    .limit(1);
  if (!row) throw new HttpError(404, "Contractor not found");
}

export async function handleCallStarted(db: Db, input: CallStartedInput) {
  await assertContractor(db, input.contractorId);
  const startedAt = input.startedAt ? new Date(input.startedAt) : new Date();

  const [call] = await db
    .insert(calls)
    .values({
      contractorId: input.contractorId,
      callerName: input.callerName ?? "Unknown caller",
      callerPhone: normalizePhone(input.callerPhone),
      address: input.address,
      startedAt,
      status: "new",
      transcript: [],
    })
    .returning();

  publish(input.contractorId, liveEvent("call-started", { callId: call.id }));
  return call;
}

export async function handleCallEnded(db: Db, input: CallEndedInput) {
  const [existing] = await db
    .select()
    .from(calls)
    .where(
      and(eq(calls.id, input.callId), eq(calls.contractorId, input.contractorId)),
    )
    .limit(1);

  if (!existing) {
    throw new HttpError(404, "Call not found for this contractor");
  }

  const endedAt = new Date(
    existing.startedAt.getTime() + input.durationSeconds * 1000,
  );

  let booking: typeof bookings.$inferSelect | null = null;

  if (input.booking) {
    [booking] = await db
      .insert(bookings)
      .values({
        contractorId: input.contractorId,
        callId: existing.id,
        customerName:
          input.callerName ?? existing.callerName ?? "Unknown caller",
        phone: normalizePhone(input.callerPhone ?? existing.callerPhone),
        address: input.address ?? existing.address,
        jobType: input.booking.jobType,
        slotStart: new Date(input.booking.slotStart),
        slotEnd: new Date(input.booking.slotEnd),
        notes: input.booking.notes,
        source: "call",
        status: "booked",
        createdAt: endedAt,
      })
      .returning();
  }

  const [updated] = await db
    .update(calls)
    .set({
      callerName: input.callerName ?? existing.callerName,
      callerPhone: input.callerPhone
        ? normalizePhone(input.callerPhone)
        : existing.callerPhone,
      address: input.address ?? existing.address,
      endedAt,
      durationSeconds: input.durationSeconds,
      category: input.category,
      aiSummary: input.aiSummary,
      transcript: input.transcript,
      recordingUrl: input.recordingUrl,
      consentNoticePlayed: input.consentNoticePlayed,
      promisedNextStep: input.promisedNextStep,
    })
    .where(eq(calls.id, existing.id))
    .returning();

  publish(input.contractorId, liveEvent("call-ended", { callId: updated.id }));
  return { call: updated, booking };
}

export async function handleSmsInbound(db: Db, input: SmsInboundInput) {
  await assertContractor(db, input.contractorId);
  const customerPhone = normalizePhone(input.customerPhone);
  const sentAt = input.sentAt ? new Date(input.sentAt) : new Date();

  let [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.contractorId, input.contractorId),
        eq(conversations.customerPhone, customerPhone),
      ),
    )
    .limit(1);

  if (!conversation) {
    [conversation] = await db
      .insert(conversations)
      .values({
        contractorId: input.contractorId,
        customerPhone,
        customerName: input.customerName ?? null,
        mode: "ai",
        lastMessageAt: sentAt,
      })
      .returning();
  }

  const [message] = await db
    .insert(messages)
    .values({
      conversationId: conversation.id,
      direction: "in",
      sender: "customer",
      body: input.body,
      sentAt,
    })
    .returning();

  await db
    .update(conversations)
    .set({
      lastMessageAt: sentAt,
      customerName: input.customerName ?? conversation.customerName,
    })
    .where(eq(conversations.id, conversation.id));

  publish(input.contractorId, liveEvent("sms-inbound", {
    conversationId: conversation.id,
  }));
  return { conversation, message };
}

export async function handleSmsOutbound(db: Db, input: SmsOutboundInput) {
  await assertContractor(db, input.contractorId);
  const customerPhone = normalizePhone(input.customerPhone);
  const sentAt = input.sentAt ? new Date(input.sentAt) : new Date();

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.contractorId, input.contractorId),
        eq(conversations.customerPhone, customerPhone),
      ),
    )
    .limit(1);

  if (!conversation) {
    throw new HttpError(404, "Conversation not found for this contractor");
  }

  if (input.sender === "ai" && conversation.mode === "staff") {
    throw new HttpError(
      409,
      "Conversation is in staff mode. The AI reply was not sent.",
    );
  }

  const [message] = await db
    .insert(messages)
    .values({
      conversationId: conversation.id,
      direction: "out",
      sender: input.sender,
      body: input.body,
      sentAt,
    })
    .returning();

  await db
    .update(conversations)
    .set({ lastMessageAt: sentAt })
    .where(eq(conversations.id, conversation.id));

  publish(input.contractorId, liveEvent("sms-outbound", {
    conversationId: conversation.id,
  }));
  return { conversation, message };
}
