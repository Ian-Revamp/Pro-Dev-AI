import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { DateTime } from "luxon";
import { randomUUID } from "crypto";
import type { Db } from "./client";
import {
  bookings,
  calls,
  contractors,
  conversations,
  messages,
  users,
  type TranscriptTurn,
} from "./schema";
import { overnightWindow } from "../services/overnight";

export const DEMO_EMAIL = "owner@lakesideair.com";
export const DEMO_PASSWORD = "Lakeside2026!";

type Category = "urgent" | "safety" | "routine" | "question" | "spam";
type Status = "new" | "called_back" | "handled";
type Speaker = "ai" | "caller";

type CallSeed = {
  offsetMinutes: number;
  callerName: string;
  callerPhone: string;
  address?: string;
  durationSeconds: number;
  category: Category;
  status: Status;
  summary: string;
  promised: string;
  consent: boolean;
  turns: Array<[Speaker, string]>;
  booking?: {
    jobType: string;
    dayOffset: number;
    hour: number;
    minute?: number;
    notes?: string;
  };
};

type ThreadSeed = {
  customerName: string;
  customerPhone: string;
  mode: "ai" | "staff";
  category: Category;
  messages: Array<{
    sender: "customer" | "ai" | "staff";
    body: string;
    offsetMinutes: number;
  }>;
  booking?: {
    jobType: string;
    weekday: number;
    hour: number;
    minute?: number;
    notes?: string;
  };
};

const RECORDING = "/demo-recording.wav";

function at(
  base: DateTime,
  minutes: number,
  timezone: string,
): DateTime {
  return base.plus({ minutes }).setZone(timezone);
}

function futureSlot(
  now: DateTime,
  dayOffset: number,
  hour: number,
  minute = 0,
) {
  let slot = now
    .startOf("day")
    .plus({ days: dayOffset })
    .set({ hour, minute, second: 0, millisecond: 0 });
  while (slot <= now.plus({ minutes: 30 })) {
    slot = slot.plus({ days: 1 });
  }
  return slot;
}

function nextWeekday(
  now: DateTime,
  weekday: number,
  hour: number,
  minute = 0,
) {
  let slot = now
    .startOf("day")
    .set({ hour, minute, second: 0, millisecond: 0 });
  while (slot.weekday !== weekday || slot <= now.plus({ minutes: 30 })) {
    slot = slot.plus({ days: 1 });
  }
  return slot;
}

function makeTranscript(
  started: DateTime,
  turns: Array<[Speaker, string]>,
  durationSeconds: number,
): TranscriptTurn[] {
  return turns.map(([speaker, text], index) => ({
    speaker,
    text,
    at:
      started
        .plus({
          seconds: Math.round(
            (durationSeconds * index) / Math.max(1, turns.length - 1),
          ),
        })
        .toISO() ?? undefined,
  }));
}

const callSeeds: CallSeed[] = [
  {
    offsetMinutes: 462,
    callerName: "Tanya Alvarez",
    callerPhone: "+14075550132",
    address: "4821 Lakeside Vista Dr, Winter Garden, FL 34787",
    durationSeconds: 278,
    category: "urgent",
    status: "new",
    summary:
      "AC not cooling with a 6 month old baby in the home. Inside temp 88 degrees. Marked urgent for first thing this morning.",
    promised:
      "The shop will call you first thing in the morning. If the baby shows signs of heat distress, hang up and call 911.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      [
        "caller",
        "Hi, our AC stopped cooling and it's 88 degrees inside. We have a six month old baby.",
      ],
      [
        "ai",
        "I'm sorry, that sounds stressful. Is the baby showing any signs of overheating, like rapid breathing or unusual fussiness?",
      ],
      [
        "caller",
        "She's fussy and sweaty. We're giving her water and using a fan.",
      ],
      [
        "ai",
        "Okay. I'm marking this as urgent. A technician will be first in line when the shop opens at 8. If the baby gets worse, please call 911 right away.",
      ],
      ["caller", "What about tonight? Can someone come now?"],
      [
        "ai",
        "I can't dispatch anyone tonight, but the shop will call you first thing. Keep the baby in the coolest room and call 911 if she seems unwell.",
      ],
      ["caller", "Okay. Thank you."],
    ],
  },
  {
    offsetMinutes: 558,
    callerName: "Marcus Bell",
    callerPhone: "+14075550177",
    address: "2147 Harbor Oak Ln, Orlando, FL 32806",
    durationSeconds: 310,
    category: "urgent",
    status: "new",
    summary:
      "Water leaking from the air handler into the ceiling. Guided caller to shut the system off at the thermostat and breaker, and to put a bucket down.",
    promised:
      "The shop will call first thing in the morning. If the ceiling starts to sag or you see electrical arcing, call 911.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      [
        "caller",
        "There's water coming out of the ceiling under the air handler. It's dripping into the hallway.",
      ],
      ["ai", "I'm sorry. Is the water near any lights or outlets?"],
      [
        "caller",
        "It's right under the unit in the hall. The ceiling is bulging a little.",
      ],
      [
        "ai",
        "Please turn the system off at the thermostat, then turn off the breaker for the air handler if you can reach it safely. Put a bucket or towels down.",
      ],
      ["caller", "Okay, done. The dripping slowed."],
      [
        "ai",
        "Good. I'm marking this urgent. The shop will call you first thing. If the ceiling starts to sag or you see sparks, call 911.",
      ],
      ["caller", "Will do. Thanks."],
    ],
  },
  {
    offsetMinutes: 650,
    callerName: "Dolores Nguyen",
    callerPhone: "+14075550119",
    address: "913 Magnolia Trace Ct, Ocoee, FL 34761",
    durationSeconds: 192,
    category: "safety",
    status: "new",
    summary:
      "Homeowner smelled gas near the water heater. Told her to leave the house and call 911 or the gas company from outside.",
    promised:
      "Leave the house now and call 911 or your gas company from outside. The shop will follow up in the morning.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "I smell gas by the water heater in the garage."],
      [
        "ai",
        "This is a safety emergency. Do not turn on any lights or appliances. Leave the house now and call 911 or your gas company from outside.",
      ],
      ["caller", "Should I shut the gas off?"],
      [
        "ai",
        "Only if the valve is right next to you and you can do it safely. Otherwise leave first. Are you outside?",
      ],
      ["caller", "I'm heading out now."],
      [
        "ai",
        "Good. Call 911 or the gas company. The shop will follow up in the morning.",
      ],
      ["caller", "Okay."],
    ],
  },
  {
    offsetMinutes: 790,
    callerName: "Kevin Ramos",
    callerPhone: "+14075550145",
    address: "1208 Pine Hollow Rd, Orlando, FL 32825",
    durationSeconds: 362,
    category: "question",
    status: "handled",
    summary:
      "Thermostat was blank after a power outage. Walked the caller through checking the air handler breaker and the float switch, and it came back on.",
    promised:
      "If the thermostat stays blank, the shop can send someone out. No visit booked tonight.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "My thermostat is blank after the power went out."],
      [
        "ai",
        "Let's check a few things. Is the air handler breaker in your panel tripped?",
      ],
      ["caller", "I see one that looks half way."],
      [
        "ai",
        "Try flipping it fully off, then back on. Also check the float switch by the air handler, it looks like a small cap with a float inside.",
      ],
      [
        "caller",
        "Give me a second... the breaker clicked, and the thermostat is back on.",
      ],
      [
        "ai",
        "Great. If it goes blank again, the shop can send someone out. I haven't booked a visit.",
      ],
      ["caller", "Perfect, thanks."],
    ],
  },
  {
    offsetMinutes: 835,
    callerName: "Priya Shah",
    callerPhone: "+14075550161",
    address: "3350 Edgewater Commons Blvd, Winter Garden, FL 34787",
    durationSeconds: 225,
    category: "routine",
    status: "handled",
    summary: "Booked an AC maintenance tune-up for Thursday at 10 AM.",
    promised:
      "You're booked for a maintenance tune-up on Thursday at 10 AM. The shop will text a reminder.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "I want to schedule a tune-up for my AC."],
      [
        "ai",
        "I can book that. Is this for the system at 3350 Edgewater Commons?",
      ],
      ["caller", "Yes."],
      ["ai", "I have Thursday at 10 AM open. Does that work?"],
      ["caller", "Thursday at 10 is great."],
      [
        "ai",
        "You're booked for Thursday at 10 AM. The shop will text a reminder.",
      ],
      ["caller", "Thank you."],
    ],
    booking: {
      jobType: "Maintenance tune-up",
      dayOffset: 1,
      hour: 10,
      notes: "Seasonal tune-up. Customer asked about filter size.",
    },
  },
  {
    offsetMinutes: 388,
    callerName: "Dennis Whitaker",
    callerPhone: "+14075550188",
    address: "7640 Lake Nona Blvd, Orlando, FL 32827",
    durationSeconds: 390,
    category: "routine",
    status: "handled",
    summary:
      "Asked for a quote on a new AC system. Booked an in-home estimate for tomorrow at 2 PM.",
    promised:
      "You're booked for an estimate tomorrow at 2 PM. Have the model and serial number of the outdoor unit handy if you can.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      [
        "caller",
        "I need a quote on a new system. Mine is 16 years old.",
      ],
      [
        "ai",
        "I can get you an in-home estimate. I have tomorrow at 2 PM open.",
      ],
      ["caller", "2 PM works."],
      [
        "ai",
        "Booked for tomorrow at 2 PM. Have the model and serial number of the outdoor unit handy if you can.",
      ],
      ["caller", "Will do."],
    ],
    booking: {
      jobType: "New system quote",
      dayOffset: 1,
      hour: 14,
      notes: "16 year old system. Customer wants options for a full replacement.",
    },
  },
  {
    offsetMinutes: 215,
    callerName: "Gloria Mendez",
    callerPhone: "+14075550123",
    address: "5510 Curry Ford Rd, Orlando, FL 32822",
    durationSeconds: 260,
    category: "routine",
    status: "handled",
    summary:
      "No hot water since the afternoon. Booked a water heater diagnostic for tomorrow at 9 AM.",
    promised:
      "You're booked for a water heater diagnostic tomorrow at 9 AM. The shop will text a reminder.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "We haven't had hot water since this afternoon."],
      ["ai", "Is the water heater leaking or making noise?"],
      ["caller", "No leak. It's just cold."],
      [
        "ai",
        "Could be the element or the breaker. I can book a diagnostic. Tomorrow at 9 AM is open.",
      ],
      ["caller", "Okay, book it."],
      [
        "ai",
        "You're booked for tomorrow at 9 AM. The shop will text a reminder.",
      ],
    ],
    booking: {
      jobType: "Water heater",
      dayOffset: 1,
      hour: 9,
      notes: "No hot water, no leak reported.",
    },
  },
  {
    offsetMinutes: 310,
    callerName: "Alicia Burns",
    callerPhone: "+14075550154",
    address: "8901 Cypress Lake Dr, Kissimmee, FL 34747",
    durationSeconds: 134,
    category: "question",
    status: "handled",
    summary:
      "Asked about the diagnostic fee and whether it counts toward the repair. Explained the $89 fee and that it is applied to the repair if she books.",
    promised:
      "The $89 diagnostic fee is applied to the repair if you move forward. No visit booked.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "What do you charge to come look at my AC?"],
      [
        "ai",
        "The diagnostic is $89. If you book the repair, that fee is applied to the repair.",
      ],
      ["caller", "So it's not extra?"],
      [
        "ai",
        "Right, it's credited toward the repair. No visit booked tonight.",
      ],
      ["caller", "Thanks, I'll call tomorrow."],
    ],
  },
  {
    offsetMinutes: 164,
    callerName: "Unknown",
    callerPhone: "+18005550100",
    durationSeconds: 42,
    category: "spam",
    status: "handled",
    summary: "Robocall about a car warranty. Blocked.",
    promised: "Nothing promised. Call ended.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      [
        "caller",
        "This is a courtesy call about your vehicle's extended warranty.",
      ],
      ["ai", "This number is for a business. Please remove it from your list."],
      ["caller", "Press one to speak with a representative."],
    ],
  },
  {
    offsetMinutes: 105,
    callerName: "Unknown",
    callerPhone: "+18885550199",
    durationSeconds: 38,
    category: "spam",
    status: "handled",
    summary: "Sales call about Google Business Profile listings. Blocked.",
    promised: "Nothing promised. Call ended.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      [
        "caller",
        "Hi, I'm calling about your Google Business Profile. Are you the owner?",
      ],
      ["ai", "This is a business line. I'm not interested. Please remove this number."],
      ["caller", "Okay, have a nice day."],
    ],
  },
  {
    offsetMinutes: 603,
    callerName: "Unknown caller",
    callerPhone: "+14075550126",
    durationSeconds: 8,
    category: "question",
    status: "handled",
    summary: "Caller hung up during the recording notice. No message left.",
    promised: "Nothing promised. No message left.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
    ],
  },
  {
    offsetMinutes: 745,
    callerName: "Robert Chen",
    callerPhone: "+14075550193",
    address: "1420 Celebration Ave, Celebration, FL 34747",
    durationSeconds: 110,
    category: "question",
    status: "handled",
    summary:
      "Asked if we service Celebration. Confirmed yes and gave the after-hours number.",
    promised: "Yes, Celebration is in the service area. No visit booked.",
    consent: true,
    turns: [
      [
        "ai",
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      ],
      ["caller", "Do you service Celebration?"],
      [
        "ai",
        "Yes, Celebration is in our service area. Is this for an AC issue tonight?",
      ],
      ["caller", "No, just checking. I'll call during the day."],
      ["ai", "Sounds good. The office opens at 8."],
    ],
  },
];

const threadSeeds: ThreadSeed[] = [
  {
    customerName: "Jordan Lee",
    customerPhone: "+14075550140",
    mode: "ai",
    category: "question",
    messages: [
      { sender: "customer", body: "Hi, are you guys open Saturday?", offsetMinutes: 830 },
      {
        sender: "ai",
        body: "Hi Jordan, yes. Saturday hours are 8 AM to 2 PM. Is your AC giving you trouble?",
        offsetMinutes: 832,
      },
      { sender: "customer", body: "Just wondering. Thanks!", offsetMinutes: 835 },
      {
        sender: "ai",
        body: "You're welcome. If it gets hot, text us back and we can get you on the schedule.",
        offsetMinutes: 836,
      },
    ],
  },
  {
    customerName: "Sam Ortiz",
    customerPhone: "+14075550168",
    mode: "staff",
    category: "urgent",
    messages: [
      {
        sender: "customer",
        body: "My AC is making a grinding noise and it smells hot.",
        offsetMinutes: 825,
      },
      {
        sender: "ai",
        body: "That sounds like it could be a motor issue. I'd shut the system off at the thermostat for now. Is anyone home right now?",
        offsetMinutes: 826,
      },
      { sender: "customer", body: "Yes we're home.", offsetMinutes: 827 },
      {
        sender: "ai",
        body: "I'm flagging this for the team. Someone will text you shortly.",
        offsetMinutes: 828,
      },
      {
        sender: "staff",
        body: "Hi Sam, this is Maria at Lakeside Air. Please keep the system off. Can you send me the model number from the outdoor unit?",
        offsetMinutes: 850,
      },
      {
        sender: "customer",
        body: "It's a Carrier. I'll send a pic.",
        offsetMinutes: 852,
      },
      {
        sender: "staff",
        body: "Perfect. We have a tech with an opening at 1 PM. Want me to hold it for you?",
        offsetMinutes: 854,
      },
      { sender: "customer", body: "Yes please.", offsetMinutes: 855 },
      { sender: "staff", body: "Booked for 1 PM. See you then.", offsetMinutes: 856 },
    ],
    booking: {
      jobType: "AC repair",
      weekday: 0,
      hour: 13,
      notes: "Grinding noise and hot smell. Staff booked by text.",
    },
  },
  {
    customerName: "Luis Romero",
    customerPhone: "+14075550190",
    mode: "ai",
    category: "question",
    messages: [
      { sender: "customer", body: "How much for a tune-up?", offsetMinutes: 280 },
      {
        sender: "ai",
        body: "Hi Luis, an AC tune-up is $129 for the first system. Would you like to see what's open this week?",
        offsetMinutes: 281,
      },
      { sender: "customer", body: "Is that with the filter?", offsetMinutes: 283 },
      {
        sender: "ai",
        body: "It includes a standard 1 inch filter. A thicker media filter would be quoted before anything is done.",
        offsetMinutes: 284,
      },
      { sender: "customer", body: "Ok thanks", offsetMinutes: 286 },
    ],
  },
  {
    customerName: "Monica Patel",
    customerPhone: "+14075550181",
    mode: "ai",
    category: "routine",
    messages: [
      {
        sender: "customer",
        body: "Can we move tomorrow's appointment to Friday?",
        offsetMinutes: 840,
      },
      {
        sender: "ai",
        body: "I can help with that. You're on the schedule tomorrow at 10 AM. What time on Friday works best?",
        offsetMinutes: 841,
      },
      { sender: "customer", body: "Friday after 2?", offsetMinutes: 842 },
      {
        sender: "ai",
        body: "Friday at 2 PM is open. I've moved you to Friday at 2 PM. You'll get a confirmation text.",
        offsetMinutes: 843,
      },
      { sender: "customer", body: "Great, thank you!", offsetMinutes: 844 },
    ],
    booking: {
      jobType: "Maintenance tune-up",
      weekday: 5,
      hour: 14,
      notes: "Rescheduled by text from tomorrow 10 AM.",
    },
  },
];

async function seedDemoData(db: Db, contractorId: string) {
  const [contractor] = await db
    .select()
    .from(contractors)
    .where(eq(contractors.id, contractorId))
    .limit(1);
  if (!contractor) throw new Error("Contractor not found for demo seed");

  const [owner] = await db
    .select()
    .from(users)
    .where(eq(users.contractorId, contractorId))
    .limit(1);

  const timezone = contractor.timezone;
  const now = DateTime.now().setZone(timezone);
  const window = overnightWindow(contractor);
  const windowStart = DateTime.fromJSDate(window.start).setZone(timezone);
  const windowEnd = DateTime.fromJSDate(window.end).setZone(timezone);
  const available = Math.max(
    60,
    now.diff(windowStart, "minutes").minutes - 5,
  );
  const spread = windowEnd.diff(windowStart, "minutes").minutes;
  const factor = Math.min(1, available / spread);

  for (const seed of callSeeds) {
    const started = at(windowStart, seed.offsetMinutes * factor, timezone);
    const ended = started.plus({ seconds: seed.durationSeconds });
    const [call] = await db
      .insert(calls)
      .values({
        contractorId,
        callerName: seed.callerName,
        callerPhone: seed.callerPhone,
        address: seed.address,
        startedAt: started.toJSDate(),
        endedAt: ended.toJSDate(),
        durationSeconds: seed.durationSeconds,
        category: seed.category,
        status: seed.status,
        aiSummary: seed.summary,
        transcript: makeTranscript(started, seed.turns, seed.durationSeconds),
        recordingUrl: RECORDING,
        consentNoticePlayed: seed.consent,
        promisedNextStep: seed.promised,
        createdAt: started.toJSDate(),
      })
      .returning();

    if (seed.booking) {
      const slot = futureSlot(
        now,
        seed.booking.dayOffset,
        seed.booking.hour,
        seed.booking.minute ?? 0,
      );
      await db.insert(bookings).values({
        contractorId,
        callId: call.id,
        customerName: seed.callerName,
        phone: seed.callerPhone,
        address: seed.address,
        jobType: seed.booking.jobType,
        slotStart: slot.toJSDate(),
        slotEnd: slot.plus({ minutes: contractor.bookingSlotMinutes }).toJSDate(),
        notes: seed.booking.notes,
        status: "booked",
        source: "call",
        createdAt: ended.toJSDate(),
      });
    }
  }

  for (const thread of threadSeeds) {
    const sorted = [...thread.messages].sort(
      (a, b) => a.offsetMinutes - b.offsetMinutes,
    );
    const firstAt = at(windowStart, sorted[0].offsetMinutes * factor, timezone);
    const lastAt = at(
      windowStart,
      sorted[sorted.length - 1].offsetMinutes * factor,
      timezone,
    );

    const [conversation] = await db
      .insert(conversations)
      .values({
        contractorId,
        customerPhone: thread.customerPhone,
        customerName: thread.customerName,
        mode: thread.mode,
        takenOverBy: thread.mode === "staff" ? (owner?.id ?? null) : null,
        lastMessageAt: lastAt.toJSDate(),
        category: thread.category,
        createdAt: firstAt.toJSDate(),
      })
      .returning();

    for (const message of sorted) {
      await db.insert(messages).values({
        conversationId: conversation.id,
        direction: message.sender === "customer" ? "in" : "out",
        sender: message.sender,
        body: message.body,
        sentAt: at(
          windowStart,
          message.offsetMinutes * factor,
          timezone,
        ).toJSDate(),
      });
    }

    if (thread.booking) {
      const slot =
        thread.booking.weekday === 0
          ? futureSlot(now, 0, thread.booking.hour, thread.booking.minute ?? 0)
          : nextWeekday(
              now,
              thread.booking.weekday,
              thread.booking.hour,
              thread.booking.minute ?? 0,
            );
      await db.insert(bookings).values({
        contractorId,
        conversationId: conversation.id,
        customerName: thread.customerName,
        phone: thread.customerPhone,
        address: "Orlando, FL",
        jobType: thread.booking.jobType,
        slotStart: slot.toJSDate(),
        slotEnd: slot
          .plus({ minutes: contractor.bookingSlotMinutes })
          .toJSDate(),
        notes: thread.booking.notes,
        status: "booked",
        source: "text",
        createdAt: lastAt.toJSDate(),
      });
    }
  }
}

export async function resetDemoData(db: Db, contractorId: string) {
  await db.delete(bookings).where(eq(bookings.contractorId, contractorId));
  await db
    .delete(conversations)
    .where(eq(conversations.contractorId, contractorId));
  await db.delete(calls).where(eq(calls.contractorId, contractorId));
  await seedDemoData(db, contractorId);
}

export async function seedDatabase(db: Db) {
  await db.delete(messages);
  await db.delete(bookings);
  await db.delete(conversations);
  await db.delete(calls);
  await db.delete(users);
  await db.delete(contractors);

  const [contractor] = await db
    .insert(contractors)
    .values({
      name: "Lakeside Air & Heat",
      phone: "+14075550100",
      timezone: "America/New_York",
      afterHoursStart: "17:30",
      afterHoursEnd: "08:00",
      serviceArea:
        "Orlando, Winter Garden, Ocoee, Celebration, Winter Park, and surrounding Orange County",
      jobTypes: [
        "AC repair",
        "Maintenance tune-up",
        "New system quote",
        "Water heater",
        "Duct cleaning",
      ],
      greeting:
        "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?",
      bookingSlotMinutes: 60,
    })
    .returning();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await db.insert(users).values([
    {
      contractorId: contractor.id,
      name: "Maria Delgado",
      email: DEMO_EMAIL,
      passwordHash,
      role: "owner",
    },
    {
      contractorId: contractor.id,
      name: "Tasha Moore",
      email: "tasha@lakesideair.com",
      passwordHash,
      role: "office_staff",
    },
  ]);

  await seedDemoData(db, contractor.id);

  const secondContractorId = randomUUID();
  await db.insert(contractors).values({
    id: secondContractorId,
    name: "Suncoast Comfort Co.",
    phone: "+19415550101",
    timezone: "America/New_York",
    serviceArea: "Sarasota, FL",
    jobTypes: ["AC repair"],
    greeting: "Thanks for calling Suncoast Comfort. This call is being recorded.",
  });
  await db.insert(users).values({
    contractorId: secondContractorId,
    name: "Other Owner",
    email: "other@suncoastcomfort.com",
    passwordHash,
    role: "owner",
  });

  return contractor;
}
