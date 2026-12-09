import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { DateTime } from "luxon";
import { asyncHandler } from "../async-handler";
import { requireAuth } from "../auth";
import type { Db } from "../db/client";
import { contractors, conversations } from "../db/schema";
import { resetDemoData } from "../db/seed-data";
import { HttpError } from "../lib";
import { liveEvent, publish } from "../live";
import type { AppConfig } from "../types";

type Contractor = typeof contractors.$inferSelect;

const demoSchema = z.object({
  type: z.enum(["urgent", "safety", "routine", "text"]),
});

async function postEvent(
  config: AppConfig,
  path: string,
  body: Record<string, unknown>,
) {
  const response = await fetch(`${config.apiSelfUrl}/api/events/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-ooo-secret": config.eventsSecret,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new HttpError(
      502,
      `Event endpoint ${path} rejected the demo payload (${response.status}): ${detail}`,
    );
  }
  return (await response.json()) as Record<string, unknown>;
}

function nextWeekdaySlot(contractor: Contractor) {
  const now = DateTime.now().setZone(contractor.timezone);
  let slot = now.plus({ days: 1 }).set({
    hour: 10,
    minute: 0,
    second: 0,
    millisecond: 0,
  });
  while (slot.weekday > 5) slot = slot.plus({ days: 1 });
  return slot;
}

const RECORDING = "/demo-recording.wav";

export function demoRouter(db: Db, config: AppConfig) {
  const router = Router();
  router.use(requireAuth(config));

  router.post(
    "/simulate",
    asyncHandler(async (req, res) => {
      const parsed = demoSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, "type must be urgent, safety, routine or text");
      }
      const contractorId = req.auth!.contractorId;
      const [contractor] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, contractorId))
        .limit(1);
      if (!contractor) throw new HttpError(404, "Business not found");

      const greeting =
        contractor.greeting ||
        `Thanks for calling ${contractor.name}. This call is being recorded. How can I help you tonight?`;

      if (parsed.data.type === "text") {
        const customerPhone = "+14075550170";
        const customerName = "Andre Fields";
        await postEvent(config, "sms-inbound", {
          contractorId,
          customerPhone,
          customerName,
          body: "Hi, can someone come out tomorrow to look at my AC? It's running but not cooling great.",
        });
        const [conversation] = await db
          .select({ mode: conversations.mode })
          .from(conversations)
          .where(
            and(
              eq(conversations.contractorId, contractorId),
              eq(conversations.customerPhone, customerPhone),
            ),
          )
          .limit(1);
        if (conversation?.mode === "ai") {
          await postEvent(config, "sms-outbound", {
            contractorId,
            customerPhone,
            sender: "ai",
            body: "Hi Andre, yes we can help. Tomorrow between 10 AM and 2 PM is open. Would that work? If the house is getting hot, tell me and I will mark it urgent.",
          });
        }
        res.status(201).json({ ok: true, type: "text" });
        return;
      }

      const duration =
        parsed.data.type === "urgent"
          ? 214
          : parsed.data.type === "safety"
            ? 132
            : 198;
      const startedAt = new Date(
        Date.now() - duration * 1000 - 20_000,
      ).toISOString();

      if (parsed.data.type === "urgent") {
        const started = await postEvent(config, "call-started", {
          contractorId,
          callerName: "Evelyn Brooks",
          callerPhone: "(407) 555-0114",
          address: "3620 Shadow Pine Way, Orlando, FL 32818",
          startedAt,
        });
        await postEvent(config, "call-ended", {
          contractorId,
          callId: started.callId,
          durationSeconds: duration,
          category: "urgent",
          consentNoticePlayed: true,
          recordingUrl: RECORDING,
          aiSummary:
            "AC is out and it is 94 degrees inside. Elderly homeowner in the home. Marked urgent so the shop calls first thing.",
          promisedNextStep:
            "The shop will call you first thing in the morning. If anyone feels faint, confused, or stops sweating, call 911 now.",
          transcript: [
            { speaker: "ai", text: greeting },
            {
              speaker: "caller",
              text: "Hi, our AC quit and it's 94 degrees in the house. My mother is 81 and she's not doing well in this heat.",
            },
            {
              speaker: "ai",
              text: "I'm sorry, that's dangerous. Is she awake and responsive? Is she sweating or confused?",
            },
            {
              speaker: "caller",
              text: "She's confused and very hot. I have fans on her.",
            },
            {
              speaker: "ai",
              text: "I'm marking this urgent. Call 911 right now if she's confused or getting worse. The shop will call you first thing in the morning.",
            },
            {
              speaker: "caller",
              text: "Can't someone come tonight?",
            },
            {
              speaker: "ai",
              text: "I can't send a tech tonight, but the shop will see this first. Please call 911 if she gets worse.",
            },
          ],
        });
      }

      if (parsed.data.type === "safety") {
        const started = await postEvent(config, "call-started", {
          contractorId,
          callerName: "Harold Simmons",
          callerPhone: "(407) 555-0128",
          address: "1550 Bay Lake Rd, Winter Park, FL 32789",
          startedAt,
        });
        await postEvent(config, "call-ended", {
          contractorId,
          callId: started.callId,
          durationSeconds: duration,
          category: "safety",
          consentNoticePlayed: true,
          recordingUrl: RECORDING,
          aiSummary:
            "Homeowner smells gas near the furnace. Told him to leave the house and call 911 or the gas company from outside.",
          promisedNextStep:
            "Leave the house now and call 911 or your gas company from outside. The shop will follow up in the morning.",
          transcript: [
            { speaker: "ai", text: greeting },
            {
              speaker: "caller",
              text: "I smell gas in the garage by the furnace.",
            },
            {
              speaker: "ai",
              text: "That's a safety emergency. Do not turn anything on or off. Get everyone out of the house and call 911 or your gas company from outside. Are you outside now?",
            },
            { speaker: "caller", text: "No, I'm still in the garage." },
            {
              speaker: "ai",
              text: "Please leave the house right now. I'm flagging this for the shop, but 911 is the fastest help. Call me back from outside if you need the number.",
            },
            { speaker: "caller", text: "Okay, I'm going outside." },
            {
              speaker: "ai",
              text: "Good. Call 911 or the gas company now. The shop will see this in the morning.",
            },
          ],
        });
      }

      if (parsed.data.type === "routine") {
        const slot = nextWeekdaySlot(contractor);
        const slotEnd = slot.plus({ minutes: contractor.bookingSlotMinutes });
        const humanSlot = slot.toFormat("cccc 'at' h:mm a");
        const started = await postEvent(config, "call-started", {
          contractorId,
          callerName: "Nina Coleman",
          callerPhone: "(407) 555-0136",
          address: "7280 Dr. Phillips Blvd, Orlando, FL 32819",
          startedAt,
        });
        await postEvent(config, "call-ended", {
          contractorId,
          callId: started.callId,
          durationSeconds: duration,
          category: "routine",
          consentNoticePlayed: true,
          recordingUrl: RECORDING,
          aiSummary: `Asked for a seasonal tune-up. Booked for ${humanSlot}.`,
          promisedNextStep: `You're booked for a maintenance tune-up ${humanSlot}. The shop will text a reminder.`,
          booking: {
            jobType: "Maintenance tune-up",
            slotStart: slot.toUTC().toISO(),
            slotEnd: slotEnd.toUTC().toISO(),
            notes: "Seasonal tune-up. Customer asked about filter size.",
          },
          transcript: [
            { speaker: "ai", text: greeting },
            {
              speaker: "caller",
              text: "Hi, I'd like to get my AC tuned up before summer.",
            },
            {
              speaker: "ai",
              text: `I can book that. I have ${humanSlot} open. Does that work?`,
            },
            { speaker: "caller", text: "That works great." },
            {
              speaker: "ai",
              text: `Done. You're booked for ${humanSlot}. The shop will text a reminder.`,
            },
          ],
        });
      }

      res.status(201).json({ ok: true, type: parsed.data.type });
    }),
  );

  router.post(
    "/reset",
    asyncHandler(async (req, res) => {
      const contractorId = req.auth!.contractorId;
      await resetDemoData(db, contractorId);
      publish(contractorId, liveEvent("reset"));
      res.json({ ok: true });
    }),
  );

  return router;
}
